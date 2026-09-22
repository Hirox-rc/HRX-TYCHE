import { supabase } from '@/lib/supabase';
import type { DailyChartReview } from '@/types/sessionJournal';

/** One end-of-day TradingView review link per date (separate from each session's own link). */

export async function listDailyChartReviews(userId: string): Promise<DailyChartReview[]> {
  const { data, error } = await supabase
    .from('daily_chart_reviews')
    .select('*')
    .eq('user_id', userId)
    .order('review_date', { ascending: false });
  if (error) throw error;
  return data as DailyChartReview[];
}

export async function upsertDailyChartReview(userId: string, review_date: string, tv_link: string): Promise<DailyChartReview[]> {
  const { error } = await supabase
    .from('daily_chart_reviews')
    .upsert({ user_id: userId, review_date, tv_link }, { onConflict: 'user_id,review_date' });
  if (error) throw error;
  return listDailyChartReviews(userId);
}

export async function deleteDailyChartReview(userId: string, review_date: string): Promise<DailyChartReview[]> {
  const { error } = await supabase.from('daily_chart_reviews').delete().eq('user_id', userId).eq('review_date', review_date);
  if (error) throw error;
  return listDailyChartReviews(userId);
}