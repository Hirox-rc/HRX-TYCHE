import { supabase } from '@/lib/supabase';
import type { DailyChecklistRow } from '@/types';

export type ChecklistDraft = Omit<DailyChecklistRow, 'id' | 'user_id' | 'created_at' | 'updated_at'> & { id?: string };

export async function listChecklist(userId: string): Promise<DailyChecklistRow[]> {
  const { data, error } = await supabase
    .from('daily_checklist')
    .select('*')
    .eq('user_id', userId)
    .order('check_date', { ascending: false });
  if (error) throw error;
  return data as DailyChecklistRow[];
}

export async function upsertChecklistRow(userId: string, draft: ChecklistDraft) {
  if (draft.id) {
    const { error } = await supabase
      .from('daily_checklist')
      .update({ ...draft, user_id: userId })
      .eq('id', draft.id)
      .eq('user_id', userId);
    if (error) throw error;
  } else {
    const { error } = await supabase.from('daily_checklist').insert({ ...draft, user_id: userId });
    if (error) throw error;
  }
  return listChecklist(userId);
}

export async function deleteChecklistRow(userId: string, id: string) {
  const { error } = await supabase.from('daily_checklist').delete().eq('id', id).eq('user_id', userId);
  if (error) throw error;
  return listChecklist(userId);
}
