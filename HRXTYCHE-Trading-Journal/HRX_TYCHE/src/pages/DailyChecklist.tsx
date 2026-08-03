import { useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, X } from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Badge, greenTone } from '@/components/ui/Badge';
import { StatCard } from '@/components/ui/StatCard';
import { useData } from '@/context/DataContext';
import { useAuth } from '@/context/AuthContext';
import { upsertChecklistRow, deleteChecklistRow, type ChecklistDraft } from '@/lib/api/checklist';
import { DEFAULT_SETTINGS_LISTS } from '@/lib/constants';
import { groupSettingsLists } from '@/lib/api/settings';
import type { DailyChecklistRow } from '@/types';
import { useConfirmDialog } from '@/components/ui/ConfirmDialog';

const inputCls = 'w-full rounded-lg border border-border bg-surface2 px-3 py-2 text-sm outline-none focus:border-gold';

export default function DailyChecklist() {
  const { user } = useAuth();
  const confirmDialog = useConfirmDialog();
  const { checklist, settingsLists, sessionDefs, refetch, loading } = useData();
  const [editing, setEditing] = useState<DailyChecklistRow | 'new' | null>(null);

  const validDays = checklist.filter((c) => c.h1_green === 'GREEN' && c.m5_green === 'GREEN' && c.m1_green === 'GREEN').length;
  const waitDays = checklist.length - validDays;

  async function handleSave(draft: ChecklistDraft) {
    if (!user) return;
    await upsertChecklistRow(user.id, draft);
    await refetch();
    setEditing(null);
  }

 async function handleDelete(id: string) {
    if (!user) return;
    const ok = await confirmDialog({ title: 'Delete this checklist row?', danger: true });
    if (!ok) return;
    await deleteChecklistRow(user.id, id);
    await refetch();
  }

  return (
    <AppLayout title="Daily Checklist" subtitle="1D / 1H / 5M / 1M top-down trade gate — 1H, 5M, and 1M must all be GREEN to unlock a trade">
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Checklist Days" value={checklist.length} />
        <StatCard label="Valid Days" value={validDays} tone="win" />
        <StatCard label="Wait Days" value={waitDays} tone="gold" />
        <StatCard label="5M MSS Confirmed" value={checklist.filter((c) => c.m5_mss === 'Yes').length} />
      </div>

      <div className="mb-4 flex justify-end">
        <button onClick={() => setEditing('new')} className="flex items-center gap-2 rounded-lg bg-gold px-4 py-2 text-sm font-medium text-bg hover:opacity-90">
          <Plus size={16} /> Add Checklist Row
        </button>
      </div>

      {loading ? (
        <div className="text-muted">Loading…</div>
      ) : checklist.length === 0 ? (
        <div className="rounded-xl2 border border-dashed border-border bg-surface p-10 text-center text-sm text-muted">
          No checklist rows yet. Trades won't show "VALID TO ENTER" in the Trade Log until a matching date + pair row exists here with 1H, 5M, and 1M all GREEN.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl2 border border-border bg-surface shadow-panel">
          <table className="w-full min-w-[950px] text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs uppercase tracking-wide text-muted">
                {['Date', 'Pair', 'Session', 'Bias', '1H Green', '5M MSS', '5M Green', '1M Green', 'Status', 'Trade Plan', 'Actions'].map((h) => (
                  <th key={h} className="whitespace-nowrap px-3 py-2.5">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {checklist.map((c) => {
                const status = c.h1_green === 'GREEN' && c.m5_green === 'GREEN' && c.m1_green === 'GREEN' ? 'VALID' : 'WAIT';
                return (
                  <tr key={c.id} className="border-b border-border/60 font-tabular hover:bg-surface2/50">
                    <td className="whitespace-nowrap px-3 py-2">{c.check_date}</td>
                    <td className="whitespace-nowrap px-3 py-2">{c.pair}</td>
                    <td className="whitespace-nowrap px-3 py-2">{c.session ?? '—'}</td>
                    <td className="whitespace-nowrap px-3 py-2">{c.d1_bias ?? '—'}</td>
                    <td className="whitespace-nowrap px-3 py-2"><Badge tone={greenTone(c.h1_green)}>{c.h1_green ?? '—'}</Badge></td>
                    <td className="whitespace-nowrap px-3 py-2">{c.m5_mss ?? '—'}</td>
                    <td className="whitespace-nowrap px-3 py-2"><Badge tone={greenTone(c.m5_green)}>{c.m5_green ?? '—'}</Badge></td>
                    <td className="whitespace-nowrap px-3 py-2"><Badge tone={greenTone(c.m1_green)}>{c.m1_green ?? '—'}</Badge></td>
                    <td className="whitespace-nowrap px-3 py-2"><Badge tone={status === 'VALID' ? 'win' : 'gold'}>{status}</Badge></td>
                    <td className="max-w-[200px] truncate px-3 py-2 text-muted">{c.trade_plan ?? '—'}</td>
                    <td className="whitespace-nowrap px-3 py-2">
                      <div className="flex items-center gap-1">
                        <button onClick={() => setEditing(c)} className="rounded p-1.5 text-muted hover:bg-surface2 hover:text-text"><Pencil size={14} /></button>
                        <button onClick={() => handleDelete(c.id)} className="rounded p-1.5 text-muted hover:bg-surface2 hover:text-loss"><Trash2 size={14} /></button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <ChecklistForm
          initial={editing === 'new' ? undefined : editing}
          sessions={sessionDefs.map((s) => s.name)}
          pairs={groupSettingsLists(settingsLists).pairs?.map((l) => l.value) ?? DEFAULT_SETTINGS_LISTS.pairs}
          onCancel={() => setEditing(null)}
          onSave={handleSave}
        />
      )}
    </AppLayout>
  );
}

function ChecklistForm({
  initial, sessions, pairs, onCancel, onSave,
}: {
  initial?: DailyChecklistRow;
  sessions: string[];
  pairs: string[];
  onCancel: () => void;
  onSave: (draft: ChecklistDraft) => Promise<void>;
}) {
  const [form, setForm] = useState({
    check_date: initial?.check_date ?? new Date().toISOString().slice(0, 10),
    pair: initial?.pair ?? pairs[0] ?? '',
    session: initial?.session ?? sessions[0] ?? '',
    trade_bias: initial?.trade_bias ?? 'Long',
    d1_bias: initial?.d1_bias ?? 'Bullish',
    d1_candle_type: initial?.d1_candle_type ?? '',
    d1_liquidity_taken: initial?.d1_liquidity_taken ?? 'Pending',
    d1_notes: initial?.d1_notes ?? '',
    h1_liquidity_state: initial?.h1_liquidity_state ?? '',
    h1_next_move: initial?.h1_next_move ?? '',
    h1_entry_trigger: initial?.h1_entry_trigger ?? '',
    h1_green: initial?.h1_green ?? 'WAIT',
    m5_mss: initial?.m5_mss ?? 'No',
    m5_ob_notes: initial?.m5_ob_notes ?? '',
    m5_green: initial?.m5_green ?? 'WAIT',
    m1_entered_ob: initial?.m1_entered_ob ?? 'No',
    m1_mss_confirmed: initial?.m1_mss_confirmed ?? 'No',
    m1_green: initial?.m1_green ?? 'WAIT',
    trade_plan: initial?.trade_plan ?? '',
    review_notes: initial?.review_notes ?? '',
  });
  const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await onSave({
        id: initial?.id,
      check_date: form.check_date,
      pair: form.pair,
      session: form.session || null,
      trade_bias: form.trade_bias as DailyChecklistRow['trade_bias'],
      d1_bias: form.d1_bias as DailyChecklistRow['d1_bias'],
      d1_candle_type: form.d1_candle_type || null,
      d1_liquidity_taken: form.d1_liquidity_taken as DailyChecklistRow['d1_liquidity_taken'],
      d1_notes: form.d1_notes || null,
      h1_liquidity_state: form.h1_liquidity_state || null,
      h1_next_move: form.h1_next_move || null,
      h1_entry_trigger: form.h1_entry_trigger || null,
      h1_green: form.h1_green as DailyChecklistRow['h1_green'],
      m5_mss: form.m5_mss as DailyChecklistRow['m5_mss'],
      m5_ob_notes: form.m5_ob_notes || null,
      m5_green: form.m5_green as DailyChecklistRow['m5_green'],
      m1_entered_ob: form.m1_entered_ob as DailyChecklistRow['m1_entered_ob'],
      m1_mss_confirmed: form.m1_mss_confirmed as DailyChecklistRow['m1_mss_confirmed'],
      m1_green: form.m1_green as DailyChecklistRow['m1_green'],
      trade_plan: form.trade_plan || null,
      review_notes: form.review_notes || null,
      });
    } catch (err) {
      if (err && typeof err === 'object' && 'code' in err && (err as { code?: string }).code === '23505') {
        setError('A checklist row already exists for this date + pair. Edit that row instead, or pick a different date or pair.');
      } else {
        setError(err instanceof Error ? err.message : 'Something went wrong saving this. Please try again.');
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl2 border border-border bg-surface shadow-panel">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-surface px-6 py-4">
          <h2 className="font-display text-lg font-semibold">{initial ? 'Edit Checklist Row' : 'New Checklist Row'}</h2>
          <button onClick={onCancel} className="rounded-lg p-1.5 text-muted hover:bg-surface2"><X size={18} /></button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-6 px-6 py-5">
          <Section title="Setup">
            <F label="Date"><input type="date" required value={form.check_date} onChange={(e) => set('check_date', e.target.value)} className={inputCls} /></F>
            <F label="Pair">
              <select value={form.pair} onChange={(e) => set('pair', e.target.value)} className={inputCls}>{pairs.map((p) => <option key={p}>{p}</option>)}</select>
            </F>
            <F label="Session">
              <select value={form.session} onChange={(e) => set('session', e.target.value)} className={inputCls}>{sessions.map((s) => <option key={s}>{s}</option>)}</select>
            </F>
            <F label="Trade Bias">
              <select value={form.trade_bias} onChange={(e) => set('trade_bias', e.target.value as typeof form.trade_bias)} className={inputCls}>
                <option>Long</option><option>Short</option><option>Wait</option>
              </select>
            </F>
          </Section>

          <Section title="1D Candle">
            <F label="1D Bias">
              <select value={form.d1_bias} onChange={(e) => set('d1_bias', e.target.value as typeof form.d1_bias)} className={inputCls}>
                <option>Bullish</option><option>Bearish</option><option>Neutral</option>
              </select>
            </F>
            <F label="Candle Type"><input value={form.d1_candle_type} onChange={(e) => set('d1_candle_type', e.target.value)} className={inputCls} /></F>
            <F label="Liquidity Taken?">
              <select value={form.d1_liquidity_taken} onChange={(e) => set('d1_liquidity_taken', e.target.value as typeof form.d1_liquidity_taken)} className={inputCls}>
                <option>Yes</option><option>No</option><option>Pending</option>
              </select>
            </F>
            <div className="col-span-full"><F label="1D Notes"><textarea value={form.d1_notes} onChange={(e) => set('d1_notes', e.target.value)} className={`${inputCls} h-16`} /></F></div>
          </Section>

          <Section title="1H Liquidity — must be GREEN for entry permission">
            <F label="Liquidity State"><input value={form.h1_liquidity_state} onChange={(e) => set('h1_liquidity_state', e.target.value)} className={inputCls} /></F>
            <F label="Next Move"><input value={form.h1_next_move} onChange={(e) => set('h1_next_move', e.target.value)} className={inputCls} /></F>
            <F label="Entry Trigger"><input value={form.h1_entry_trigger} onChange={(e) => set('h1_entry_trigger', e.target.value)} className={inputCls} /></F>
            <F label="1H Green?">
              <select value={form.h1_green} onChange={(e) => set('h1_green', e.target.value as typeof form.h1_green)} className={inputCls}>
                <option>GREEN</option><option>WAIT</option><option>RED</option>
              </select>
            </F>
          </Section>

          <Section title="5M Structure — no entry unless MSS has happened">
            <F label="MSS Happened?">
              <select value={form.m5_mss} onChange={(e) => set('m5_mss', e.target.value as typeof form.m5_mss)} className={inputCls}>
                <option>Yes</option><option>No</option>
              </select>
            </F>
            <div className="col-span-2"><F label="OB Notes (zone / level)"><input value={form.m5_ob_notes} onChange={(e) => set('m5_ob_notes', e.target.value)} placeholder="e.g. Bullish OB 43200–43350" className={inputCls} /></F></div>
            <F label="5M Green?">
              <select value={form.m5_green} onChange={(e) => set('m5_green', e.target.value as typeof form.m5_green)} className={inputCls}>
                <option>GREEN</option><option>WAIT</option><option>RED</option>
              </select>
            </F>
          </Section>

          <Section title="1M Entry — shift down once 5M MSS + OB are marked">
            <F label="Price Entered the OB?">
              <select value={form.m1_entered_ob} onChange={(e) => set('m1_entered_ob', e.target.value as typeof form.m1_entered_ob)} className={inputCls}>
                <option>Yes</option><option>No</option>
              </select>
            </F>
            <F label="1M MSS Confirmed?">
              <select value={form.m1_mss_confirmed} onChange={(e) => set('m1_mss_confirmed', e.target.value as typeof form.m1_mss_confirmed)} className={inputCls}>
                <option>Yes</option><option>No</option>
              </select>
            </F>
            <F label="1M Green?">
              <select value={form.m1_green} onChange={(e) => set('m1_green', e.target.value as typeof form.m1_green)} className={inputCls}>
                <option>GREEN</option><option>WAIT</option><option>RED</option>
              </select>
            </F>
          </Section>

          <Section title="Plan & Review">
            <div className="col-span-full"><F label="Trade Plan"><textarea value={form.trade_plan} onChange={(e) => set('trade_plan', e.target.value)} className={`${inputCls} h-16`} /></F></div>
            <div className="col-span-full"><F label="Review Notes"><textarea value={form.review_notes} onChange={(e) => set('review_notes', e.target.value)} className={`${inputCls} h-16`} /></F></div>
          </Section>

          {error && <p className="text-sm text-loss">{error}</p>}
          <div className="flex justify-end gap-3 border-t border-border pt-4">
            <button type="button" onClick={onCancel} className="rounded-lg border border-border px-4 py-2 text-sm text-muted hover:bg-surface2">Cancel</button>
            <button type="submit" disabled={saving} className="rounded-lg bg-gold px-4 py-2 text-sm font-medium text-bg hover:opacity-90 disabled:opacity-60">
              {saving ? 'Saving…' : 'Save Row'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="mb-2 text-xs font-medium uppercase tracking-wide text-gold">{title}</h3>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{children}</div>
    </div>
  );
}
function F({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block"><span className="mb-1 block text-xs text-muted">{label}</span>{children}</label>;
}




