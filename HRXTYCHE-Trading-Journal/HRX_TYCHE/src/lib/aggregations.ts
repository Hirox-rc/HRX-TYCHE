import type { Trade, HeatmapSignal, SessionDefinition } from '@/types';
import { primarySessionForHour, sessionsForHour, hourInRange } from '@/lib/killzones';

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function monthKey(dateStr: string) {
  return dateStr.slice(0, 7); // yyyy-mm
}

// ---------------------------------------------------------------------------
// OVERALL PERFORMANCE  (Analyst Pro top strip + Dashboard "Overall Performance")
// ---------------------------------------------------------------------------
export interface OverallStats {
  totalTrades: number;
  wins: number;
  losses: number;
  breakEven: number;
  winRate: number;
  netPnl: number;
  totalR: number;
  avgRPerTrade: number;
  bestTradeR: number | null;
  worstTradeR: number | null;
  avgRR: number;
  validGateTrades: number;
  noChecklistTrades: number;
  currentWallet: number | null;
}

export function computeOverallStats(trades: Array<Trade & { tradeGate?: string }>): OverallStats {
  const closed = trades.filter((t) => t.result);
  const wins = closed.filter((t) => t.result === 'W').length;
  const losses = closed.filter((t) => t.result === 'L').length;
  const breakEven = closed.filter((t) => t.result === 'BE').length;
  const rrValues = trades.map((t) => t.rr).filter((v): v is number => typeof v === 'number');
  const netPnl = trades.reduce((sum, t) => sum + (t.net_pnl ?? 0), 0);
  const totalR = rrValues.reduce((s, r) => s + r, 0);
  const validGateTrades = trades.filter((t) => t.tradeGate === 'VALID TO ENTER').length;
  const noChecklistTrades = trades.filter((t) => t.tradeGate === 'WAIT / REVIEW').length;
  const sorted = [...trades].sort((a, b) => a.trade_date.localeCompare(b.trade_date));
  const currentWallet = sorted.length ? sorted[sorted.length - 1].next_wallet : null;

  return {
    totalTrades: closed.length,
    wins,
    losses,
    breakEven,
    winRate: wins + losses > 0 ? wins / (wins + losses) : 0,
    netPnl,
    totalR,
    avgRPerTrade: rrValues.length ? totalR / rrValues.length : 0,
    bestTradeR: rrValues.length ? Math.max(...rrValues) : null,
    worstTradeR: rrValues.length ? Math.min(...rrValues) : null,
    avgRR: rrValues.length ? totalR / rrValues.length : 0,
    validGateTrades,
    noChecklistTrades,
    currentWallet,
  };
}

// ---------------------------------------------------------------------------
// MONTHLY BREAKDOWN  (Analyst Pro month table + Dashboard "Monthly Summary")
// ---------------------------------------------------------------------------
export interface MonthRow {
  key: string; // yyyy-mm
  label: string; // "Jan 2026"
  trades: number;
  wins: number;
  losses: number;
  be: number;
  netPnl: number;
  winRate: number;
  avgRR: number;
  validGate: number;
  noChecklist: number;
  endWallet: number | null;
}

interface TradeLike { trade_date: string; created_at: string; net_pnl: number | null; wallet_override?: number | null }
interface DepositLike { transaction_date: string; created_at: string; amount: number }

/**
 * The correct "Current Wallet" figure — merges trades AND USDT deposits/withdrawals into one
 * chronological timeline and returns the final running balance. Reading only the last trade's
 * saved balance (the old approach) misses any deposit made after your most recent trade.
 */
export function computeCurrentWallet(trades: TradeLike[], usdtDeposits: DepositLike[]): number | null {
  type Event =
    | { date: string; sortKey: string; kind: 'trade'; netPnl: number; override: number | null }
    | { date: string; sortKey: string; kind: 'deposit'; amount: number };
  const events: Event[] = [
    ...trades.map((t): Event => ({ date: t.trade_date, sortKey: t.created_at, kind: 'trade', netPnl: t.net_pnl ?? 0, override: t.wallet_override ?? null })),
    ...usdtDeposits.map((d): Event => ({ date: d.transaction_date, sortKey: d.created_at, kind: 'deposit', amount: d.amount })),
  ];
  if (!events.length) return null;
  events.sort((a, b) => a.date.localeCompare(b.date) || a.sortKey.localeCompare(b.sortKey));
  let running = 0;
  for (const e of events) {
    if (e.kind === 'deposit') { running += e.amount; continue; }
    const startingWallet = e.override ?? running;
    running = startingWallet + e.netPnl;
  }
  return running;
}

export function computeMonthlyBreakdown(
  trades: Array<Trade & { tradeGate?: string }>,
  year: number
): MonthRow[] {
  return MONTH_NAMES.map((name, i) => {
    const key = `${year}-${String(i + 1).padStart(2, '0')}`;
    const rows = trades
      .filter((t) => monthKey(t.trade_date) === key)
      .sort((a, b) => a.trade_date.localeCompare(b.trade_date) || a.created_at.localeCompare(b.created_at));
    const wins = rows.filter((t) => t.result === 'W').length;
    const losses = rows.filter((t) => t.result === 'L').length;
    const be = rows.filter((t) => t.result === 'BE').length;
    const rr = rows.map((t) => t.rr).filter((v): v is number => typeof v === 'number');
    return {
      key,
      label: `${name} ${year}`,
      trades: rows.length,
      wins,
      losses,
      be,
      netPnl: rows.reduce((s, t) => s + (t.net_pnl ?? 0), 0),
      winRate: wins + losses > 0 ? wins / (wins + losses) : 0,
      avgRR: rr.length ? rr.reduce((s, v) => s + v, 0) / rr.length : 0,
      validGate: rows.filter((t) => t.tradeGate === 'VALID TO ENTER').length,
      noChecklist: rows.filter((t) => t.tradeGate === 'WAIT / REVIEW').length,
      endWallet: rows.length ? rows[rows.length - 1].next_wallet : null,
    };
  });
}

// ---------------------------------------------------------------------------
// SESSION QUALITY  (Analyst Pro + Dashboard "Win Rate by Session")
// ---------------------------------------------------------------------------
export interface SessionRow {
  session: string;
  trades: number;
  wins: number;
  winRate: number;
  netPnl: number;
}

export function computeSessionQuality(trades: Trade[], sessionNames: string[]): SessionRow[] {
  return sessionNames.map((session) => {
    const rows = trades.filter((t) => t.session === session);
    const wins = rows.filter((t) => t.result === 'W').length;
    const losses = rows.filter((t) => t.result === 'L').length;
    return {
      session,
      trades: rows.length,
      wins,
      winRate: wins + losses > 0 ? wins / (wins + losses) : 0,
      netPnl: rows.reduce((s, t) => s + (t.net_pnl ?? 0), 0),
    };
  });
}

// ---------------------------------------------------------------------------
// SETUP TYPE WIN RATES  (Dashboard "Win Rate by Setup Type")
// ---------------------------------------------------------------------------
export function computeSetupTypeWinRates(trades: Trade[]): Array<{ setup: string; winRate: number; count: number }> {
  const setups = Array.from(new Set(trades.map((t) => t.setup_type).filter((v): v is string => !!v)));
  return setups.map((setup) => {
    const rows = trades.filter((t) => t.setup_type === setup);
    const wins = rows.filter((t) => t.result === 'W').length;
    const losses = rows.filter((t) => t.result === 'L').length;
    return { setup, winRate: wins + losses > 0 ? wins / (wins + losses) : 0, count: rows.length };
  });
}

// ---------------------------------------------------------------------------
// BIAS ALIGNMENT  (Dashboard "Bias Alignment Stats")
// ---------------------------------------------------------------------------
export interface BiasAlignmentStats {
  bullishWR: number;
  bearishWR: number;
  neutralWR: number;
  withBiasTrades: number;
  counterBiasTrades: number;
}

function winRateOf(rows: Trade[]) {
  const wins = rows.filter((t) => t.result === 'W').length;
  const losses = rows.filter((t) => t.result === 'L').length;
  return wins + losses > 0 ? wins / (wins + losses) : 0;
}

export function computeBiasAlignment(trades: Trade[]): BiasAlignmentStats {
  const withBias = trades.filter(
    (t) => (t.direction === 'Long' && t.daily_bias === 'Bullish') || (t.direction === 'Short' && t.daily_bias === 'Bearish')
  );
  const counterBias = trades.filter(
    (t) => (t.direction === 'Long' && t.daily_bias === 'Bearish') || (t.direction === 'Short' && t.daily_bias === 'Bullish')
  );
  return {
    bullishWR: winRateOf(trades.filter((t) => t.daily_bias === 'Bullish')),
    bearishWR: winRateOf(trades.filter((t) => t.daily_bias === 'Bearish')),
    neutralWR: winRateOf(trades.filter((t) => t.daily_bias === 'Neutral')),
    withBiasTrades: withBias.length,
    counterBiasTrades: counterBias.length,
  };
}

// ---------------------------------------------------------------------------
// PRIME WINDOW vs NON-PRIME  (Dashboard)
// ---------------------------------------------------------------------------
export function computePrimeWindowStats(trades: Trade[]) {
  const prime = trades.filter((t) => t.prime_window);
  const nonPrime = trades.filter((t) => !t.prime_window);
  const rrAvg = (rows: Trade[]) => {
    const rr = rows.map((t) => t.rr).filter((v): v is number => typeof v === 'number');
    return rr.length ? rr.reduce((s, v) => s + v, 0) / rr.length : null;
  };
  return {
    primeWR: winRateOf(prime),
    nonPrimeWR: winRateOf(nonPrime),
    primeTrades: prime.length,
    nonPrimeTrades: nonPrime.length,
    primeAvgR: rrAvg(prime),
    nonPrimeAvgR: rrAvg(nonPrime),
  };
}

// ---------------------------------------------------------------------------
// R:R QUALITY FILTER  (Dashboard)
// ---------------------------------------------------------------------------
export function computeRRQualityFilter(trades: Trade[]) {
  const withRR = trades.filter((t): t is Trade & { rr: number } => typeof t.rr === 'number');
  const highRR = withRR.filter((t) => t.rr >= 2);
  const lowRR = withRR.filter((t) => t.rr < 2);
  const avgAll = withRR.length ? withRR.reduce((s, t) => s + t.rr, 0) / withRR.length : 0;

  const sorted = [...trades].sort((a, b) => a.trade_date.localeCompare(b.trade_date) || a.created_at.localeCompare(b.created_at));
  let maxStreak = 0;
  let streak = 0;
  for (const t of sorted) {
    if (t.result === 'W') {
      streak += 1;
      maxStreak = Math.max(maxStreak, streak);
    } else if (t.result === 'L') {
      streak = 0;
    }
  }

  return {
    avgRRAll: avgAll,
    highRRCount: highRR.length,
    highRRWinRate: winRateOf(highRR),
    lowRRCount: lowRR.length,
    lowRRWinRate: winRateOf(lowRR),
    maxConsecutiveWins: maxStreak,
  };
}

// ---------------------------------------------------------------------------
// HEATMAP HOUR TOTALS  (Session Heatmap TOTAL row, Best Hours, SL Analysis signal side)
// ---------------------------------------------------------------------------
export interface HourTotal {
  hour: number;
  label: string;
  session: string;
  signalCount: number; // value === 1
  slCount: number; // value === -1
  byMonth: number[]; // signalCount per month index 0-11
}

export function computeHourTotals(signals: HeatmapSignal[], sessionDefs: SessionDefinition[], year: number): HourTotal[] {
  return Array.from({ length: 24 }, (_, hour) => {
    const rows = signals.filter((s) => s.hour_slot === hour && s.signal_date.startsWith(String(year)));
    const byMonth = Array.from({ length: 12 }, (_, m) => {
      const mk = `${year}-${String(m + 1).padStart(2, '0')}`;
      return rows.filter((s) => s.signal_date.startsWith(mk) && s.value === 1).length;
    });
   const matches = sessionsForHour(hour, sessionDefs);
    const killzoneMatch = matches.find((m) => m.kind === 'killzone');
    const sessionMatch = matches.find((m) => m.kind === 'session');
    return {
      hour,
      label: `${String(hour).padStart(2, '0')}-${String((hour + 1) % 24).padStart(2, '0')}`,
      session: killzoneMatch?.name ?? sessionMatch?.name ?? '—',
      signalCount: rows.filter((s) => s.value === 1).length,
      slCount: rows.filter((s) => s.value === -1).length,
      byMonth,
    };
  });
}

// ---------------------------------------------------------------------------
// BEST HOURS  (ranking, prime share, dead zone, top hour)
// ---------------------------------------------------------------------------
export function computeBestHours(hourTotals: HourTotal[]) {
  const totalSignals = hourTotals.reduce((s, h) => s + h.signalCount, 0);
  const ranked = [...hourTotals].sort((a, b) => b.signalCount - a.signalCount);
  const topHour = ranked[0];
  const deadZones = hourTotals.filter((h) => h.signalCount === 0);
  return {
    totalSignals,
    topHour,
    peakCount: topHour?.signalCount ?? 0,
    primeShare: totalSignals ? (topHour?.signalCount ?? 0) / totalSignals : 0,
    deadZoneLabel: deadZones[0]?.label ?? null,
    ranked: ranked.map((h) => ({ ...h, share: totalSignals ? h.signalCount / totalSignals : 0 })),
    top3: ranked.slice(0, 3),
  };
}

// ---------------------------------------------------------------------------
// MONTHLY ANALYSIS  (signals per session per month, active days, signals/day)
// ---------------------------------------------------------------------------
export interface MonthlySessionRow {
  month: string;
  year: number;
  total: number;
  pctOfYear: number;
  bySession: Record<string, number>;
  activeDays: number;
  signalsPerDay: number;
}

export function computeMonthlyAnalysis(
  signals: HeatmapSignal[],
  sessionDefs: SessionDefinition[],
  year: number
): { rows: MonthlySessionRow[]; totals: { total: number; peakMonth: string; bestSession: string; kzSignals: number } } {
  const sessionNames = sessionDefs.map((d) => d.name);
  const yearSignals = signals.filter((s) => s.signal_date.startsWith(String(year)) && s.value === 1);
  const yearTotal = yearSignals.length;

  const rows = MONTH_NAMES.map((name, i) => {
    const mk = `${year}-${String(i + 1).padStart(2, '0')}`;
    const monthRows = yearSignals.filter((s) => s.signal_date.startsWith(mk));
    const bySession: Record<string, number> = {};
    for (const n of sessionNames) bySession[n] = 0;
    const activeDaySet = new Set<string>();
    for (const s of monthRows) {
      const sess = primarySessionForHour(s.hour_slot, sessionDefs);
      if (sess) bySession[sess.name] = (bySession[sess.name] ?? 0) + 1;
      activeDaySet.add(s.signal_date);
    }
    return {
      month: name,
      year,
      total: monthRows.length,
      pctOfYear: yearTotal ? monthRows.length / yearTotal : 0,
      bySession,
      activeDays: activeDaySet.size,
      signalsPerDay: activeDaySet.size ? monthRows.length / activeDaySet.size : 0,
    };
  });

  const peakRow = [...rows].sort((a, b) => b.total - a.total)[0];
  const sessionTotals: Record<string, number> = {};
  for (const r of rows) for (const [k, v] of Object.entries(r.bySession)) sessionTotals[k] = (sessionTotals[k] ?? 0) + v;
  const bestSessionEntry = Object.entries(sessionTotals).sort((a, b) => b[1] - a[1])[0];
  const kzSignals = sessionDefs
    .filter((d) => d.kind === 'killzone')
    .reduce((s, d) => s + (sessionTotals[d.name] ?? 0), 0);

  return {
    rows,
    totals: {
      total: yearTotal,
      peakMonth: peakRow?.total ? peakRow.month : '—',
      bestSession: bestSessionEntry?.[0] ?? '—',
      kzSignals,
    },
  };
}

// ---------------------------------------------------------------------------
// SL ANALYSIS  — signal-based (from heatmap) and trade-based (from Result='L')
// ---------------------------------------------------------------------------
export function computeSLAnalysisByHour(hourTotals: HourTotal[]) {
  return hourTotals.map((h) => {
    const denom = h.signalCount + h.slCount;
    return { ...h, total: denom, slRate: denom ? h.slCount / denom : 0 };
  });
}

export function computeSLAnalysisBySession(signals: HeatmapSignal[], sessionDefs: SessionDefinition[], year: number) {
  const sessionNames = Array.from(new Set(sessionDefs.map((d) => d.name)));
  const yearSignals = signals.filter((s) => s.signal_date.startsWith(String(year)));
  return sessionNames.map((name) => {
    const rows = yearSignals.filter((s) => primarySessionForHour(s.hour_slot, sessionDefs)?.name === name);
    const slHits = rows.filter((s) => s.value === -1).length;
    const signalHits = rows.filter((s) => s.value === 1).length;
    const total = slHits + signalHits;
    return { session: name, slHits, signalHits, total, slRate: total ? slHits / total : 0 };
  });
}

export function computeActualSLByMonth(trades: Trade[], year: number) {
  return MONTH_NAMES.map((name, i) => {
    const mk = `${year}-${String(i + 1).padStart(2, '0')}`;
    const rows = trades.filter((t) => monthKey(t.trade_date) === mk);
    const sl = rows.filter((t) => t.result === 'L').length;
    const wins = rows.filter((t) => t.result === 'W').length;
    const be = rows.filter((t) => t.result === 'BE').length;
    const total = rows.length;
    return {
      month: name,
      slTrades: sl,
      wins,
      be,
      total,
      slRate: total ? sl / total : 0,
      winRate: total ? wins / total : 0,
    };
  });
}

export function computeActualSLBySession(trades: Trade[]) {
  const sessionNames = Array.from(new Set(trades.map((t) => t.session).filter((v): v is string => !!v)));
  return sessionNames.map((session) => {
    const rows = trades.filter((t) => t.session === session);
    const sl = rows.filter((t) => t.result === 'L').length;
    const wins = rows.filter((t) => t.result === 'W').length;
    const be = rows.filter((t) => t.result === 'BE').length;
    const total = rows.length;
    return { session, slTrades: sl, wins, be, total, slRate: total ? sl / total : 0, winRate: total ? wins / total : 0 };
  });
}

// ---------------------------------------------------------------------------
// WEEKLY REVIEW  (auto-aggregated per ISO week, Monday start)
// ---------------------------------------------------------------------------
export interface WeekRow {
  weekNumber: number;
  weekStart: string;
  weekEnd: string;
  trades: number;
  wins: number;
  losses: number;
  be: number;
  winRate: number;
  netR: number;
}

function mondayOf(d: Date): Date {
  const day = d.getDay(); // 0 = Sun
  const diff = day === 0 ? -6 : 1 - day;
  const monday = new Date(d);
  monday.setDate(d.getDate() + diff);
  monday.setHours(0, 0, 0, 0);
  return monday;
}

export function computeWeeklyReview(trades: Trade[], year: number): WeekRow[] {
  const jan1 = new Date(year, 0, 1);
  const firstMonday = mondayOf(jan1);
  const weeks: WeekRow[] = [];
  for (let w = 0; w < 53; w++) {
    const start = new Date(firstMonday);
    start.setDate(firstMonday.getDate() + w * 7);
    if (start.getFullYear() > year) break;
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    const startStr = start.toISOString().slice(0, 10);
    const endStr = end.toISOString().slice(0, 10);
    if (start.getFullYear() < year && end.getFullYear() < year) continue;
    const rows = trades.filter((t) => t.trade_date >= startStr && t.trade_date <= endStr);
    const wins = rows.filter((t) => t.result === 'W').length;
    const losses = rows.filter((t) => t.result === 'L').length;
    const be = rows.filter((t) => t.result === 'BE').length;
    weeks.push({
      weekNumber: w + 1,
      weekStart: startStr,
      weekEnd: endStr,
      trades: rows.length,
      wins,
      losses,
      be,
      winRate: wins + losses > 0 ? wins / (wins + losses) : 0,
      netR: rows.reduce((s, t) => s + (t.net_pnl ?? 0), 0),
    });
  }
  return weeks;
}
