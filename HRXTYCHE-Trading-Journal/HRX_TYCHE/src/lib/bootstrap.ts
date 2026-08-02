import { supabase } from './supabase';
import { DEFAULT_SESSIONS, DEFAULT_SETTINGS_LISTS } from './constants';

/** Seeds default session/killzone hour ranges and Pro Settings dropdown lists for a new account. Idempotent. */
export async function ensureUserBootstrapped(userId: string) {
  const { count } = await supabase
    .from('session_definitions')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId);

  if (!count) {
    await supabase.from('session_definitions').insert(
      DEFAULT_SESSIONS.map((s) => ({ ...s, user_id: userId }))
    );
  }

  const { count: settingsCount } = await supabase
    .from('settings_lists')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId);

  if (!settingsCount) {
    const rows = Object.entries(DEFAULT_SETTINGS_LISTS).flatMap(([list_key, values]) =>
      values.map((value, i) => ({ user_id: userId, list_key, value, sort_order: i }))
    );
    await supabase.from('settings_lists').insert(rows);
  }
}
