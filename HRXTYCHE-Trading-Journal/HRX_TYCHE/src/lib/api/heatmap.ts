import { supabase } from '@/lib/supabase';
import type { HeatmapSignal, SignalValue } from '@/types';

export async function listHeatmapSignals(userId: string): Promise<HeatmapSignal[]> {
  const { data, error } = await supabase
    .from('heatmap_signals')
    .select('*')
    .eq('user_id', userId)
    .order('signal_date', { ascending: true });
  if (error) throw error;
  return data as HeatmapSignal[];
}

/** Upserts a single cell (date, hour) in the heatmap grid. Passing null clears the cell. */
export async function setHeatmapCell(userId: string, signal_date: string, hour_slot: number, value: SignalValue) {
  if (value === null) {
    const { error } = await supabase
      .from('heatmap_signals')
      .delete()
      .eq('user_id', userId)
      .eq('signal_date', signal_date)
      .eq('hour_slot', hour_slot);
    if (error) throw error;
    return;
  }
  const { error } = await supabase
    .from('heatmap_signals')
    .upsert({ user_id: userId, signal_date, hour_slot, value }, { onConflict: 'user_id,signal_date,hour_slot' });
  if (error) throw error;
}
