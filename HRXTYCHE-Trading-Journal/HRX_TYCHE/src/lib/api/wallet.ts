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

/** Simple additive balance — for wallets that don't feed the trade-sizing cascade (Holding, BNB). */
export function sumWalletTransactions(transactions: WalletTransaction[]): number {
  return transactions.reduce((sum, t) => sum + t.amount, 0);
}

/** Simple running total — BNB wallet doesn't need chronological cascading like the USDT
 * trading wallet does, since nothing downstream reads "starting BNB balance per trade." */
export function computeBnbBalance(deposits: WalletTransaction[], bnbFeesPaid: number): number {
  const totalDeposits = deposits.reduce((sum, d) => sum + d.amount, 0);
  return totalDeposits - bnbFeesPaid;
}

export type TransferDirection = 'holding_to_trading' | 'trading_to_holding';

/**
 * Moves money between the Holding wallet (money you own, not yet allocated) and the Trading
 * wallet (the 'usdt' ledger that feeds every trade's margin sizing). Writes two paired
 * transactions — a negative on the source, a positive on the destination — so both wallets'
 * balances stay internally consistent. Does NOT itself recompute the trade cascade; the caller
 * should call recomputeAfterWalletChange() from trades.ts afterward when the trading side moved
 * (kept separate here to avoid a circular import between wallet.ts and trades.ts).
 */
export async function transferFunds(
  userId: string,
  direction: TransferDirection,
  transaction_date: string,
  amount: number,
  note: string | null
): Promise<void> {
  const fromWallet: WalletType = direction === 'holding_to_trading' ? 'holding' : 'usdt';
  const toWallet: WalletType = direction === 'holding_to_trading' ? 'usdt' : 'holding';
  const transferNote = note ? `Transfer: ${note}` : `Transfer ${direction === 'holding_to_trading' ? 'to Trading' : 'to Holding'}`;
  await addWalletTransaction(userId, fromWallet, transaction_date, -amount, transferNote);
  await addWalletTransaction(userId, toWallet, transaction_date, amount, transferNote);
}