import { TrendingUp, TrendingDown, Minus, ShieldCheck, ShieldOff, Flame, ArrowDownRight } from 'lucide-react';
import type { WeeklyAnalysis, TrendMetric } from '@/lib/weeklyAnalysis';

const money = (v: number) => `${v < 0 ? '-' : ''}$${Math.abs(v).toFixed(2)}`;
const pct = (v: number) => `${(v * 100).toFixed(0)}%`;

function TrendPill({ label, value, format, metric }: { label: string; value: string; format?: string; metric: TrendMetric }) {
  const improved = metric.higherIsBetter ? metric.delta >= 0 : metric.delta <= 0;
  const flat = Math.abs(metric.delta) < 0.0001;
  const Icon = flat ? Minus : improved ? TrendingUp : TrendingDown;
  const color = flat ? 'text-muted' : improved ? 'text-win' : 'text-loss';
  return (
    <div className="rounded-xl2 border border-border bg-surface p-4 shadow-panel">
      <div className="text-xs font-medium uppercase tracking-wide text-muted">{label}</div>
      <div className="mt-2 font-display font-tabular text-2xl font-semibold text-text">{value}</div>
      <div className={`mt-1 flex items-center gap-1 text-xs ${color}`}>
        <Icon size={12} />
        vs your trailing average{format ? ` (${format})` : ''}
      </div>
    </div>
  );
}

export function WeeklyAnalystPanel({ analysis }: { analysis: WeeklyAnalysis }) {
  const a = analysis;

  if (a.trades === 0) {
    return (
      <div className="rounded-xl2 border border-dashed border-border bg-surface p-8 text-center text-sm text-muted">
        No trades logged for {a.weekStart} → {a.weekEnd}. Analysis will appear once you have trades in this week.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <TrendPill label="Win Rate" value={pct(a.winRate)} metric={a.trend.winRate} format={pct(a.trend.winRate.baseline)} />
        <TrendPill label="Net PnL" value={money(a.netPnl)} metric={a.trend.netPnl} format={money(a.trend.netPnl.baseline)} />
        <TrendPill label="Avg R:R" value={a.avgRR.toFixed(2)} metric={a.trend.avgRR} format={a.trend.avgRR.baseline.toFixed(2)} />
        <TrendPill label="Avg Leverage" value={`${a.trend.avgLeverage.thisWeek.toFixed(0)}x`} metric={a.trend.avgLeverage} format={`${a.trend.avgLeverage.baseline.toFixed(0)}x`} />
      </div>

      <div className="rounded-xl2 border border-gold/30 bg-gold/5 p-5">
        <h3 className="mb-3 font-display text-sm font-semibold text-gold">Key Observations</h3>
        <ul className="space-y-2">
          {a.observations.map((obs, i) => (
            <li key={i} className="flex items-start gap-2 text-sm text-text">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gold" />
              {obs}
            </li>
          ))}
        </ul>
      </div>

      <div className="rounded-xl2 border border-border bg-surface p-5 shadow-panel">
        <h3 className="mb-3 font-display text-sm font-semibold text-text">Checklist Discipline</h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex items-center gap-3 rounded-lg border border-win/30 bg-win/5 p-3">
            <ShieldCheck size={20} className="shrink-0 text-win" />
            <div>
              <div className="text-xs text-muted">{a.discipline.validGateTrades} fully confirmed trades</div>
              <div className="font-tabular text-lg font-semibold text-win">{pct(a.discipline.validGateWinRate)} win rate</div>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-lg border border-loss/30 bg-loss/5 p-3">
            <ShieldOff size={20} className="shrink-0 text-loss" />
            <div>
              <div className="text-xs text-muted">{a.discipline.totalTrades - a.discipline.validGateTrades} trades without full confirmation</div>
              <div className="font-tabular text-lg font-semibold text-loss">{pct(a.discipline.otherWinRate)} win rate</div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl2 border border-border bg-surface p-4 shadow-panel">
          <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted"><Flame size={13} /> Current Streak</div>
          <div className="mt-2 font-display font-tabular text-xl font-semibold text-text">
            {a.streaks.currentStreakType ? `${a.streaks.currentStreakCount} ${a.streaks.currentStreakType}` : '—'}
          </div>
        </div>
        <div className="rounded-xl2 border border-border bg-surface p-4 shadow-panel">
          <div className="text-xs font-medium uppercase tracking-wide text-muted">Max Win / Loss Streak</div>
          <div className="mt-2 font-display font-tabular text-xl font-semibold text-text">
            <span className="text-win">{a.streaks.maxWinStreak}W</span> / <span className="text-loss">{a.streaks.maxLossStreak}L</span>
          </div>
        </div>
        <div className="rounded-xl2 border border-border bg-surface p-4 shadow-panel">
          <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted"><ArrowDownRight size={13} /> Max Drawdown</div>
          <div className="mt-2 font-display font-tabular text-xl font-semibold text-loss">{money(-a.maxDrawdownThisWeek)}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl2 border border-border bg-surface p-5 shadow-panel">
          <h3 className="mb-3 font-display text-sm font-semibold text-text">By Session</h3>
          <BreakdownTable rows={a.bySession} />
        </div>
        <div className="rounded-xl2 border border-border bg-surface p-5 shadow-panel">
          <h3 className="mb-3 font-display text-sm font-semibold text-text">By Setup</h3>
          <BreakdownTable rows={a.bySetup} />
        </div>
      </div>

      {a.sessionNotesThisWeek.length > 0 && (
        <div className="rounded-xl2 border border-border bg-surface p-5 shadow-panel">
          <h3 className="mb-3 font-display text-sm font-semibold text-text">This Week's Session Journal</h3>
          <div className="space-y-2">
            {a.sessionNotesThisWeek.map((n, i) => (
              <div key={i} className="flex gap-3 border-b border-border/60 pb-2 text-sm last:border-0">
                <span className="w-24 shrink-0 font-tabular text-xs text-muted">{n.note_date}</span>
                <span className="w-16 shrink-0 text-xs font-medium text-gold">{n.session}</span>
                <span className="text-text">{n.note}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function BreakdownTable({ rows }: { rows: Array<{ label: string; trades: number; winRate: number; netPnl: number }> }) {
  if (!rows.length) return <p className="text-sm text-muted">No data for this week.</p>;
  return (
    <table className="w-full text-left text-sm">
      <thead>
        <tr className="border-b border-border text-xs uppercase tracking-wide text-muted">
          <th className="py-1.5 pr-3">Label</th>
          <th className="py-1.5 pr-3">Trades</th>
          <th className="py-1.5 pr-3">Win %</th>
          <th className="py-1.5 pr-3">Net PnL</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.label} className="border-b border-border/60 font-tabular">
            <td className="py-1.5 pr-3">{r.label}</td>
            <td className="py-1.5 pr-3">{r.trades}</td>
            <td className="py-1.5 pr-3">{pct(r.winRate)}</td>
            <td className={`py-1.5 pr-3 ${r.netPnl >= 0 ? 'text-win' : 'text-loss'}`}>{money(r.netPnl)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}