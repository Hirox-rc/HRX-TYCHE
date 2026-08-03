import { useMemo, useState } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { SessionRing } from '@/components/ui/SessionRing';
import { useData } from '@/context/DataContext';
import { useAuth } from '@/context/AuthContext';
import { setHeatmapCell } from '@/lib/api/heatmap';
import { HOUR_SLOTS } from '@/lib/constants';
import { computeHourTotals } from '@/lib/aggregations';
import { hourInRange } from '@/lib/killzones';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function daysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate();
}

export default function SessionHeatmap() {
  const { user } = useAuth();
  const { heatmapSignals, sessionDefs, refetch } = useData();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [showKillzones, setShowKillzones] = useState(true);
  const [view, setView] = useState<'grid' | 'ring'>('grid');

  const dayCount = daysInMonth(year, month);
  const monthPrefix = `${year}-${String(month + 1).padStart(2, '0')}`;

  const grid = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of heatmapSignals) {
      if (s.signal_date.startsWith(monthPrefix)) map.set(`${s.signal_date}|${s.hour_slot}`, s.value ?? 0);
    }
    return map;
  }, [heatmapSignals, monthPrefix]);

  const hourTotals = useMemo(() => computeHourTotals(heatmapSignals, sessionDefs, year), [heatmapSignals, sessionDefs, year]);
  const intensity = useMemo(() => hourTotals.map((h) => h.signalCount), [hourTotals]);

  const killzoneHours = useMemo(() => {
    const kz = sessionDefs.filter((d) => d.kind === 'killzone');
    return new Set(
      Array.from({ length: 24 }, (_, h) => h).filter((h) => kz.some((k) => hourInRange(h, k.start_hour, k.end_hour)))
    );
  }, [sessionDefs]);

  async function cycleCell(dateStr: string, hour: number) {
    if (!user) return;
    const current = grid.get(`${dateStr}|${hour}`);
    const next = current === undefined ? 1 : current === 1 ? -1 : current === -1 ? null : 1;
    await setHeatmapCell(user.id, dateStr, hour, next as 1 | -1 | null);
    await refetch();
  }

  const colTotals = HOUR_SLOTS.map((_, hour) => {
    let count = 0;
    for (let d = 1; d <= dayCount; d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      if (grid.get(`${dateStr}|${hour}`) === 1) count++;
    }
    return count;
  });

  return (
    <AppLayout title="Session Heatmap" subtitle="Click a cell to cycle: blank → signal fired → SL hit → blank">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select value={month} onChange={(e) => setMonth(Number(e.target.value))} className={selectCls}>
            {MONTHS.map((m, i) => <option key={m} value={i}>{m}</option>)}
          </select>
          <select value={year} onChange={(e) => setYear(Number(e.target.value))} className={selectCls}>
            {[year - 1, year, year + 1].map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
          <label className="flex items-center gap-1.5 text-sm text-muted">
            <input type="checkbox" checked={showKillzones} onChange={(e) => setShowKillzones(e.target.checked)} />
            Killzone overlay
          </label>
        </div>
        <div className="flex rounded-lg border border-border p-1">
          <button onClick={() => setView('grid')} className={`rounded px-3 py-1 text-xs ${view === 'grid' ? 'bg-gold text-bg' : 'text-muted'}`}>Grid</button>
          <button onClick={() => setView('ring')} className={`rounded px-3 py-1 text-xs ${view === 'ring' ? 'bg-gold text-bg' : 'text-muted'}`}>Ring</button>
        </div>
      </div>

      {view === 'ring' ? (
        <div className="flex flex-col items-center rounded-xl2 border border-border bg-surface p-8 shadow-panel">
          <SessionRing sessionDefs={sessionDefs} intensity={intensity} size={380} />
          <p className="mt-4 text-xs text-muted">Dot size = signal density for that hour, year-to-date {year}. Gold dashed arcs = killzones.</p>
        </div>
      ) : (
        <div className="max-h-[70vh] scrollbar-none overflow-x-auto overflow-y-auto rounded-lg border border-border bg-surface shadow-panel">
          <table className="w-full min-w-[1400px] border-collapse text-xs">
            <thead>
              <tr>
                <th className="sticky left-0 top-0 z-30 bg-surface px-2 py-2 text-left font-medium text-muted shadow-[0_1px_0_0_rgb(var(--border))]">Date</th>
                {HOUR_SLOTS.map((h, hour) => (
                  <th
                    key={h}
                    className={`sticky top-0 z-20 bg-surface px-1.5 py-2 font-tabular font-medium shadow-[0_1px_0_0_rgb(var(--border))] ${showKillzones && killzoneHours.has(hour) ? 'text-gold' : 'text-muted'}`}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: dayCount }, (_, i) => i + 1).map((day) => {
                const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                return (
                  <tr key={dateStr} className="border-t border-border/60">
                    <td className="sticky left-0 z-10 bg-surface px-2 py-1 font-tabular text-muted">{dateStr}</td>
                    {HOUR_SLOTS.map((_, hour) => {
                      const v = grid.get(`${dateStr}|${hour}`);
                      return (
                        <td key={hour} className="p-0.5">
                          <button
                            onClick={() => cycleCell(dateStr, hour)}
                            className={`h-6 w-full min-w-[26px] rounded transition-colors ${
                              v === 1 ? 'bg-win/70 hover:bg-win' : v === -1 ? 'bg-loss/70 hover:bg-loss' : 'bg-surface2 hover:bg-border'
                            } ${showKillzones && killzoneHours.has(hour) ? 'ring-1 ring-inset ring-gold/40' : ''}`}
                            aria-label={`${dateStr} ${HOUR_SLOTS[hour]}: ${v === 1 ? 'signal' : v === -1 ? 'SL hit' : 'none'}`}
                          />
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
              <tr className="border-t-2 border-border font-semibold">
                <td className="sticky left-0 z-10 bg-surface px-2 py-2 text-muted">TOTAL</td>
                {colTotals.map((c, i) => (
                  <td key={i} className="px-1.5 py-2 text-center font-tabular">{c || ''}</td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-4 text-xs text-muted">
        <Legend swatch="bg-win/70" label="Signal fired" />
        <Legend swatch="bg-loss/70" label="Signal fired, SL hit" />
        <Legend swatch="bg-surface2 ring-1 ring-gold/40" label="Killzone hour" />
      </div>
    </AppLayout>
  );
}

const selectCls = 'rounded-lg border border-border bg-surface2 px-3 py-2 text-sm outline-none focus:border-gold';

function Legend({ swatch, label }: { swatch: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={`inline-block h-3 w-3 rounded ${swatch}`} />
      {label}
    </span>
  );
}
