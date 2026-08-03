import { supabase } from '@/lib/supabase';
import type { DailyChecklistRow } from '@/types';

export type ChecklistDraft = Omit<DailyChecklistRow, 'id' | 'user_id' | 'created_at' | 'updated_at'> & { id?: string };
import { MAX_CHECKLIST_ENTRIES_PER_PAIR_DAY } from '@/lib/constants';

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
    const { count, error: countError } = await supabase
      .from('daily_checklist')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('check_date', draft.check_date)
      .eq('pair', draft.pair);
    if (countError) throw countError;
    if ((count ?? 0) >= MAX_CHECKLIST_ENTRIES_PER_PAIR_DAY) {
      throw new Error(
        `You already have ${MAX_CHECKLIST_ENTRIES_PER_PAIR_DAY} checklist entries for ${draft.pair} on ${draft.check_date} — that's the max. Edit or delete one of the existing entries instead.`
      );
    }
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
