import { supabase } from '@/lib/supabase';
import type { SessionNote, SessionJournalSlot, SessionDirection } from '@/types/sessionJournal';

export type SessionNoteDraft = Omit<SessionNote, 'id' | 'user_id' | 'created_at' | 'updated_at'> & { id?: string };

export async function listSessionNotes(userId: string): Promise<SessionNote[]> {
  const { data, error } = await supabase
    .from('session_notes')
    .select('*')
    .eq('user_id', userId)
    .order('note_date', { ascending: false });
  if (error) throw error;
  return data as SessionNote[];
}

/** Looks up a single note by exact date+session — used to fetch the "previous session" reference. */
export async function getSessionNote(userId: string, date: string, session: SessionJournalSlot): Promise<SessionNote | null> {
  const { data, error } = await supabase
    .from('session_notes')
    .select('*')
    .eq('user_id', userId)
    .eq('note_date', date)
    .eq('session', session)
    .maybeSingle();
  if (error) throw error;
  return data as SessionNote | null;
}

export async function upsertSessionNote(userId: string, draft: SessionNoteDraft): Promise<SessionNote[]> {
  if (draft.id) {
    const { error } = await supabase.from('session_notes').update({ ...draft, user_id: userId }).eq('id', draft.id).eq('user_id', userId);
    if (error) throw error;
  } else {
    const { error } = await supabase.from('session_notes').insert({ ...draft, user_id: userId });
    if (error) throw error;
  }
  return listSessionNotes(userId);
}

export async function deleteSessionNote(userId: string, id: string): Promise<SessionNote[]> {
  const { error } = await supabase.from('session_notes').delete().eq('id', id).eq('user_id', userId);
  if (error) throw error;
  return listSessionNotes(userId);
}

export type { SessionDirection };