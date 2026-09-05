import { useState } from 'react';
import { X, ArrowRightLeft } from 'lucide-react';
import type { TransferDirection } from '@/lib/api/wallet';

interface TransferModalProps {
  holdingBalance: number;
  tradingBalance: number;
  onCancel: () => void;
  onSave: (direction: TransferDirection, date: string, amount: number, note: string | null) => Promise<void>;
}

const money = (v: number) => `$${v.toFixed(2)}`;

export function TransferModal({ holdingBalance, tradingBalance, onCancel, onSave }: TransferModalProps) {
  const [direction, setDirection] = useState<TransferDirection>('holding_to_trading');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const inputCls = 'w-full rounded-lg border border-border bg-surface2 px-3 py-2 text-sm outline-none focus:border-gold font-tabular';

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = Number(amount);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setError('Enter a positive amount.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await onSave(direction, date, parsed, note || null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-sm rounded-xl2 border border-border bg-surface p-6 shadow-panel">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
            <ArrowRightLeft size={18} className="text-gold" /> Transfer Funds
          </h2>
          <button onClick={onCancel} className="rounded-lg p-1.5 text-muted hover:bg-surface2"><X size={18} /></button>
        </div>

        <div className="mb-4 grid grid-cols-2 gap-2 text-xs">
          <div className="rounded-lg border border-border bg-surface2 p-2">
            <div className="text-muted">Holding</div>
            <div className="font-tabular font-semibold text-text">{money(holdingBalance)}</div>
          </div>
          <div className="rounded-lg border border-border bg-surface2 p-2">
            <div className="text-muted">Trading</div>
            <div className="font-tabular font-semibold text-gold">{money(tradingBalance)}</div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex rounded-lg border border-border p-1">
            <button
              type="button"
              onClick={() => setDirection('holding_to_trading')}
              className={`flex-1 rounded px-2 py-1.5 text-xs font-medium ${direction === 'holding_to_trading' ? 'bg-gold text-bg' : 'text-muted'}`}
            >
              Holding → Trading
            </button>
            <button
              type="button"
              onClick={() => setDirection('trading_to_holding')}
              className={`flex-1 rounded px-2 py-1.5 text-xs font-medium ${direction === 'trading_to_holding' ? 'bg-gold text-bg' : 'text-muted'}`}
            >
              Trading → Holding
            </button>
          </div>

          <label className="block">
            <span className="mb-1 block text-xs text-muted">Date</span>
            <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} />
          </label>

          <label className="block">
            <span className="mb-1 block text-xs text-muted">Amount ($)</span>
            <input value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" className={inputCls} />
          </label>

          <label className="block">
            <span className="mb-1 block text-xs text-muted">Note — optional</span>
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Funding this week's trades" className={inputCls} />
          </label>

          {error && <p className="text-sm text-loss">{error}</p>}

          <div className="flex justify-end gap-3 border-t border-border pt-4">
            <button type="button" onClick={onCancel} className="rounded-lg border border-border px-4 py-2 text-sm text-muted hover:bg-surface2">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="rounded-lg bg-gold px-4 py-2 text-sm font-medium text-bg hover:opacity-90 disabled:opacity-60">
              {saving ? 'Transferring…' : 'Transfer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}