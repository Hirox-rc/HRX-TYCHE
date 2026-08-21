import { useMemo, useState } from 'react';
import { Plus, Coins, TrendingDown } from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { StatCard } from '@/components/ui/StatCard';
import { Badge } from '@/components/ui/Badge';
import { AddFundsModal } from '@/components/wallet/AddFundsModal';
import { useData } from '@/context/DataContext';
import { useAuth } from '@/context/AuthContext';
import { addWalletTransaction, computeBnbBalance } from '@/lib/api/wallet';

const money = (v: number) => `$${v.toFixed(2)}`;


export default function FeeManagement() {
  const { user } = useAuth();
  const { trades, bnbDeposits, refetch, loading } = useData();
  const [addingFunds, setAddingFunds] = useState(false);

  const bnbFeeTrades = useMemo(() => trades.filter((t) => t.fee_currency === 'BNB'), [trades]);
  const usdtFeeTrades = useMemo(() => trades.filter((t) => t.fee_currency !== 'BNB'), [trades]);

  const totalBnbFeesPaid = useMemo(() => bnbFeeTrades.reduce((s, t) => s + (t.fee ?? 0), 0), [bnbFeeTrades]);
  const totalUsdtFeesPaid = useMemo(() => usdtFeeTrades.reduce((s, t) => s + (t.fee ?? 0), 0), [usdtFeeTrades]);
  const bnbBalance = useMemo(() => computeBnbBalance(bnbDeposits, totalBnbFeesPaid), [bnbDeposits, totalBnbFeesPaid]);

  async function handleAddFunds(date: string, amount: number, note: string | null) {
    if (!user) return;
    await addWalletTransaction(user.id, 'bnb', date, amount, note);
    await refetch();
    setAddingFunds(false);
  }

  return (
    <AppLayout title="Fee Management" subtitle="Track fees by currency — BNB fees never touch your USDT trading wallet">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="BNB Wallet Balance" value={money(bnbBalance)} tone={bnbBalance >= 0 ? 'gold' : 'loss'} icon={<Coins size={16} />} />
        <StatCard label="Fees Paid — BNB" value={money(totalBnbFeesPaid)} sublabel={`${bnbFeeTrades.length} trades`} icon={<TrendingDown size={16} />} />
        <StatCard label="Fees Paid — USDT" value={money(totalUsdtFeesPaid)} sublabel={`${usdtFeeTrades.length} trades`} />
        <StatCard label="Total Fees (all)" value={money(totalBnbFeesPaid + totalUsdtFeesPaid)} />
      </div>

      <div className="mt-6 flex justify-end">
        <button
          onClick={() => setAddingFunds(true)}
          className="flex items-center gap-2 rounded-lg bg-gold px-4 py-2 text-sm font-medium text-bg hover:opacity-90"
        >
          <Plus size={16} /> Add BNB Funds
        </button>
      </div>

      {bnbBalance < 0 && (
        <div className="mt-4 rounded-xl2 border border-loss/30 bg-loss/5 p-4 text-sm text-loss">
          Your BNB wallet balance is negative — you've logged more BNB-paid fees than you've recorded as deposited.
          Add your actual BNB top-up history above so this reflects reality.
        </div>
      )}

      <div className="mt-6 overflow-x-auto rounded-xl2 border border-border bg-surface shadow-panel">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-border text-xs uppercase tracking-wide text-muted">
              <th className="px-3 py-2.5">Date</th>
              <th className="px-3 py-2.5">Type</th>
              <th className="px-3 py-2.5">Amount</th>
              <th className="px-3 py-2.5">Note</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td className="px-3 py-4 text-muted" colSpan={4}>Loading…</td></tr>
            ) : bnbDeposits.length === 0 ? (
              <tr><td className="px-3 py-4 text-muted" colSpan={4}>No BNB top-ups recorded yet.</td></tr>
            ) : (
              bnbDeposits.map((d) => (
                <tr key={d.id} className="border-b border-border/60 font-tabular">
                  <td className="px-3 py-2">{d.transaction_date}</td>
                  <td className="px-3 py-2"><Badge tone={d.amount >= 0 ? 'win' : 'loss'}>{d.amount >= 0 ? 'Deposit' : 'Withdraw'}</Badge></td>
                  <td className={`px-3 py-2 ${d.amount >= 0 ? 'text-win' : 'text-loss'}`}>{money(d.amount)}</td>
                  <td className="px-3 py-2 text-muted">{d.note ?? '—'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {addingFunds && (
        <AddFundsModal walletType="bnb" walletLabel="BNB Fee Wallet" onCancel={() => setAddingFunds(false)} onSave={handleAddFunds} />
      )}
    </AppLayout>
  );
}