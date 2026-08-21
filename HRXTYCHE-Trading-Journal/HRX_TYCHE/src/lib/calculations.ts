import { MAX_LOSS_PCT_TARGET, ROUND_TRIP_FEE_RATE } from '@/lib/constants';
import type { FeeCurrency } from '@/types';

export interface TradeInputs {
  wallet: number | null;
  risk_pct: number | null;
  margin: number | null;
  margin_mode: 'risk_pct' | 'margin';
  entry_price: number | null;
  stop_loss: number | null;
  tp1_price: number | null;
  tp2_price: number | null;
  exit_price: number | null;
  tp1_profit: number | null;
  tp2_profit: number | null;
  fee: number | null;
  fee_currency: FeeCurrency;
}

export interface TradeCalculated {
  margin: number | null;
  risk_pct: number | null;
  l_cal: number | null;
  lev: number | null;
  rr: number | null | '-';
  gross_pnl: number | null;
  net_pnl: number | null;
  pnl_pct: number | null;
  booked_tps: number | null;
}

export function resolveMarginAndRisk(t: Pick<TradeInputs, 'wallet' | 'risk_pct' | 'margin' | 'margin_mode'>) {
  const wallet = t.wallet;
  if (wallet === null || wallet === undefined) return { margin: null, risk_pct: null };
  if (t.margin_mode === 'margin') {
    const margin = t.margin ?? null;
    const risk_pct = margin !== null && wallet !== 0 ? margin / wallet : null;
    return { margin, risk_pct };
  }
  const risk_pct = t.risk_pct ?? null;
  const margin = risk_pct !== null ? wallet * risk_pct : null;
  return { margin, risk_pct };
}

export function calcLCal(entry: number | null, sl: number | null): number | null {
  if (entry === null || sl === null || entry === sl) return null;
  const priceDistance = Math.abs(entry - sl);
  const feeDistance = ROUND_TRIP_FEE_RATE * entry;
  return (MAX_LOSS_PCT_TARGET * entry) / (priceDistance + feeDistance);
}

export function calcLev(lCal: number | null): number | null {
  return lCal === null ? null : Math.floor(lCal);
}

export function calcRR(entry: number | null, sl: number | null, tp1: number | null, exit: number | null): number | '-' | null {
  if (entry === null || sl === null || entry === sl) return '-';
  if (exit !== null) return Math.abs(exit - entry) / Math.abs(entry - sl);
  if (tp1 !== null) return Math.abs(tp1 - entry) / Math.abs(entry - sl);
  return '-';
}

export function calcGrossPnl(tp1Profit: number | null, tp2Profit: number | null): number | null {
  if (tp1Profit === null && tp2Profit === null) return null;
  return (tp1Profit ?? 0) + (tp2Profit ?? 0);
}

export function calcNetPnl(grossPnl: number | null, fee: number | null, feeCurrency: FeeCurrency): number | null {
  if (grossPnl === null) return null;
  if (feeCurrency === 'BNB') return grossPnl;
  return grossPnl - (fee ?? 0);
}

export function calcPnlPct(netPnl: number | null, margin: number | null): number | null {
  if (netPnl === null || margin === null || margin === 0) return null;
  return (netPnl / margin) * 100;
}

export function calcBookedTps(tp1Profit: number | null, tp2Profit: number | null): number | null {
  return calcGrossPnl(tp1Profit, tp2Profit);
}

export function calcNextWallet(wallet: number | null, netPnl: number | null): number | null {
  if (wallet === null || netPnl === null) return null;
  return wallet + netPnl;
}

export function computeTrade(t: TradeInputs): TradeCalculated {
  const { margin, risk_pct } = resolveMarginAndRisk(t);
  const l_cal = calcLCal(t.entry_price, t.stop_loss);
  const lev = calcLev(l_cal);
  const rr = calcRR(t.entry_price, t.stop_loss, t.tp1_price, t.exit_price);
  const gross_pnl = calcGrossPnl(t.tp1_profit, t.tp2_profit);
  const net_pnl = calcNetPnl(gross_pnl, t.fee, t.fee_currency);
  const pnl_pct = calcPnlPct(net_pnl, margin);
  const booked_tps = calcBookedTps(t.tp1_profit, t.tp2_profit);
  return { margin, risk_pct, l_cal, lev, rr, gross_pnl, net_pnl, pnl_pct, booked_tps };
}

export type WalletEvent =
  | { kind: 'trade'; date: string; sortKey: string; trade: TradeInputs & { id: string; wallet_override?: number | null } }
  | { kind: 'deposit'; date: string; sortKey: string; id: string; amount: number };

export function recomputeWalletChain(
  events: WalletEvent[],
  fallbackStartingWallet = 0
): Array<{ id: string; wallet: number; next_wallet: number } & TradeCalculated> {
  const sorted = [...events].sort((a, b) => a.date.localeCompare(b.date) || a.sortKey.localeCompare(b.sortKey));
  let runningWallet = fallbackStartingWallet;
  const results: Array<{ id: string; wallet: number; next_wallet: number } & TradeCalculated> = [];

  for (const event of sorted) {
    if (event.kind === 'deposit') {
      runningWallet += event.amount;
      continue;
    }
    const t = event.trade;
    const wallet = t.wallet_override ?? runningWallet;
    const calc = computeTrade({ ...t, wallet });
    const next = calcNextWallet(wallet, calc.net_pnl) ?? wallet;
    runningWallet = next;
    results.push({ id: t.id, wallet, next_wallet: next, ...calc });
  }
  return results;
}

export function resolveTradeGate(
  checklistMatch:
    | { h1_green: string | null; m5_green: string | null; m1_green: string | null; trade_plan: string | null }
    | undefined
) {
  if (!checklistMatch) {
    return {
      checklistStatus: 'NO MATCH' as const,
      h1Green: 'NO MATCH' as const,
      m5Green: 'NO MATCH' as const,
      m1Green: 'NO MATCH' as const,
      tradeGate: 'WAIT / REVIEW' as const,
      checklistPlan: 'Add checklist row first' as const,
    };
  }
  const overallStatus =
    checklistMatch.h1_green === 'GREEN' && checklistMatch.m5_green === 'GREEN' && checklistMatch.m1_green === 'GREEN'
      ? 'VALID'
      : 'WAIT';
  const tradeGate = overallStatus === 'VALID' ? ('VALID TO ENTER' as const) : ('WAIT / REVIEW' as const);
  return {
    checklistStatus: overallStatus,
    h1Green: checklistMatch.h1_green ?? 'NO MATCH',
    m5Green: checklistMatch.m5_green ?? 'NO MATCH',
    m1Green: checklistMatch.m1_green ?? 'NO MATCH',
    tradeGate,
    checklistPlan: checklistMatch.trade_plan || 'Add checklist row first',
  };
}