import { useEffect, useMemo, useState } from 'react';
import { ArrowUp, ArrowDown, Minus, Plus, Pencil, Trash2, X, History, ExternalLink } from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Badge } from '@/components/ui/Badge';
import { useConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useAuth } from '@/context/AuthContext';
import {
  SESSION_JOURNAL_SLOTS,
  previousSessionSlot,
  type SessionNote,
  type SessionJournalSlot,
  type SessionDirection,
  type DailyChartReview,
} from '@/types/sessionJournal';
import {
  listSessionNotes,
  getSessionNote,
  upsertSessionNote,
  deleteSessionNote,
  type SessionNoteDraft,
} from '@/lib/api/sessionJournal';
import {
  listDailyChartReviews,
  upsertDailyChartReview,
  deleteDailyChartReview,
} from '@/lib/api/dailyChartReview';

const DIRECTION_ICON: Record<SessionDirection, JSX.Element> = {
  Up: <ArrowUp size={14} className="text-win" />,
  Down: <ArrowDown size={14} className="text-loss" />,
  Consolidation: <Minus size={14} className="text-muted" />,
};

function directionTone(d: SessionDirection): 'win' | 'loss' | 'muted' {
  if (d === 'Up') return 'win';
  if (d === 'Down') return 'loss';
  return 'muted';
}

export default function SessionJournal() {
  const { user } = useAuth();
  const confirmDialog = useConfirmDialog();
  const [notes, setNotes] = useState<SessionNote[]>([]);
  const [dailyReviews, setDailyReviews] = useState<DailyChartReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<SessionNote | 'new' | null>(null);
  const [editingDailyReview, setEditingDailyReview] = useState<string | null>(null);

  async function refetch() {
    if (!user) return;
    setLoading(true);
    const [rows, reviewRows] = await Promise.all([listSessionNotes(user.id), listDailyChartReviews(user.id)]);
    setNotes(rows);
    setDailyReviews(reviewRows);
    setLoading(false);
  }

  useEffect(() => {
    void refetch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const grouped = useMemo(() => {
    const byDate = new Map<string, SessionNote[]>();
    for (const n of notes) {
      const list = byDate.get(n.note_date) ?? [];
      list.push(n);
      byDate.set(n.note_date, list);
    }
    for (const list of byDate.values()) {
      list.sort((a, b) => SESSION_JOURNAL_SLOTS.indexOf(a.session) - SESSION_JOURNAL_SLOTS.indexOf(b.session));
    }
    return Array.from(byDate.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [notes]);

  const dailyReviewByDate = useMemo(() => {
    const map = new Map<string, DailyChartReview>();
    for (const r of dailyReviews) map.set(r.review_date, r);
    return map;
  }, [dailyReviews]);

  async function handleSaveDailyReview(date: string, tvLink: string) {
    if (!user) return;
    const rows = await upsertDailyChartReview(user.id, date, tvLink);
    setDailyReviews(rows);
    setEditingDailyReview(null);
  }

  async function handleDeleteDailyReview(date: string) {
    if (!user) return;
    const ok = await confirmDialog({ title: "Remove this day's chart review link?", danger: true });
    if (!ok) return;
    const rows = await deleteDailyChartReview(user.id, date);
    setDailyReviews(rows);
  }

  async function handleSave(draft: SessionNoteDraft) {
    if (!user) return;
    const rows = await upsertSessionNote(user.id, draft);
    setNotes(rows);
    setEditing(null);
  }

  async function handleDelete(id: string) {
    if (!user) return;
    const ok = await confirmDialog({ title: 'Delete this session note?', danger: true });
    if (!ok) return;
    const rows = await deleteSessionNote(user.id, id);
    setNotes(rows);
  }

  return (
    <AppLayout title="Session Journal" subtitle="Session-by-session narrative — what happened, and how it sets up the next session">
      <div className="mb-4 flex justify-end">
        <button
          onClick={() => setEditing('new')}
          className="flex items-center gap-2 rounded-lg bg-gold px-4 py-2 text-sm font-medium text-bg hover:opacity-90"
        >
          <Plus size={16} /> Add Session Note
        </button>
      </div>

      {loading ? (
        <div className="text-muted">Loading…</div>
      ) : grouped.length === 0 ? (
        <div className="rounded-xl2 border border-dashed border-border bg-surface p-10 text-center text-sm text-muted">
          No session notes yet. Log your first one — the app will automatically show you the previous session's note
          as context every time you write a new entry.
        </div>
      ) : (
        <div className="space-y-6">
          {grouped.map(([date, dayNotes]) => (
            <div key={date} className="rounded-xl2 border border-border bg-surface shadow-panel">
              <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
                <div className="font-display text-sm font-semibold text-text">{date}</div>
                                {dailyReviewByDate.has(date) ? (
                  <div className="flex items-center gap-1">
                    <a href={dailyReviewByDate.get(date)!.tv_link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-md bg-gold/10 px-2 py-1 text-xs font-medium text-gold hover:underline">
                      <ExternalLink size={12} /> Day Chart Review
                    </a>
                    <button onClick={() => setEditingDailyReview(date)} className="rounded p-1.5 text-muted hover:bg-surface2 hover:text-text">
                      <Pencil size={13} />
                    </button>
                    <button onClick={() => handleDeleteDailyReview(date)} className="rounded p-1.5 text-muted hover:bg-surface2 hover:text-loss">
                      <Trash2 size={13} />
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setEditingDailyReview(date)}
                    className="flex items-center gap-1 rounded-md border border-dashed border-border px-2 py-1 text-xs text-muted hover:border-gold hover:text-gold"
                  >
                    <Plus size={12} /> Add day chart review
                  </button>
                )}
              </div>
              <div className="divide-y divide-border/60">
                {dayNotes.map((n) => (
                  <div key={n.id} className="flex items-start justify-between gap-4 px-4 py-3">
                    <div className="flex items-start gap-3">
                      <div className="mt-0.5 w-20 shrink-0 text-xs font-medium uppercase tracking-wide text-gold">{n.session}</div>
                      <div>
                        <Badge tone={directionTone(n.direction)}>
                          <span className="flex items-center gap-1">{DIRECTION_ICON[n.direction]} {n.direction}</span>
                        </Badge>
                        <p className="mt-1.5 max-w-2xl text-sm text-text">{n.note}</p>
                        {n.tv_link && (
                          <a
                            href={n.tv_link}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-1.5 inline-flex items-center gap-1 text-xs text-gold hover:underline"
                          >
                            <ExternalLink size={12} /> Chart review
                          </a>
                        )}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button onClick={() => setEditing(n)} className="rounded p-1.5 text-muted hover:bg-surface2 hover:text-text"><Pencil size={14} /></button>
                      <button onClick={() => handleDelete(n.id)} className="rounded p-1.5 text-muted hover:bg-surface2 hover:text-loss"><Trash2 size={14} /></button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {editing && (
        <SessionNoteForm
          initial={editing === 'new' ? undefined : editing}
          onCancel={() => setEditing(null)}
          onSave={handleSave}
        />
      )}

      {editingDailyReview && (
        <DailyChartReviewForm
          date={editingDailyReview}
          initial={dailyReviewByDate.get(editingDailyReview)}
          onCancel={() => setEditingDailyReview(null)}
          onSave={handleSaveDailyReview}
        />
      )}
    </AppLayout>
  );
}

function DailyChartReviewForm({
  date,
  initial,
  onCancel,
  onSave,
}: {
  date: string;
  initial?: DailyChartReview;
  onCancel: () => void;
  onSave: (date: string, tvLink: string) => Promise<void>;
}) {
  const [tvLink, setTvLink] = useState(initial?.tv_link ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!tvLink.trim()) {
      setError('Add a link, or use the trash icon on the day header to remove an existing one.');
      return;
    }
    setSaving(true);
    try {
      await onSave(date, tvLink.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong saving this. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  const inputCls = 'w-full rounded-lg border border-border bg-surface2 px-3 py-2 text-sm outline-none focus:border-gold';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-xl2 border border-border bg-surface shadow-panel">
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <h2 className="font-display text-lg font-semibold">Day Chart Review — {date}</h2>
          <button onClick={onCancel} className="rounded-lg p-1.5 text-muted hover:bg-surface2"><X size={18} /></button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 px-6 py-5">
          <p className="text-xs text-muted">
            One full-day chart, reviewed after the close: what you missed reacting to, how you want to react next
            time, and the points to improve. This sits alongside the five session links above, not in place of them.
          </p>

          <label className="block">
            <span className="mb-1 block text-xs text-muted">TradingView Link</span>
            <input
              autoFocus
              value={tvLink}
              onChange={(e) => setTvLink(e.target.value)}
              placeholder="https://www.tradingview.com/x/..."
              className={inputCls}
            />
          </label>

          {error && <p className="text-sm text-loss">{error}</p>}

          <div className="flex justify-end gap-3 border-t border-border pt-4">
            <button type="button" onClick={onCancel} className="rounded-lg border border-border px-4 py-2 text-sm text-muted hover:bg-surface2">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="rounded-lg bg-gold px-4 py-2 text-sm font-medium text-bg hover:opacity-90 disabled:opacity-60">
              {saving ? 'Saving…' : 'Save'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function SessionNoteForm({
  initial,
  onCancel,
  onSave,
}: {
  initial?: SessionNote;
  onCancel: () => void;
  onSave: (draft: SessionNoteDraft) => Promise<void>;
}) {
  const { user } = useAuth();
  const [date, setDate] = useState(initial?.note_date ?? new Date().toISOString().slice(0, 10));
  const [session, setSession] = useState<SessionJournalSlot>(initial?.session ?? 'Asia');
  const [direction, setDirection] = useState<SessionDirection>(initial?.direction ?? 'Consolidation');
  const [note, setNote] = useState(initial?.note ?? '');
  const [tvLink, setTvLink] = useState(initial?.tv_link ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previous, setPrevious] = useState<SessionNote | null | 'loading'>('loading');

  useEffect(() => {
    if (!user) return;
    setPrevious('loading');
    const prev = previousSessionSlot(date, session);
    getSessionNote(user.id, prev.date, prev.session)
      .then(setPrevious)
      .catch(() => setPrevious(null));
  }, [user, date, session]);

  const inputCls = 'w-full rounded-lg border border-border bg-surface2 px-3 py-2 text-sm outline-none focus:border-gold';

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await onSave({ id: initial?.id, note_date: date, session, direction, note, tv_link: tvLink || null });
    } catch (err) {
      if (err && typeof err === 'object' && 'code' in err && (err as { code?: string }).code === '23505') {
        setError('A note already exists for this date + session. Edit that one instead, or pick a different session.');
      } else {
        setError(err instanceof Error ? err.message : 'Something went wrong saving this. Please try again.');
      }
    } finally {
      setSaving(false);
    }
  }

  const prev = previousSessionSlot(date, session);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl2 border border-border bg-surface shadow-panel">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-surface px-6 py-4">
          <h2 className="font-display text-lg font-semibold">{initial ? 'Edit Session Note' : 'New Session Note'}</h2>
          <button onClick={onCancel} className="rounded-lg p-1.5 text-muted hover:bg-surface2"><X size={18} /></button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 px-6 py-5">
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1 block text-xs text-muted">Date</span>
              <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs text-muted">Session</span>
              <select value={session} onChange={(e) => setSession(e.target.value as SessionJournalSlot)} className={inputCls}>
                {SESSION_JOURNAL_SLOTS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>
          </div>

          {/* Previous session reference — the whole point of this tool */}
          <div className="rounded-lg border border-gold/30 bg-gold/5 p-3">
            <div className="mb-1.5 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-gold">
              <History size={13} /> Previous session — {prev.session}, {prev.date}
            </div>
            {previous === 'loading' && <p className="text-xs text-muted">Loading…</p>}
            {previous === null && <p className="text-xs text-muted">No note logged for that session.</p>}
            {previous && previous !== 'loading' && (
              <div>
                <Badge tone={directionTone(previous.direction)}>
                  <span className="flex items-center gap-1">{DIRECTION_ICON[previous.direction]} {previous.direction}</span>
                </Badge>
                <p className="mt-1.5 text-sm text-text">{previous.note}</p>
              </div>
            )}
          </div>

          <label className="block">
            <span className="mb-1 block text-xs text-muted">Direction</span>
            <div className="flex gap-2">
              {(['Up', 'Down', 'Consolidation'] as SessionDirection[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDirection(d)}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-sm ${
                    direction === d ? 'border-gold bg-gold/15 text-gold' : 'border-border text-muted hover:bg-surface2'
                  }`}
                >
                  {DIRECTION_ICON[d]} {d}
                </button>
              ))}
            </div>
          </label>

          <label className="block">
            <span className="mb-1 block text-xs text-muted">What happened this session</span>
            <textarea
              required
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Pull back move downward. Reason is took all internal liquidity from pre-day NY PM..."
              className={`${inputCls} h-28`}
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-xs text-muted">TradingView Link — optional, chart for this session only</span>
            <input
              value={tvLink}
              onChange={(e) => setTvLink(e.target.value)}
              placeholder="https://www.tradingview.com/x/..."
              className={inputCls}
            />
          </label>

          {error && <p className="text-sm text-loss">{error}</p>}

          <div className="flex justify-end gap-3 border-t border-border pt-4">
            <button type="button" onClick={onCancel} className="rounded-lg border border-border px-4 py-2 text-sm text-muted hover:bg-surface2">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="rounded-lg bg-gold px-4 py-2 text-sm font-medium text-bg hover:opacity-90 disabled:opacity-60">
              {saving ? 'Saving…' : 'Save Note'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}