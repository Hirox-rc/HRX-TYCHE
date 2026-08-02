import { useMemo, useState } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { StatCard } from '@/components/ui/StatCard';
import { Badge } from '@/components/ui/Badge';
import { useData } from '@/context/DataContext';
import {
  computeHourTotals, computeSLAnalysisByHour, computeSLAnalysisBySession,
  computeActualSLByMonth, computeActualSLBySession,
} from '@/lib/aggregations';

const pct = (v: number) => `${(v * 100).toFixed(1)}%`;

function riskLabel(rate: number, hasData: boolean) {
  if (!hasData) return { label: '—', tone: 'muted' as const };
  if (rate === 0) return { label: '—', tone: 'muted' as const };
  if (rate < 0.15) return { label: '🟢 LOW', tone: 'win' as const };
  if (rate < 0.35) return { label: '🟡 MED', tone: 'gold' as const };
  return { label: '🔴 HIGH', tone: 'loss' as const };
}

export default function SLAnalysis() {
  const { trades, heatmapSignals, sessionDefs } = useData();
  const [year, setYear] = useState(new Date().getFullYear());

  const hourTotals = useMemo(() => computeHourTotals(heatmapSignals, sessionDefs, year), [heatmapSignals, sessionDefs, year]);
  const byHour = useMemo(() => computeSLAnalysisByHour(hourTotals), [hourTotals]);
  const bySession = useMemo(() => computeSLAnalysisBySession(heatmapSignals, sessionDefs, year), [heatmapSignals, sessionDefs, year]);
  const actualByMonth = useMemo(() => computeActualSLByMonth(trades, year), [trades, year]);
  const actualBySession = useMemo(() => computeActualSLBySession(trades), [trades]);

  const totalSLHits = byHour.reduce((s, h) => s + h.slCount, 0);
  const actualSLTrades = trades.filter((t) => t.result === 'L').length;
  const riskiestHour = [...byHour].sort((a, b) => b.slRate - a.slRate)[0];
  const riskiestSession = [...bySession].sort((a, b) => b.slRate - a.slRate)[0];
  const overallSLRate = actualSLTrades && trades.length ? actualSLTrades / trades.length : 0;

  return (
    <AppLayout title="SL Analysis" subtitle="False-trade / stop-loss tracker — signal-based and actual-trade-based">
      <div className="mb-4 flex justify-end">
        <select value={year} onChange={(e) => setYear(Number(e.target.value))} className="rounded-lg border border-border bg-surface2 px-3 py-2 text-sm">
          {[year - 1, year, year + 1].map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <StatCard label="Total SL Hits" value={totalSLHits} sublabel="signal-based" />
        <StatCard label="Actual Trade SL" value={actualSLTrades} sublabel="from Result = L" tone="loss" />
        <StatCard label="Riskiest Hour" value={riskiestHour?.label ?? '—'} />
        <StatCard label="Riskiest Session" value={riskiestSession?.session ?? '—'} />
        <StatCard label="% Actual Trades = L" value={pct(overallSLRate)} tone="loss" />
        <StatCard label="Overall SL Rate" value={pct(overallSLRate)} />
      </div>

      <div className="mt-6">
        <h2 className="mb-2 font-display text-sm font-semibold">SL Hits by Hour — Signal-Based</h2>
        <div className="overflow-x-auto rounded-xl2 border border-border bg-surface shadow-panel">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs uppercase tracking-wide text-muted">
                <th className="px-3 py-2.5">Hour</th><th className="px-3 py-2.5">Session</th>
                <th className="px-3 py-2.5">SL Hits</th><th className="px-3 py-2.5">Signal Hits</th>
                <th className="px-3 py-2.5">Total</th><th className="px-3 py-2.5">SL Rate</th><th className="px-3 py-2.5">Risk</th>
              </tr>
            </thead>
            <tbody>
              {byHour.map((h) => {
                const risk = riskLabel(h.slRate, h.total > 0);
                return (
                  <tr key={h.hour} className="border-b border-border/60 font-tabular">
                    <td className="px-3 py-2 font-medium">{h.label}</td>
                    <td className="px-3 py-2">{h.session}</td>
                    <td className="px-3 py-2">{h.slCount}</td>
                    <td className="px-3 py-2">{h.signalCount}</td>
                    <td className="px-3 py-2">{h.total}</td>
                    <td className="px-3 py-2">{h.total ? pct(h.slRate) : '—'}</td>
                    <td className="px-3 py-2"><Badge tone={risk.tone}>{risk.label}</Badge></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div>
          <h2 className="mb-2 font-display text-sm font-semibold">SL Hits by Session — Signal-Based</h2>
          <div className="overflow-x-auto rounded-xl2 border border-border bg-surface shadow-panel">
            <table className="w-full text-left text-sm">
              <thead><tr className="border-b border-border text-xs uppercase tracking-wide text-muted">
                <th className="px-3 py-2.5">Session</th><th className="px-3 py-2.5">SL Hits</th><th className="px-3 py-2.5">Signal Hits</th><th className="px-3 py-2.5">SL Rate</th>
              </tr></thead>
              <tbody>
                {bySession.map((s) => (
                  <tr key={s.session} className="border-b border-border/60 font-tabular">
                    <td className="px-3 py-2">{s.session}</td><td className="px-3 py-2">{s.slHits}</td>
                    <td className="px-3 py-2">{s.signalHits}</td><td className="px-3 py-2">{s.total ? pct(s.slRate) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div>
          <h2 className="mb-2 font-display text-sm font-semibold">Actual SL Trades by Session — From Trade Log</h2>
          <div className="overflow-x-auto rounded-xl2 border border-border bg-surface shadow-panel">
            <table className="w-full text-left text-sm">
              <thead><tr className="border-b border-border text-xs uppercase tracking-wide text-muted">
                <th className="px-3 py-2.5">Session</th><th className="px-3 py-2.5">SL (L)</th><th className="px-3 py-2.5">Wins</th><th className="px-3 py-2.5">SL Rate</th>
              </tr></thead>
              <tbody>
                {actualBySession.map((s) => (
                  <tr key={s.session} className="border-b border-border/60 font-tabular">
                    <td className="px-3 py-2">{s.session}</td><td className="px-3 py-2 text-loss">{s.slTrades}</td>
                    <td className="px-3 py-2 text-win">{s.wins}</td><td className="px-3 py-2">{s.total ? pct(s.slRate) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="mt-6">
        <h2 className="mb-2 font-display text-sm font-semibold">Actual SL Trades by Month — From Trade Log (Result = L)</h2>
        <div className="overflow-x-auto rounded-xl2 border border-border bg-surface shadow-panel">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead><tr className="border-b border-border text-xs uppercase tracking-wide text-muted">
              <th className="px-3 py-2.5">Month</th><th className="px-3 py-2.5">SL (L)</th><th className="px-3 py-2.5">Wins</th>
              <th className="px-3 py-2.5">BE</th><th className="px-3 py-2.5">Total</th><th className="px-3 py-2.5">SL Rate</th><th className="px-3 py-2.5">Win Rate</th>
            </tr></thead>
            <tbody>
              {actualByMonth.map((m) => {
                const risk = riskLabel(m.slRate, m.total > 0);
                return (
                  <tr key={m.month} className="border-b border-border/60 font-tabular">
                    <td className="px-3 py-2 font-medium">{m.month}</td>
                    <td className="px-3 py-2 text-loss">{m.slTrades}</td>
                    <td className="px-3 py-2 text-win">{m.wins}</td>
                    <td className="px-3 py-2">{m.be}</td>
                    <td className="px-3 py-2">{m.total}</td>
                    <td className="px-3 py-2">{m.total ? <Badge tone={risk.tone}>{pct(m.slRate)}</Badge> : '—'}</td>
                    <td className="px-3 py-2">{m.total ? pct(m.winRate) : '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </AppLayout>
  );
}
