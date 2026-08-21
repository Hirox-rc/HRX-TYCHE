import { supabase } from '@/lib/supabase';
import { recomputeWalletChain, resolveTradeGate, type WalletEvent } from '@/lib/calculations';
import { listWalletTransactions } from '@/lib/api/wallet';
import type { Trade } from '@/types';

   export type TradeDraft = Omit<Trade, 'id' | 'user_id' | 'created_at' | 'updated_at' | 'wallet' | 'l_cal' | 'lev' | 'rr' | 'gross_pnl' | 'net_pnl' | 'pnl_pct' | 'booked_tps' | 'next_wallet'> & { id?: string };

async function fetchAllTradesRaw(userId: string): Promise<Trade[]> {
  const { data, error } = await supabase
    .from('trades')
    .select('*')
    .eq('user_id', userId)
    .order('trade_date', { ascending: true })
    .order('created_at', { ascending: true });
  if (error) throw error;
  return data as Trade[];
}

function calcNextWalletSafe(wallet: number | null, net: number | null) {
  if (wallet === null || net === null) return null;
  return wallet + net;
}

/** Re-derives every auto-calc column (incl. the wallet cascade, now deposit-aware) and persists the results. */
async function persistRecomputedChain(userId: string, trades: Trade[]) {
  const deposits = await listWalletTransactions(userId, 'usdt');

  const events: WalletEvent[] = [
    ...trades.map(
      (t): WalletEvent => ({
        kind: 'trade',
        date: t.trade_date,
        sortKey: t.created_at,
        trade: { ...t, wallet_override: t.wallet_override },
      })
    ),
    ...deposits.map((d): WalletEvent => ({ kind: 'deposit', date: d.transaction_date, sortKey: d.created_at, id: d.id, amount: d.amount })),
  ];

  const computed = recomputeWalletChain(events, 0);
  const rows = computed.map((t) => ({
    id: t.id,
    wallet: t.wallet,
    margin: t.margin,
    risk_pct: t.risk_pct,
    l_cal: t.l_cal,
    lev: t.lev,
    rr: typeof t.rr === 'number' ? t.rr : null,
    gross_pnl: t.gross_pnl,
    net_pnl: t.net_pnl,
    pnl_pct: t.pnl_pct,
    booked_tps: t.booked_tps,
    next_wallet: calcNextWalletSafe(t.wallet, t.net_pnl),
  }));

  for (const row of rows) {
    const { error } = await supabase.from('trades').update(row).eq('id', row.id).eq('user_id', userId);
    if (error) throw error;
  }
  return fetchAllTradesRaw(userId);
}

export async function listTrades(userId: string): Promise<Trade[]> {
  return fetchAllTradesRaw(userId);
}

export async function upsertTrade(userId: string, draft: TradeDraft): Promise<Trade[]> {
  if (draft.id) {
    const { error } = await supabase.from('trades').update({ ...draft, user_id: userId }).eq('id', draft.id).eq('user_id', userId);
    if (error) throw error;
  } else {
    const { error } = await supabase.from('trades').insert({ ...draft, user_id: userId });
    if (error) throw error;
  }
  const all = await fetchAllTradesRaw(userId);
  return persistRecomputedChain(userId, all);
}

export async function deleteTrade(userId: string, id: string): Promise<Trade[]> {
  const { error } = await supabase.from('trades').delete().eq('id', id).eq('user_id', userId);
  if (error) throw error;
  const all = await fetchAllTradesRaw(userId);
  return persistRecomputedChain(userId, all);
}

/** Call this after adding/editing/deleting a USDT wallet deposit, so every trade's wallet recalculates. */
export async function recomputeAfterWalletChange(userId: string): Promise<Trade[]> {
  const all = await fetchAllTradesRaw(userId);
  return persistRecomputedChain(userId, all);
}

export function attachTradeGates<T extends Pick<Trade, 'trade_date' | 'pair'>>(
  trades: T[],
  checklist: Array<{
    check_date: string; pair: string; h1_green: string | null; m5_green: string | null;
    m1_green: string | null; trade_plan: string | null; created_at?: string;
  }>
) {
  const byKey = new Map<string, (typeof checklist)[number]>();
  for (const c of checklist) {
    const key = `${c.check_date}|${c.pair}`;
    const existing = byKey.get(key);
    if (!existing || (c.created_at ?? '') > (existing.created_at ?? '')) {
      byKey.set(key, c);
    }
  }
  return trades.map((t) => {
    const match = t.trade_date && t.pair ? byKey.get(`${t.trade_date}|${t.pair}`) : undefined;
    return { ...t, ...resolveTradeGate(match) };
  });
}