import { useEffect, useMemo, useState } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Badge } from '@/components/ui/Badge';
import { useData } from '@/context/DataContext';
import { useAuth } from '@/context/AuthContext';
import { computeWeeklyReview } from '@/lib/aggregations';
import { supabase } from '@/lib/supabase';
import type { WeeklyNote, MonthlyReflection } from '@/types';
import { computeWeeklyAnalysis } from '@/lib/weeklyAnalysis';
import { WeeklyAnalystPanel } from '@/components/WeeklyAnalystPanel';
import { listSessionNotes } from '@/lib/api/sessionJournal';
import type { SessionNote } from '@/types/sessionJournal';
import { exportWeeklyReviewPdf } from '@/lib/exportWeeklyPdf';
import { Download } from 'lucide-react';

const pct = (v: number) => `${(v * 100).toFixed(1)}%`;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export default function WeeklyReview() {
  const { user } = useAuth();
  const { trades } = useData();
  const [year, setYear] = useState(new Date().getFullYear());
  const [month, setMonth] = useState(new Date().getMonth());
  const weeks = useMemo(() => computeWeeklyReview(trades, year), [trades, year]);
    const [sessionNotes, setSessionNotes] = useState<SessionNote[]>([]);
const [selectedWeekStart, setSelectedWeekStart] = useState<string | null>(null);
  const defaultWeek = useMemo(() => {
  const withTrades = [...weeks].reverse().find((w) => w.trades > 0);
  return withTrades?.weekStart ?? weeks[weeks.length - 1]?.weekStart ?? null;
}, [weeks]);
const activeWeekStart = selectedWeekStart ?? defaultWeek;
const activeWeek = weeks.find((w) => w.weekStart === activeWeekStart);

const analysis = useMemo(() => {
  if (!activeWeek) return null;
  return computeWeeklyAnalysis(activeWeek.weekStart, activeWeek.weekEnd, trades, sessionNotes);
}, [activeWeek, trades, sessionNotes]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [reflection, setReflection] = useState<Partial<MonthlyReflection>>({});


  useEffect(() => {
    if (!user) return;
    supabase.from('weekly_notes').select('*').eq('user_id', user.id).then(({ data }) => {
      const map: Record<string, string> = {};
      (data as WeeklyNote[] | null)?.forEach((n) => { if (n.key_lesson) map[n.week_start] = n.key_lesson; });
      setNotes(map);
    });
  }, [user]);

  useEffect(() => {
    if (!user) return;
    supabase.from('monthly_reflections').select('*').eq('user_id', user.id).eq('year', year).eq('month', month + 1).maybeSingle()
      .then(({ data }) => setReflection((data as MonthlyReflection) ?? {}));
  }, [user, year, month]);

  useEffect(() => {
  if (!user) return;
  listSessionNotes(user.id).then(setSessionNotes);
}, [user]);

  async function saveNote(weekStart: string, value: string) {
    if (!user) return;
    setNotes((n) => ({ ...n, [weekStart]: value }));
    await supabase.from('weekly_notes').upsert({ user_id: user.id, week_start: weekStart, key_lesson: value }, { onConflict: 'user_id,week_start' });
  }

  async function saveReflection(field: keyof MonthlyReflection, value: string) {
    if (!user) return;
    const updated = { ...reflection, [field]: value };
    setReflection(updated);
    await supabase.from('monthly_reflections').upsert(
      { user_id: user.id, year, month: month + 1, ...updated },
      { onConflict: 'user_id,year,month' }
    );
  }

  const monthWeeks = weeks.filter((w) => {
    const start = new Date(w.weekStart);
    const end = new Date(w.weekEnd);
    return start.getMonth() === month || end.getMonth() === month;
  });

  return (
    <AppLayout title="Weekly Review" subtitle="Auto-aggregated from your Trade Log — add your own lessons">
      <div className="mb-4 overflow-x-auto rounded-xl2 border border-border bg-surface shadow-panel">
        <div className="mb-6 rounded-xl2 border border-border bg-surface p-5 shadow-panel">
  <div className="mb-4 flex items-center justify-end">
    <div className="mb-4 flex items-center justify-between gap-2">
  <h2 className="font-display text-lg font-semibold">Weekly Analyst</h2>
  <div className="flex items-center gap-3">
    <select
      value={activeWeekStart ?? ''}
      onChange={(e) => setSelectedWeekStart(e.target.value)}
      className="rounded-lg border border-border bg-surface2 px-3 py-1.5 text-sm"
    >
      {weeks.map((w) => (
        <option key={w.weekStart} value={w.weekStart}>
          {w.weekStart} → {w.weekEnd} {w.trades ? `(${w.trades} trades)` : ''}
        </option>
      ))}
    </select>
    <button
      onClick={() => analysis && exportWeeklyReviewPdf(analysis)}
      disabled={!analysis || analysis.trades === 0}
      className="flex items-center gap-1.5 rounded-lg border border-gold/30 px-3 py-1.5 text-sm font-medium text-gold hover:bg-gold/10 disabled:opacity-40"
    >
      <Download size={14} /> PDF
    </button>
  </div>
</div>
  </div>
  {analysis && <WeeklyAnalystPanel analysis={analysis} />}
</div>
        <table className="w-full min-w-[900px] text-left text-sm">
          <thead>
            <tr className="border-b border-border text-xs uppercase tracking-wide text-muted">
              <th className="px-3 py-2.5">Week</th><th className="px-3 py-2.5">Start</th><th className="px-3 py-2.5">End</th>
              <th className="px-3 py-2.5">Trades</th><th className="px-3 py-2.5">Wins</th><th className="px-3 py-2.5">Losses</th>
              <th className="px-3 py-2.5">BE</th><th className="px-3 py-2.5">Win Rate</th><th className="px-3 py-2.5">Net R</th>
              <th className="px-3 py-2.5">Key Lesson</th>
            </tr>
          </thead>
          <tbody>
            {weeks.map((w) => (
              <tr key={w.weekNumber} className="border-b border-border/60 font-tabular">
                <td className="px-3 py-2">{w.weekNumber}</td>
                <td className="px-3 py-2">{w.weekStart}</td>
                <td className="px-3 py-2">{w.weekEnd}</td>
                <td className="px-3 py-2">{w.trades}</td>
                <td className="px-3 py-2 text-win">{w.wins}</td>
                <td className="px-3 py-2 text-loss">{w.losses}</td>
                <td className="px-3 py-2">{w.be}</td>
                <td className="px-3 py-2">{w.trades ? <Badge tone={w.winRate >= 0.5 ? 'win' : 'loss'}>{pct(w.winRate)}</Badge> : '—'}</td>
                <td className={`px-3 py-2 ${w.netR > 0 ? 'text-win' : w.netR < 0 ? 'text-loss' : ''}`}>${w.netR.toFixed(2)}</td>
                <td className="px-3 py-2">
                  <input
                    defaultValue={notes[w.weekStart] ?? ''}
                    onBlur={(e) => saveNote(w.weekStart, e.target.value)}
                    placeholder="What did you learn?"
                    className="w-48 rounded border border-border bg-surface2 px-2 py-1 text-xs outline-none focus:border-gold"
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="rounded-xl2 border border-border bg-surface p-5 shadow-panel">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-sm font-semibold">Monthly Reflection</h2>
          <div className="flex gap-2">
            <select value={month} onChange={(e) => setMonth(Number(e.target.value))} className="rounded-lg border border-border bg-surface2 px-3 py-1.5 text-sm">
              {MONTHS.map((m, i) => <option key={m} value={i}>{m}</option>)}
            </select>
            <select value={year} onChange={(e) => setYear(Number(e.target.value))} className="rounded-lg border border-border bg-surface2 px-3 py-1.5 text-sm">
              {[year - 1, year, year + 1].map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>
        </div>
        <p className="mb-4 text-xs text-muted">{monthWeeks.length} week{monthWeeks.length === 1 ? '' : 's'} in {MONTHS[month]} {year}</p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <ReflectionField label="Best Trade This Month" value={reflection.best_trade ?? ''} onSave={(v) => saveReflection('best_trade', v)} />
          <ReflectionField label="Worst Mistake" value={reflection.worst_mistake ?? ''} onSave={(v) => saveReflection('worst_mistake', v)} />
          <ReflectionField label="Rule I Broke Most" value={reflection.rule_broken ?? ''} onSave={(v) => saveReflection('rule_broken', v)} />
          <ReflectionField label="What I'll Improve" value={reflection.what_ill_improve ?? ''} onSave={(v) => saveReflection('what_ill_improve', v)} />
        </div>
      </div>
    </AppLayout>
  );
}

function ReflectionField({ label, value, onSave }: { label: string; value: string; onSave: (v: string) => void }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs text-muted">{label}</span>
      <textarea
        defaultValue={value}
        onBlur={(e) => onSave(e.target.value)}
        className="h-20 w-full rounded-lg border border-border bg-surface2 px-3 py-2 text-sm outline-none focus:border-gold"
      />
    </label>
  );
}
