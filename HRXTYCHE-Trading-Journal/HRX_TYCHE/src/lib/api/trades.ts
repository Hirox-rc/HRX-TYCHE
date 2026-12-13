import { supabase } from '@/lib/supabase';
import { recomputeWalletChain, resolveTradeGate, type WalletEvent } from '@/lib/calculations';
import { listWalletTransactions } from '@/lib/api/wallet';
import type { Trade, WalletTransaction } from '@/types';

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

const COMPUTED_FIELDS = [
  'wallet', 'margin', 'risk_pct', 'l_cal', 'lev', 'rr',
  'gross_pnl', 'net_pnl', 'pnl_pct', 'booked_tps', 'next_wallet',
] as const;
type ComputedField = (typeof COMPUTED_FIELDS)[number];
type ComputedValues = Record<ComputedField, number | null>;

function sameNumber(a: number | null | undefined, b: number | null | undefined): boolean {
  if (a == null && b == null) return true;
  if (a == null || b == null) return false;
  return Math.abs(Number(a) - Number(b)) < 1e-9;
}

/** Runs `worker` over `items`, a handful at a time instead of strictly one after another. */
async function runInBatches<T>(items: T[], size: number, worker: (item: T) => Promise<void>) {
  for (let i = 0; i < items.length; i += size) {
    await Promise.all(items.slice(i, i + size).map(worker));
  }
}

/**
 * Recomputes every trade's wallet / margin / PnL columns, but only WRITES the trades whose
 * values actually changed (usually just the one you edited, plus anything after it whose
 * wallet shifted), and sends those writes in parallel. Returns the up-to-date trade list
 * without needing another fetch.
 */
async function persistRecomputedChain(userId: string, trades: Trade[], deposits: WalletTransaction[]): Promise<Trade[]> {
  const events: WalletEvent[] = [
    ...trades.map(
      (t): WalletEvent => ({ kind: 'trade', date: t.trade_date, sortKey: t.created_at, trade: { ...t, wallet_override: t.wallet_override } })
    ),
    ...deposits.map((d): WalletEvent => ({ kind: 'deposit', date: d.transaction_date, sortKey: d.created_at, id: d.id, amount: d.amount })),
  ];

  const computed = recomputeWalletChain(events, 0);
  const existingById = new Map(trades.map((t) => [t.id, t]));
  const updatesById = new Map<string, ComputedValues>();

  for (const c of computed) {
    const existing = existingById.get(c.id);
    if (!existing) continue;
    const next: ComputedValues = {
      wallet: c.wallet,
      margin: c.margin,
      risk_pct: c.risk_pct,
      l_cal: c.l_cal,
      lev: c.lev,
      rr: typeof c.rr === 'number' ? c.rr : null,
      gross_pnl: c.gross_pnl,
      net_pnl: c.net_pnl,
      pnl_pct: c.pnl_pct,
      booked_tps: c.booked_tps,
      next_wallet: calcNextWalletSafe(c.wallet, c.net_pnl),
    };
    const unchanged = COMPUTED_FIELDS.every((f) => sameNumber(existing[f], next[f]));
    if (!unchanged) updatesById.set(c.id, next);
  }

  await runInBatches(Array.from(updatesById.entries()), 8, async ([id, values]) => {
    const { error } = await supabase.from('trades').update(values).eq('id', id).eq('user_id', userId);
    if (error) throw error;
  });

  return trades.map((t) => (updatesById.has(t.id) ? { ...t, ...updatesById.get(t.id)! } : t));
}

async function fetchTradesAndDeposits(userId: string) {
  return Promise.all([fetchAllTradesRaw(userId), listWalletTransactions(userId, 'usdt')]);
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
  const [all, deposits] = await fetchTradesAndDeposits(userId);
  return persistRecomputedChain(userId, all, deposits);
}

export async function deleteTrade(userId: string, id: string): Promise<Trade[]> {
  const { error } = await supabase.from('trades').delete().eq('id', id).eq('user_id', userId);
  if (error) throw error;
  const [all, deposits] = await fetchTradesAndDeposits(userId);
  return persistRecomputedChain(userId, all, deposits);
}

/** Call this after adding/editing/deleting a USDT wallet deposit, so every trade's wallet recalculates. */
export async function recomputeAfterWalletChange(userId: string): Promise<Trade[]> {
  const [all, deposits] = await fetchTradesAndDeposits(userId);
  return persistRecomputedChain(userId, all, deposits);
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
    if (!existing || (c.created_at ?? '') > (existing.created_at ?? '')) byKey.set(key, c);
  }
  return trades.map((t) => {
    const match = t.trade_date && t.pair ? byKey.get(`${t.trade_date}|${t.pair}`) : undefined;
    return { ...t, ...resolveTradeGate(match) };
  });
}