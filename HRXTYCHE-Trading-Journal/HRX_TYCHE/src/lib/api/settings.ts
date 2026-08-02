import { supabase } from '@/lib/supabase';
import type { SessionDefinition, SettingsList } from '@/types';

export async function listSessionDefinitions(userId: string): Promise<SessionDefinition[]> {
  const { data, error } = await supabase
    .from('session_definitions')
    .select('*')
    .eq('user_id', userId)
    .order('sort_order', { ascending: true });
  if (error) throw error;
  return data as SessionDefinition[];
}

export async function upsertSessionDefinition(userId: string, def: Partial<SessionDefinition> & { id?: string }) {
  if (def.id) {
    const { error } = await supabase.from('session_definitions').update(def).eq('id', def.id).eq('user_id', userId);
    if (error) throw error;
  } else {
    const { error } = await supabase.from('session_definitions').insert({ ...def, user_id: userId });
    if (error) throw error;
  }
  return listSessionDefinitions(userId);
}

export async function listSettingsLists(userId: string): Promise<SettingsList[]> {
  const { data, error } = await supabase
    .from('settings_lists')
    .select('*')
    .eq('user_id', userId)
    .order('list_key', { ascending: true })
    .order('sort_order', { ascending: true });
  if (error) throw error;
  return data as SettingsList[];
}

export async function addSettingsListValue(userId: string, list_key: string, value: string) {
  const { error } = await supabase.from('settings_lists').insert({ user_id: userId, list_key, value, sort_order: 999 });
  if (error) throw error;
  return listSettingsLists(userId);
}

export async function removeSettingsListValue(userId: string, id: string) {
  const { error } = await supabase.from('settings_lists').delete().eq('id', id).eq('user_id', userId);
  if (error) throw error;
  return listSettingsLists(userId);
}

export function groupSettingsLists(lists: SettingsList[]): Record<string, SettingsList[]> {
  return lists.reduce((acc, item) => {
    (acc[item.list_key] ??= []).push(item);
    return acc;
  }, {} as Record<string, SettingsList[]>);
}
