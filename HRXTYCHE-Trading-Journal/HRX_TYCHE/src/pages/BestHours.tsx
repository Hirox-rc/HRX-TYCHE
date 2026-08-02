import { useMemo, useState } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { StatCard } from '@/components/ui/StatCard';
import { Badge } from '@/components/ui/Badge';
import { SessionRing } from '@/components/ui/SessionRing';
import { useData } from '@/context/DataContext';
import { computeHourTotals, computeBestHours } from '@/lib/aggregations';
import { PRIME_WINDOWS } from '@/lib/constants';

const pct = (v: number) => `${(v * 100).toFixed(1)}%`;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export default function BestHours() {
  const { heatmapSignals, sessionDefs } = useData();
  const [year, setYear] = useState(new Date().getFullYear());
  const hourTotals = useMemo(() => computeHourTotals(heatmapSignals, sessionDefs, year), [heatmapSignals, sessionDefs, year]);
  const best = useMemo(() => computeBestHours(hourTotals), [hourTotals]);
  const intensity = hourTotals.map((h) => h.signalCount);

  return (
    <AppLayout title="Best Hours" subtitle="Top hourly signal distribution">
      <div className="mb-4 flex justify-end">
        <select value={year} onChange={(e) => setYear(Number(e.target.value))} className="rounded-lg border border-border bg-surface2 px-3 py-2 text-sm">
          {[year - 1, year, year + 1].map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Top Hour" value={best.topHour?.label ?? '—'} tone="gold" />
        <StatCard label="Peak Count" value={best.peakCount} />
        <StatCard label="Prime Share" value={pct(best.primeShare)} />
        <StatCard label="Dead Zone" value={best.deadZoneLabel ?? '—'} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-xl2 border border-border bg-surface p-5 shadow-panel lg:col-span-1">
          <h2 className="mb-3 font-display text-sm font-semibold">YTD Hour Ranking — Top 3</h2>
          <div className="mb-4 flex justify-center"><SessionRing sessionDefs={sessionDefs} intensity={intensity} size={220} showLabels={false} /></div>
          <ol className="space-y-2">
            {best.top3.map((h, i) => (
              <li key={h.hour} className="flex items-center justify-between rounded-lg bg-surface2 px-3 py-2 text-sm">
                <span className="flex items-center gap-2">
                  <span className="text-gold">{['🥇', '🥈', '🥉'][i]}</span>
                  <span className="font-tabular font-medium">{h.label}</span>
                  <span className="text-xs text-muted">{h.session}</span>
                </span>
                <span className="font-tabular">{h.signalCount}</span>
              </li>
            ))}
          </ol>
        </div>

        <div className="overflow-x-auto rounded-xl2 border border-border bg-surface shadow-panel lg:col-span-2">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs uppercase tracking-wide text-muted">
                <th className="px-3 py-2.5">Hour</th>
                <th className="px-3 py-2.5">Session</th>
                <th className="px-3 py-2.5">Total</th>
                <th className="px-3 py-2.5">% Share</th>
                <th className="px-3 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody>
              {best.ranked.map((h) => {
                const isPrime = PRIME_WINDOWS.includes(h.label);
                const status = h.signalCount === 0 ? 'Dead Zone' : isPrime ? '⭐ PRIME' : 'Active';
                return (
                  <tr key={h.hour} className="border-b border-border/60 font-tabular">
                    <td className="px-3 py-2 font-medium">{h.label}</td>
                    <td className="px-3 py-2">{h.session}</td>
                    <td className="px-3 py-2">{h.signalCount}</td>
                    <td className="px-3 py-2">{pct(h.share)}</td>
                    <td className="px-3 py-2">
                      <Badge tone={status === 'Dead Zone' ? 'muted' : status.includes('PRIME') ? 'gold' : 'win'}>{status}</Badge>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="mt-6 overflow-x-auto rounded-xl2 border border-border bg-surface shadow-panel">
        <table className="w-full min-w-[900px] text-left text-sm">
          <thead>
            <tr className="border-b border-border text-xs uppercase tracking-wide text-muted">
              <th className="px-3 py-2.5">Hour</th>
              {MONTHS.map((m) => <th key={m} className="px-3 py-2.5">{m}</th>)}
            </tr>
          </thead>
          <tbody>
            {hourTotals.map((h) => (
              <tr key={h.hour} className="border-b border-border/60 font-tabular">
                <td className="px-3 py-2 font-medium">{h.label}</td>
                {h.byMonth.map((c, i) => <td key={i} className="px-3 py-2">{c || ''}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AppLayout>
  );
}
