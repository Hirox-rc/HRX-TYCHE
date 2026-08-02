import type { ReactNode } from 'react';

type BadgeTone = 'win' | 'loss' | 'be' | 'gold' | 'neutral' | 'muted';

const TONE_CLASSES: Record<BadgeTone, string> = {
  win: 'bg-win/15 text-win border-win/30',
  loss: 'bg-loss/15 text-loss border-loss/30',
  be: 'bg-be/15 text-be border-be/30',
  gold: 'bg-gold/15 text-gold border-gold/30',
  neutral: 'bg-surface2 text-text border-border',
  muted: 'bg-surface2 text-muted border-border',
};

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: BadgeTone }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${TONE_CLASSES[tone]}`}
    >
      {children}
    </span>
  );
}

export function resultTone(result: string | null | undefined): BadgeTone {
  if (result === 'W') return 'win';
  if (result === 'L') return 'loss';
  if (result === 'BE') return 'be';
  return 'muted';
}

export function greenTone(state: string | null | undefined): BadgeTone {
  if (state === 'GREEN') return 'win';
  if (state === 'RED') return 'loss';
  if (state === 'WAIT') return 'gold';
  return 'muted';
}
