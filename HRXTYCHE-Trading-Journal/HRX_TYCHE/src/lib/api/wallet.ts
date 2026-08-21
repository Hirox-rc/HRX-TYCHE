import { supabase } from '@/lib/supabase';
import type { WalletTransaction, WalletType } from '@/types';

export async function listWalletTransactions(userId: string, walletType: WalletType): Promise<WalletTransaction[]> {
  const { data, error } = await supabase
    .from('wallet_transactions')
    .select('*')
    .eq('user_id', userId)
    .eq('wallet_type', walletType)
    .order('transaction_date', { ascending: true })
    .order('created_at', { ascending: true });
  if (error) throw error;
  return data as WalletTransaction[];
}

export async function addWalletTransaction(
  userId: string,
  walletType: WalletType,
  transaction_date: string,
  amount: number,
  note: string | null
): Promise<void> {
  const { error } = await supabase.from('wallet_transactions').insert({ user_id: userId, wallet_type: walletType, transaction_date, amount, note });
  if (error) throw error;
}

export async function deleteWalletTransaction(userId: string, id: string): Promise<void> {
  const { error } = await supabase.from('wallet_transactions').delete().eq('id', id).eq('user_id', userId);
  if (error) throw error;
}

/** Simple running total — BNB wallet doesn't need chronological cascading like the USDT
 * trading wallet does, since nothing downstream reads "starting BNB balance per trade." */
export function computeBnbBalance(deposits: WalletTransaction[], bnbFeesPaid: number): number {
  const totalDeposits = deposits.reduce((sum, d) => sum + d.amount, 0);
  return totalDeposits - bnbFeesPaid;
}