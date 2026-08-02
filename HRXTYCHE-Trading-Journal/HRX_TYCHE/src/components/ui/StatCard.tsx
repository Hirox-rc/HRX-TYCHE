import type { ReactNode } from 'react';

interface StatCardProps {
  label: string;
  value: ReactNode;
  sublabel?: string;
  tone?: 'default' | 'win' | 'loss' | 'gold';
  icon?: ReactNode;
}

const TONE_CLASS: Record<string, string> = {
  default: 'text-text',
  win: 'text-win',
  loss: 'text-loss',
  gold: 'text-gold',
};

export function StatCard({ label, value, sublabel, tone = 'default', icon }: StatCardProps) {
  return (
    <div className="rounded-xl2 border border-border bg-surface p-4 shadow-panel">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium uppercase tracking-wide text-muted">{label}</span>
        {icon && <span className="text-muted">{icon}</span>}
      </div>
      <div className={`mt-2 font-display font-tabular text-2xl font-semibold ${TONE_CLASS[tone]}`}>{value}</div>
      {sublabel && <div className="mt-1 text-xs text-muted">{sublabel}</div>}
    </div>
  );
}
