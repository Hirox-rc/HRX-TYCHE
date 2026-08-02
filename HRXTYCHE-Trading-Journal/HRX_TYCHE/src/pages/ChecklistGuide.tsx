import { CheckCircle2 } from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { CHECKLIST_GUIDE } from '@/lib/constants';

export default function ChecklistGuide() {
  return (
    <AppLayout title="Checklist Guide" subtitle="Daily strategy workflow — how the 1D / 1H / 5M / 1M gate works">
      <div className="space-y-4">
        {CHECKLIST_GUIDE.map((stage, i) => (
          <div key={stage.stage} className="flex gap-4 rounded-xl2 border border-border bg-surface p-5 shadow-panel">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gold/15 font-display text-sm font-semibold text-gold">
              {i + 1}
            </div>
            <div>
              <h2 className="font-display text-sm font-semibold">{stage.stage}</h2>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-gold">
                <CheckCircle2 size={14} /> {stage.rule}
              </p>
              <p className="mt-2 text-sm text-muted">{stage.notes}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-6 rounded-xl2 border border-gold/30 bg-gold/5 p-5">
        <h2 className="mb-2 font-display text-sm font-semibold text-gold">The Gate, in one sentence</h2>
        <p className="text-sm text-muted">
          A Trade Log row only shows <strong className="text-text">VALID TO ENTER</strong> when a Daily Checklist row exists for the
          same date and pair, and the 1H, 5M, and 1M columns are all marked <strong className="text-win">GREEN</strong>. Anything else — no
        </p>
      </div>
    </AppLayout>
  );
}
