export const SESSION_JOURNAL_SLOTS = ['Asia', 'LDN AM', 'LDN PM', 'NY AM', 'NY PM'] as const;
export type SessionJournalSlot = (typeof SESSION_JOURNAL_SLOTS)[number];
export type SessionDirection = 'Up' | 'Down' | 'Consolidation';

export interface SessionNote {
  id: string;
  user_id: string;
  note_date: string;
  session: SessionJournalSlot;
  direction: SessionDirection;
  note: string;
    tv_link: string | null;
  created_at: string;
  updated_at: string;
}

/** Resolves the immediately preceding session slot, wrapping back across midnight/month
 * boundaries when the given session is the first slot of the day (Asia). */
export function previousSessionSlot(date: string, session: SessionJournalSlot): { date: string; session: SessionJournalSlot } {
  const idx = SESSION_JOURNAL_SLOTS.indexOf(session);
  if (idx > 0) return { date, session: SESSION_JOURNAL_SLOTS[idx - 1] };
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  const prevDate = d.toISOString().slice(0, 10);
  return { date: prevDate, session: SESSION_JOURNAL_SLOTS[SESSION_JOURNAL_SLOTS.length - 1] };
}