// Types kept minimal/local so this module has no dependency on the app's full Trade type —
// it only reads the specific fields it actually needs.
export interface AnalysisTrade {
  trade_date: string;
  created_at: string;
  result: 'W' | 'L' | 'BE' | null;
  net_pnl: number | null;
  rr: number | null;
  lev: number | null;
  session: string | null;
  setup_type: string | null;
  tradeGate?: string;
  next_wallet: number | null;
}

export interface AnalysisSessionNote {
  tv_link: any;
  note_date: string;
  session: string;
  direction: 'Up' | 'Down' | 'Consolidation';
  note: string;
}

function winRateOf(rows: AnalysisTrade[]): number {
  const wins = rows.filter((t) => t.result === 'W').length;
  const losses = rows.filter((t) => t.result === 'L').length;
  return wins + losses > 0 ? wins / (wins + losses) : 0;
}

function avgOf(values: number[]): number {
  return values.length ? values.reduce((s, v) => s + v, 0) / values.length : 0;
}

function inWeek(dateStr: string, start: string, end: string): boolean {
  return dateStr >= start && dateStr <= end;
}

/** Monday of the week containing weekEnd, minus `weeksBack` full weeks — used to build the trailing baseline window. */
function shiftWeek(dateStr: string, weeks: number): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + weeks * 7);
  return d.toISOString().slice(0, 10);
}

export interface TrendMetric {
  thisWeek: number;
  baseline: number;
  delta: number;
  higherIsBetter: boolean;
}

export interface DisciplineAnalysis {
  totalTrades: number;
  validGateTrades: number;
  validGateShare: number;
  validGateWinRate: number;
  otherWinRate: number;
}

export interface StreakAnalysis {
  maxWinStreak: number;
  maxLossStreak: number;
  currentStreakType: 'W' | 'L' | 'BE' | null;
  currentStreakCount: number;
}

export interface SessionSetupRow {
  label: string;
  trades: number;
  winRate: number;
  netPnl: number;
}

export interface WeeklyAnalysis {
  weekStart: string;
  weekEnd: string;
  trades: number;
  wins: number;
  losses: number;
  be: number;
  winRate: number;
  netPnl: number;
  avgRR: number;
  trend: {
    winRate: TrendMetric;
    netPnl: TrendMetric;
    avgRR: TrendMetric;
    avgLeverage: TrendMetric;
  };
  discipline: DisciplineAnalysis;
  streaks: StreakAnalysis;
  bySession: SessionSetupRow[];
  bySetup: SessionSetupRow[];
  maxDrawdownThisWeek: number;
  weekStartWallet: number | null;
  weekEndWallet: number | null;
  sessionNotesThisWeek: AnalysisSessionNote[];
  observations: string[];
}

export function computeWeeklyAnalysis(
  weekStart: string,
  weekEnd: string,
  allTrades: AnalysisTrade[],
  allSessionNotes: AnalysisSessionNote[],
  baselineWeeks = 4
): WeeklyAnalysis {
  const weekTrades = allTrades.filter((t) => inWeek(t.trade_date, weekStart, weekEnd));
  const sorted = [...weekTrades].sort((a, b) => a.trade_date.localeCompare(b.trade_date) || a.created_at.localeCompare(b.created_at));

  const wins = sorted.filter((t) => t.result === 'W').length;
  const losses = sorted.filter((t) => t.result === 'L').length;
  const be = sorted.filter((t) => t.result === 'BE').length;
  const winRate = winRateOf(sorted);
  const netPnl = sorted.reduce((s, t) => s + (t.net_pnl ?? 0), 0);
  const rrValues = sorted.map((t) => t.rr).filter((v): v is number => typeof v === 'number');
  const avgRR = avgOf(rrValues);

  const baselineStart = shiftWeek(weekStart, -7 * baselineWeeks);
  const baselineEnd = shiftWeek(weekStart, -1);
  const baselineTrades = allTrades.filter((t) => inWeek(t.trade_date, baselineStart, baselineEnd));
  const baselineWinRate = winRateOf(baselineTrades);
  const baselineNetPnl = baselineTrades.length ? baselineTrades.reduce((s, t) => s + (t.net_pnl ?? 0), 0) / baselineWeeks : 0;
  const baselineRR = avgOf(baselineTrades.map((t) => t.rr).filter((v): v is number => typeof v === 'number'));
  const baselineLev = avgOf(baselineTrades.map((t) => t.lev).filter((v): v is number => typeof v === 'number'));
  const thisWeekLev = avgOf(sorted.map((t) => t.lev).filter((v): v is number => typeof v === 'number'));

  const trend = {
    winRate: { thisWeek: winRate, baseline: baselineWinRate, delta: winRate - baselineWinRate, higherIsBetter: true },
    netPnl: { thisWeek: netPnl, baseline: baselineNetPnl, delta: netPnl - baselineNetPnl, higherIsBetter: true },
    avgRR: { thisWeek: avgRR, baseline: baselineRR, delta: avgRR - baselineRR, higherIsBetter: true },
    avgLeverage: { thisWeek: thisWeekLev, baseline: baselineLev, delta: thisWeekLev - baselineLev, higherIsBetter: false },
  };

  const validGate = sorted.filter((t) => t.tradeGate === 'VALID TO ENTER');
  const otherGate = sorted.filter((t) => t.tradeGate !== 'VALID TO ENTER');
  const discipline: DisciplineAnalysis = {
    totalTrades: sorted.length,
    validGateTrades: validGate.length,
    validGateShare: sorted.length ? validGate.length / sorted.length : 0,
    validGateWinRate: winRateOf(validGate),
    otherWinRate: winRateOf(otherGate),
  };

  let maxWinStreak = 0, maxLossStreak = 0;
  let runW = 0, runL = 0;
  for (const t of sorted) {
    if (t.result === 'W') { runW += 1; runL = 0; maxWinStreak = Math.max(maxWinStreak, runW); }
    else if (t.result === 'L') { runL += 1; runW = 0; maxLossStreak = Math.max(maxLossStreak, runL); }
    else { runW = 0; runL = 0; }
  }
  let curType: 'W' | 'L' | 'BE' | null = null, curCount = 0;
  for (let i = sorted.length - 1; i >= 0; i--) {
    const r = sorted[i].result;
    if (!r) continue;
    if (curType === null) { curType = r; curCount = 1; }
    else if (r === curType) { curCount += 1; }
    else break;
  }
  const streaks: StreakAnalysis = { maxWinStreak, maxLossStreak, currentStreakType: curType, currentStreakCount: curCount };

  function breakdown(keyFn: (t: AnalysisTrade) => string | null): SessionSetupRow[] {
    const keys = Array.from(new Set(sorted.map(keyFn).filter((k): k is string => !!k)));
    return keys
      .map((label) => {
        const rows = sorted.filter((t) => keyFn(t) === label);
        return { label, trades: rows.length, winRate: winRateOf(rows), netPnl: rows.reduce((s, t) => s + (t.net_pnl ?? 0), 0) };
      })
      .sort((a, b) => b.trades - a.trades);
  }
  const bySession = breakdown((t) => t.session);
  const bySetup = breakdown((t) => t.setup_type);

  let peak = -Infinity, maxDrawdown = 0;
  for (const t of sorted) {
    if (t.next_wallet === null) continue;
    peak = Math.max(peak, t.next_wallet);
    if (peak !== -Infinity) maxDrawdown = Math.max(maxDrawdown, peak - t.next_wallet);
  }
  const weekStartWallet = sorted.length ? (sorted[0].next_wallet !== null && sorted[0].net_pnl !== null ? sorted[0].next_wallet - sorted[0].net_pnl : null) : null;
  const weekEndWallet = sorted.length ? sorted[sorted.length - 1].next_wallet : null;

  const sessionNotesThisWeek = allSessionNotes
    .filter((n) => inWeek(n.note_date, weekStart, weekEnd))
    .sort((a, b) => a.note_date.localeCompare(b.note_date));

  const observations: string[] = [];
  if (sorted.length === 0) {
    observations.push('No trades logged this week.');
  } else {
    if (Math.abs(trend.winRate.delta) >= 0.1) {
      observations.push(
        `Win rate this week (${(winRate * 100).toFixed(0)}%) is ${Math.abs(trend.winRate.delta * 100).toFixed(0)} points ${trend.winRate.delta >= 0 ? 'above' : 'below'} your trailing ${baselineWeeks}-week average (${(baselineWinRate * 100).toFixed(0)}%).`
      );
    }
    if (discipline.totalTrades > 0 && discipline.validGateShare < 1) {
      observations.push(
        `${discipline.totalTrades - discipline.validGateTrades} of ${discipline.totalTrades} trades this week were taken without full checklist confirmation (${(discipline.otherWinRate * 100).toFixed(0)}% win rate) vs ${(discipline.validGateWinRate * 100).toFixed(0)}% for fully confirmed trades.`
      );
    }
    if (streaks.currentStreakType === 'L' && streaks.currentStreakCount >= 2) {
      observations.push(`Currently on a ${streaks.currentStreakCount}-loss streak.`);
    }
    if (trend.avgLeverage.baseline > 0 && trend.avgLeverage.delta / trend.avgLeverage.baseline >= 0.2) {
      observations.push(
        `Average leverage this week (${thisWeekLev.toFixed(0)}x) is running noticeably higher than your trailing average (${baselineLev.toFixed(0)}x).`
      );
    }
    if (maxDrawdown > 0) {
      observations.push(`Largest peak-to-trough decline this week: $${maxDrawdown.toFixed(2)}.`);
    }
    if (bySession.length) {
      const best = [...bySession].sort((a, b) => b.netPnl - a.netPnl)[0];
      const worst = [...bySession].sort((a, b) => a.netPnl - b.netPnl)[0];
      if (best.label !== worst.label) {
        observations.push(`${best.label} was your best session this week ($${best.netPnl.toFixed(2)}); ${worst.label} was the weakest ($${worst.netPnl.toFixed(2)}).`);
      }
    }
  }

  return {
    weekStart, weekEnd, trades: sorted.length, wins, losses, be, winRate, netPnl, avgRR,
    trend, discipline, streaks, bySession, bySetup, maxDrawdownThisWeek: maxDrawdown,
    weekStartWallet, weekEndWallet, sessionNotesThisWeek, observations,
  };
}