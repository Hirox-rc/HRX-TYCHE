import { useMemo, useState } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { StatCard } from '@/components/ui/StatCard';
import { useData } from '@/context/DataContext';
import { computeMonthlyAnalysis } from '@/lib/aggregations';

const pct = (v: number) => `${(v * 100).toFixed(1)}%`;

export default function MonthlyAnalysis() {
  const { heatmapSignals, sessionDefs } = useData();
  const [year, setYear] = useState(new Date().getFullYear());
  const { rows, totals } = useMemo(() => computeMonthlyAnalysis(heatmapSignals, sessionDefs, year), [heatmapSignals, sessionDefs, year]);
  const sessionNames = sessionDefs.map((d) => d.name);

  return (
    <AppLayout title="Monthly Analysis" subtitle="Signal counts by session, month over month">
      <div className="mb-4 flex justify-end">
        <select value={year} onChange={(e) => setYear(Number(e.target.value))} className="rounded-lg border border-border bg-surface2 px-3 py-2 text-sm">
          {[year - 1, year, year + 1].map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Total Signals" value={totals.total} sublabel={`Jan–Dec ${year}`} />
        <StatCard label="Peak Month" value={totals.peakMonth} sublabel={`Jan–Dec ${year}`} />
        <StatCard label="Best Session" value={totals.bestSession} sublabel={`Jan–Dec ${year}`} tone="gold" />
        <StatCard label="KZ Signals" value={totals.kzSignals} sublabel={`Jan–Dec ${year}`} />
      </div>

      <div className="mt-6 overflow-x-auto rounded-xl2 border border-border bg-surface shadow-panel">
        <table className="w-full min-w-[900px] text-left text-sm">
          <thead>
            <tr className="border-b border-border text-xs uppercase tracking-wide text-muted">
              <th className="px-3 py-2.5">Month</th>
              <th className="px-3 py-2.5">Total</th>
              <th className="px-3 py-2.5">% of Yr</th>
              {sessionNames.map((s) => <th key={s} className="whitespace-nowrap px-3 py-2.5">{s}</th>)}
              <th className="px-3 py-2.5">Active Days</th>
              <th className="px-3 py-2.5">Signals/Day</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.month} className="border-b border-border/60 font-tabular">
                <td className="px-3 py-2 font-medium">{r.month}</td>
                <td className="px-3 py-2">{r.total}</td>
                <td className="px-3 py-2">{pct(r.pctOfYear)}</td>
                {sessionNames.map((s) => <td key={s} className="px-3 py-2">{r.bySession[s] ?? 0}</td>)}
                <td className="px-3 py-2">{r.activeDays}</td>
                <td className="px-3 py-2">{r.signalsPerDay.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AppLayout>
  );
}
