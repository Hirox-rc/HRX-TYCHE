// Ported 1:1 from the "📋 Trade Log" sheet's auto-calc columns.
// Each function mirrors the exact Excel formula it replaces — see comments.
// import { MAX_LOSS_PCT_TARGET, ROUND_TRIP_FEE_RATE } from '@/lib/constants';
import { MAX_LOSS_PCT_TARGET, ROUND_TRIP_FEE_RATE } from '@/lib/constants';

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

/** L4/K4 duality: whichever the trader types (Risk % or Margin $), the other is derived. */
export function resolveMarginAndRisk(t: Pick<TradeInputs, 'wallet' | 'risk_pct' | 'margin' | 'margin_mode'>) {
  const wallet = t.wallet;
  if (wallet === null || wallet === undefined) return { margin: null, risk_pct: null };

  if (t.margin_mode === 'margin') {
    const margin = t.margin ?? null;
    const risk_pct = margin !== null && wallet !== 0 ? margin / wallet : null; // K4: =L4/J4
    return { margin, risk_pct };
  }
  const risk_pct = t.risk_pct ?? null;
  const margin = risk_pct !== null ? wallet * risk_pct : null; // L4: =J4*K4
  return { margin, risk_pct };
}

/**
 * R4: leverage sized so that a stop-loss hit keeps TOTAL loss — price move AND round-trip
 * trading fees combined — at MAX_LOSS_PCT_TARGET of margin, not just the price move alone.
 * The fee is expressed as an equivalent price distance and added to the stop distance,
 * which is why the denominator is bigger (and leverage smaller) than the old price-only formula.
 */
export function calcLCal(entry: number | null, sl: number | null): number | null {
  if (entry === null || sl === null || entry === sl) return null;
  const priceDistance = Math.abs(entry - sl);
  const feeDistance = ROUND_TRIP_FEE_RATE * entry;
  return (MAX_LOSS_PCT_TARGET * entry) / (priceDistance + feeDistance);
}
/** S4: =FLOOR(L/CAL, 1) — conservative whole-number leverage */
export function calcLev(lCal: number | null): number | null {
  if (lCal === null) return null;
  return Math.floor(lCal);
}

/** T4: uses Exit if present, else falls back to TP1, else "-" */
export function calcRR(
  entry: number | null,
  sl: number | null,
  tp1: number | null,
  exit: number | null
): number | '-' | null {
  if (entry === null || sl === null || entry === sl) return '-';
  if (exit !== null) return Math.abs(exit - entry) / Math.abs(entry - sl);
  if (tp1 !== null) return Math.abs(tp1 - entry) / Math.abs(entry - sl);
  return '-';
}

/** X4: =TP1Profit + TP2Profit (sum of whichever manual inputs are present) */
export function calcGrossPnl(tp1Profit: number | null, tp2Profit: number | null): number | null {
  if (tp1Profit === null && tp2Profit === null) return null;
  return (tp1Profit ?? 0) + (tp2Profit ?? 0);
}

/** Z4: =Gross - Fee */
export function calcNetPnl(grossPnl: number | null, fee: number | null): number | null {
  if (grossPnl === null) return null;
  return grossPnl - (fee ?? 0);
}

/** AA4: =Net / Margin * 100 */
export function calcPnlPct(netPnl: number | null, margin: number | null): number | null {
  if (netPnl === null || margin === null || margin === 0) return null;
  return (netPnl / margin) * 100;
}

/** AB4: same formula as Gross PnL (booked TPs mirrors it) */
export function calcBookedTps(tp1Profit: number | null, tp2Profit: number | null): number | null {
  return calcGrossPnl(tp1Profit, tp2Profit);
}

/** AC4: =Wallet + NetPnL. The *next* row's Wallet then reads this value. */
export function calcNextWallet(wallet: number | null, netPnl: number | null): number | null {
  if (wallet === null || netPnl === null) return null;
  return wallet + netPnl;
}

/** Runs the full auto-calc chain for one trade row. */
export function computeTrade(t: TradeInputs): TradeCalculated {
  const { margin, risk_pct } = resolveMarginAndRisk(t);
  const l_cal = calcLCal(t.entry_price, t.stop_loss);
  const lev = calcLev(l_cal);
  const rr = calcRR(t.entry_price, t.stop_loss, t.tp1_price, t.exit_price);
  const gross_pnl = calcGrossPnl(t.tp1_profit, t.tp2_profit);
  const net_pnl = calcNetPnl(gross_pnl, t.fee);
  const pnl_pct = calcPnlPct(net_pnl, margin);
  const booked_tps = calcBookedTps(t.tp1_profit, t.tp2_profit);

  return { margin, risk_pct, l_cal, lev, rr, gross_pnl, net_pnl, pnl_pct, booked_tps };
}

/**
 * Recomputes the cascading wallet balance across a sorted list of trades, exactly like
 * the sheet's J{n} = AC{n-1} chain (J{n} = a typed constant only where `wallet_override`
 * is set — e.g. the very first trade ever, or a deposit/withdrawal reset).
 * `trades` must already be sorted chronologically (date, then created_at).
 */
export function recomputeWalletChain<
  T extends TradeInputs & { id: string; wallet_override?: number | null }
>(trades: T[], fallbackStartingWallet = 0): Array<T & TradeCalculated & { wallet: number }> {
  let runningWallet = fallbackStartingWallet;
  return trades.map((t) => {
    const wallet = t.wallet_override ?? runningWallet;
    const withWallet = { ...t, wallet };
    const calc = computeTrade(withWallet);
    const next = calcNextWallet(wallet, calc.net_pnl);
    runningWallet = next ?? wallet;
    return { ...withWallet, ...calc, wallet } as T & TradeCalculated & { wallet: number };
  });
}

/** Trade Gate lookup — mirrors AF/AG/AH/AI/AJ INDEX/MATCH against Daily Checklist by date|pair key. */
/** Trade Gate lookup — mirrors the checklist match against Daily Checklist by date|pair key.
 * Gate requires 1H Liquidity, 5M Structure (MSS), and 1M Entry all GREEN. */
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
