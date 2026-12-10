import { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import type { Trade } from '@/types';
import { computeTrade } from '@/lib/calculations';
import { DEFAULT_SETTINGS_LISTS, PRIME_WINDOWS, HOUR_SLOTS } from '@/lib/constants';
import { hourInRange, killzonesForHour, primarySessionForHour } from '@/lib/killzones';
import type { TradeDraft } from '@/lib/api/trades';
import { useData } from '@/context/DataContext';
import { groupSettingsLists } from '@/lib/api/settings';

interface TradeFormProps {
  initial?: Trade;
  onCancel: () => void;
  onSave: (draft: TradeDraft) => Promise<void>;
}

function n(v: string): number | null {
  if (v === '' || v === undefined) return null;
  const parsed = Number(v);
  return Number.isFinite(parsed) ? parsed : null;
}

function hourSlotToHour(slot: string): number {
  return Number(slot.split('-')[0]);
}

export function TradeForm({ initial, onCancel, onSave }: TradeFormProps) {
  const { settingsLists, sessionDefs } = useData();
  const lists = useMemo(() => groupSettingsLists(settingsLists), [settingsLists]);
  const pairs = lists.pairs?.map((l) => l.value) ?? DEFAULT_SETTINGS_LISTS.pairs;
  const setupTypes = lists.setup_type?.map((l) => l.value) ?? DEFAULT_SETTINGS_LISTS.setup_type;
  const sessions = sessionDefs.map((s) => s.name);

  const [form, setForm] = useState({
    trade_date: initial?.trade_date ?? new Date().toISOString().slice(0, 10),
    trade_time: initial?.trade_time ?? '',
    session: initial?.session ?? sessions[0] ?? '',
    direction: initial?.direction ?? 'Long',
    prime_window: initial?.prime_window ?? false,
    pair: initial?.pair ?? pairs[0] ?? '',
    daily_bias: initial?.daily_bias ?? 'Bullish',
    setup_type: initial?.setup_type ?? setupTypes[0] ?? '',
    wallet_override: initial?.wallet_override != null ? String(initial.wallet_override) : '',
    margin_mode: initial?.margin_mode ?? 'margin',
    risk_pct: initial?.risk_pct != null ? String(initial.risk_pct) : '',
    margin: initial?.margin != null ? String(initial.margin) : '',
    entry_price: initial?.entry_price != null ? String(initial.entry_price) : '',
    stop_loss: initial?.stop_loss != null ? String(initial.stop_loss) : '',
    tp1_price: initial?.tp1_price != null ? String(initial.tp1_price) : '',
    tp2_price: initial?.tp2_price != null ? String(initial.tp2_price) : '',
    exit_price: initial?.exit_price != null ? String(initial.exit_price) : '',
    tp1_profit: initial?.tp1_profit != null ? String(initial.tp1_profit) : '',
    tp2_profit: initial?.tp2_profit != null ? String(initial.tp2_profit) : '',
    result: initial?.result ?? '',
    fee: initial?.fee != null ? String(initial.fee) : '0',
    fee_currency: initial?.fee_currency ?? 'USDT',
    notes: initial?.notes ?? '',
    tv_link: initial?.tv_link ?? '',
    tv_link_result: initial?.tv_link_result ?? '',
    tv_link_htf: initial?.tv_link_htf ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const timeOptionsForSession = useMemo(() => {
    const def = sessionDefs.find((d) => d.name === form.session);
    if (!def) return HOUR_SLOTS;
    return HOUR_SLOTS.filter((slot) => hourInRange(hourSlotToHour(slot), def.start_hour, def.end_hour));
  }, [sessionDefs, form.session]);

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function handleSessionChange(newSession: string) {
    const def = sessionDefs.find((d) => d.name === newSession);
    const stillValid = def ? form.trade_time !== '' && hourInRange(hourSlotToHour(form.trade_time), def.start_hour, def.end_hour) : false;
    setForm((f) => ({ ...f, session: newSession, trade_time: stillValid ? f.trade_time : '' }));
  }

  function handleTimeChange(newTime: string) {
    const hour = hourSlotToHour(newTime);
    const kz = killzonesForHour(hour, sessionDefs)[0];
    const sess = primarySessionForHour(hour, sessionDefs);
    const autoSession = kz?.name ?? sess?.name;
    setForm((f) => ({ ...f, trade_time: newTime, session: autoSession ?? f.session }));
  }

  const preview = useMemo(() => {
    const walletForPreview = n(form.wallet_override) ?? 0;
    return computeTrade({
      wallet: walletForPreview,
      risk_pct: n(form.risk_pct),
      margin: n(form.margin),
      margin_mode: form.margin_mode as 'risk_pct' | 'margin',
      entry_price: n(form.entry_price),
      stop_loss: n(form.stop_loss),
      tp1_price: n(form.tp1_price),
      tp2_price: n(form.tp2_price),
      exit_price: n(form.exit_price),
      tp1_profit: n(form.tp1_profit),
      tp2_profit: n(form.tp2_profit),
      fee: n(form.fee),
      fee_currency: form.fee_currency as Trade['fee_currency'],
    });
  }, [form]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    const draft: TradeDraft = {
      id: initial?.id,
      trade_date: form.trade_date,
      trade_time: form.trade_time || null,
      session: form.session || null,
      direction: form.direction as Trade['direction'],
      prime_window: form.prime_window || PRIME_WINDOWS.includes(form.trade_time),
      pair: form.pair || null,
      daily_bias: form.daily_bias as Trade['daily_bias'],
      setup_type: form.setup_type || null,
      wallet_override: n(form.wallet_override),
      margin_mode: form.margin_mode as 'risk_pct' | 'margin',
      risk_pct: n(form.risk_pct),
      margin: n(form.margin),
      entry_price: n(form.entry_price),
      stop_loss: n(form.stop_loss),
      tp1_price: n(form.tp1_price),
      tp2_price: n(form.tp2_price),
      exit_price: n(form.exit_price),
      tp1_profit: n(form.tp1_profit),
      tp2_profit: n(form.tp2_profit),
      result: (form.result || null) as Trade['result'],
      fee: n(form.fee),
      fee_currency: form.fee_currency as Trade['fee_currency'],
      notes: form.notes || null,
            tv_link: form.tv_link.trim() || null,
      tv_link_result: form.tv_link_result.trim() || null,
      tv_link_htf: form.tv_link_htf.trim() || null,
    };
    try {
      await onSave(draft);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong saving this. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl2 border border-border bg-surface shadow-panel">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-surface px-6 py-4">
          <h2 className="font-display text-lg font-semibold">{initial ? 'Edit Trade' : 'Log New Trade'}</h2>
          <button onClick={onCancel} className="rounded-lg p-1.5 text-muted hover:bg-surface2">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6 px-6 py-5">
          <FieldSection title="Trade Setup">
            <Field label="Date">
              <input type="date" required value={form.trade_date} onChange={(e) => set('trade_date', e.target.value)} className={inputCls} />
            </Field>
            <Field label="Session">
              <select value={form.session} onChange={(e) => handleSessionChange(e.target.value)} className={inputCls}>
                {sessions.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </Field>
            <Field label="Time">
              <select value={form.trade_time} onChange={(e) => handleTimeChange(e.target.value)} className={inputCls}>
                <option value="">Select hour…</option>
                {timeOptionsForSession.map((slot) => <option key={slot} value={slot}>{slot}</option>)}
              </select>
            </Field>
            <Field label="Direction">
              <select value={form.direction} onChange={(e) => set('direction', e.target.value as typeof form.direction)} className={inputCls}>
                <option>Long</option><option>Short</option>
              </select>
            </Field>
            <Field label="Pair">
              <select value={form.pair} onChange={(e) => set('pair', e.target.value)} className={inputCls}>
                {pairs.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </Field>
            <Field label="Daily Bias">
              <select value={form.daily_bias} onChange={(e) => set('daily_bias', e.target.value as typeof form.daily_bias)} className={inputCls}>
                <option>Bullish</option><option>Bearish</option><option>Neutral</option>
              </select>
            </Field>
            <Field label="Setup Type">
              <select value={form.setup_type} onChange={(e) => set('setup_type', e.target.value)} className={inputCls}>
                {setupTypes.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </Field>
            <Field label="Prime Window?">
              <label className="flex h-[38px] items-center gap-2 text-sm">
                <input type="checkbox" checked={form.prime_window} onChange={(e) => set('prime_window', e.target.checked)} />
                Yes ({PRIME_WINDOWS.join(', ')})
              </label>
            </Field>
          </FieldSection>

          <FieldSection title="Wallet & Sizing">
            <Field label="Reset Wallet ($) — optional">
              <input value={form.wallet_override} onChange={(e) => set('wallet_override', e.target.value)} placeholder="leave blank to carry forward" className={inputCls} />
            </Field>
            <Field label="Enter by">
              <select value={form.margin_mode} onChange={(e) => set('margin_mode', e.target.value as typeof form.margin_mode)} className={inputCls}>
                <option value="margin">Margin $</option>
                <option value="risk_pct">Risk %</option>
              </select>
            </Field>
            {form.margin_mode === 'margin' ? (
              <Field label="Margin ($)"><input value={form.margin} onChange={(e) => set('margin', e.target.value)} className={inputCls} /></Field>
            ) : (
              <Field label="Risk %"><input value={form.risk_pct} onChange={(e) => set('risk_pct', e.target.value)} placeholder="0.07 = 7%" className={inputCls} /></Field>
            )}
            <Field label={form.margin_mode === 'margin' ? 'Risk % (auto)' : 'Margin $ (auto)'}>
              <div className={`${inputCls} flex items-center text-muted`}>
                {form.margin_mode === 'margin'
                  ? preview.risk_pct !== null ? `${(preview.risk_pct * 100).toFixed(2)}%` : '—'
                  : preview.margin !== null ? `$${preview.margin.toFixed(2)}` : '—'}
              </div>
            </Field>
          </FieldSection>

          <FieldSection title="Trade Prices">
            <Field label="Entry Price"><input value={form.entry_price} onChange={(e) => set('entry_price', e.target.value)} className={inputCls} /></Field>
            <Field label="Stop Loss"><input value={form.stop_loss} onChange={(e) => set('stop_loss', e.target.value)} className={inputCls} /></Field>
            <Field label="TP1 Price"><input value={form.tp1_price} onChange={(e) => set('tp1_price', e.target.value)} className={inputCls} /></Field>
            <Field label="TP2 Price"><input value={form.tp2_price} onChange={(e) => set('tp2_price', e.target.value)} className={inputCls} /></Field>
            <Field label="Exit Price"><input value={form.exit_price} onChange={(e) => set('exit_price', e.target.value)} className={inputCls} /></Field>
          </FieldSection>

          <FieldSection title="Leverage & R:R (auto)">
            <ReadOnly label="L/CAL" value={preview.l_cal !== null ? preview.l_cal.toFixed(4) : '—'} />
            <ReadOnly label="LEV" value={preview.lev !== null ? String(preview.lev) : '—'} />
            <ReadOnly label="R:R" value={preview.rr !== null && preview.rr !== '-' ? preview.rr.toFixed(2) : '—'} />
          </FieldSection>

          <FieldSection title="Results">
            <Field label="TP1 Profit $"><input value={form.tp1_profit} onChange={(e) => set('tp1_profit', e.target.value)} className={inputCls} /></Field>
            <Field label="TP2 Profit $"><input value={form.tp2_profit} onChange={(e) => set('tp2_profit', e.target.value)} className={inputCls} /></Field>
            <Field label="Result">
              <select value={form.result} onChange={(e) => set('result', e.target.value)} className={inputCls}>
                <option value="">—</option><option value="W">W</option><option value="L">L</option><option value="BE">BE</option>
              </select>
            </Field>
            <Field label="Fee $"><input value={form.fee} onChange={(e) => set('fee', e.target.value)} className={inputCls} /></Field>
            <Field label="Fee Paid In">
              <select value={form.fee_currency} onChange={(e) => set('fee_currency', e.target.value as typeof form.fee_currency)} className={inputCls}>
                <option value="USDT">USDT — deducts from wallet</option>
                <option value="BNB">BNB — separate BNB balance</option>
              </select>
            </Field>
            <ReadOnly label="Gross PnL" value={preview.gross_pnl !== null ? `$${preview.gross_pnl.toFixed(2)}` : '—'} />
            <ReadOnly label="Net PnL" value={preview.net_pnl !== null ? `$${preview.net_pnl.toFixed(2)}` : '—'} />
            <ReadOnly label="PnL %" value={preview.pnl_pct !== null ? `${preview.pnl_pct.toFixed(2)}%` : '—'} />
          </FieldSection>
          {form.fee_currency === 'BNB' && (
            <p className="-mt-3 text-xs text-muted">
              Fee paid in BNB — this ${form.fee || '0'} won't be subtracted from your USDT wallet. It'll show up in Fee Management instead, against your BNB balance.
            </p>
          )}

          <FieldSection title="Journal">
            <div className="col-span-full">
              <Field label="Notes"><textarea value={form.notes} onChange={(e) => set('notes', e.target.value)} className={`${inputCls} h-20`} /></Field>
            </div>
           <Field label="Before Trade Chart"><input value={form.tv_link} onChange={(e) => set('tv_link', e.target.value)} placeholder="Chart before entry" className={inputCls} /></Field>
<Field label="Result Chart"><input value={form.tv_link_result} onChange={(e) => set('tv_link_result', e.target.value)} placeholder="Chart after the trade closed" className={inputCls} /></Field>
<Field label="1H (HTF) Chart"><input value={form.tv_link_htf} onChange={(e) => set('tv_link_htf', e.target.value)} placeholder="1H higher-timeframe chart" className={inputCls} /></Field>
          </FieldSection>

          {error && <p className="text-sm text-loss">{error}</p>}

          <div className="flex justify-end gap-3 border-t border-border pt-4">
            <button type="button" onClick={onCancel} className="rounded-lg border border-border px-4 py-2 text-sm text-muted hover:bg-surface2">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="rounded-lg bg-gold px-4 py-2 text-sm font-medium text-bg hover:opacity-90 disabled:opacity-60">
              {saving ? 'Saving…' : 'Save Trade'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

const inputCls = 'w-full rounded-lg border border-border bg-surface2 px-3 py-2 text-sm outline-none focus:border-gold font-tabular';

function FieldSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="mb-2 text-xs font-medium uppercase tracking-wide text-gold">{title}</h3>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{children}</div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs text-muted">{label}</span>
      {children}
    </label>
  );
}

function ReadOnly({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <span className="mb-1 block text-xs text-muted">{label}</span>
      <div className={`${inputCls} flex items-center text-gold`}>{value}</div>
    </div>
  );
}