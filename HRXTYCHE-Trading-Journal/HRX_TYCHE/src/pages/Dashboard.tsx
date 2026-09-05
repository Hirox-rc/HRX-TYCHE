import { useMemo, useState } from "react";
import {
  TrendingUp,
  TrendingDown,
  Wallet,
  Target,
  ShieldCheck,
  ShieldOff,
} from "lucide-react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import { AppLayout } from "@/components/layout/AppLayout";
import { StatCard } from "@/components/ui/StatCard";
import { SessionRing } from "@/components/ui/SessionRing";
import { Badge } from "@/components/ui/Badge";
import { useData } from "@/context/DataContext";
import {
  computeOverallStats,
  computeMonthlyBreakdown,
  computeSessionQuality,
  computeSetupTypeWinRates,
  computeBiasAlignment,
  computePrimeWindowStats,
  computeRRQualityFilter,
  computeHourTotals,
} from "@/lib/aggregations";
import { ICT_RULES_CHECKLIST } from "@/lib/constants";
import { Plus } from "lucide-react";
import { AddFundsModal } from "@/components/wallet/AddFundsModal";
import { addWalletTransaction } from "@/lib/api/wallet";
import { recomputeAfterWalletChange } from "@/lib/api/trades";
import { useAuth } from "@/context/AuthContext";
import { computeCurrentWallet } from "@/lib/aggregations";
import { ArrowRightLeft } from "lucide-react";
import { TransferModal } from "@/components/wallet/TransferModal";
import {
  sumWalletTransactions,
  transferFunds,
  type TransferDirection,
} from "@/lib/api/wallet";

const pct = (v: number) => `${(v * 100).toFixed(1)}%`;
const money = (v: number | null) => (v === null ? "—" : `$${v.toFixed(2)}`);
const r = (v: number) => v.toFixed(2);

export default function Dashboard() {
  const {
    trades,
    heatmapSignals,
    sessionDefs,
    loading,
    usdtDeposits,
    holdingTransactions,
    refetch,
  } = useData();
  const [year] = useState(new Date().getFullYear());
  const { user } = useAuth();
  const [addingFunds, setAddingFunds] = useState(false);
  const [transferring, setTransferring] = useState(false);
  const overall = useMemo(() => computeOverallStats(trades), [trades]);
  const monthly = useMemo(
    () => computeMonthlyBreakdown(trades, year),
    [trades, year],
  );
  const sessionNames = useMemo(
    () => sessionDefs.map((d) => d.name),
    [sessionDefs],
  );
  const sessionQuality = useMemo(
    () => computeSessionQuality(trades, sessionNames),
    [trades, sessionNames],
  );
  const setupWR = useMemo(() => computeSetupTypeWinRates(trades), [trades]);
  const bias = useMemo(() => computeBiasAlignment(trades), [trades]);
  const prime = useMemo(() => computePrimeWindowStats(trades), [trades]);
  const rrFilter = useMemo(() => computeRRQualityFilter(trades), [trades]);
  const hourTotals = useMemo(
    () => computeHourTotals(heatmapSignals, sessionDefs, year),
    [heatmapSignals, sessionDefs, year],
  );
  const intensity = useMemo(
    () => hourTotals.map((h) => h.signalCount),
    [hourTotals],
  );
  const currentWallet = useMemo(
    () => computeCurrentWallet(trades, usdtDeposits),
    [trades, usdtDeposits],
  );
  const holdingBalance = useMemo(
    () => sumWalletTransactions(holdingTransactions),
    [holdingTransactions],
  );
  const equityCurve = useMemo(
    () =>
      [...trades]
        .filter((t) => t.next_wallet !== null)
        .sort(
          (a, b) =>
            a.trade_date.localeCompare(b.trade_date) ||
            a.created_at.localeCompare(b.created_at),
        )
        .map((t, i) => ({
          i: i + 1,
          date: t.trade_date,
          wallet: t.next_wallet as number,
        })),
    [trades],
  );

  async function handleAddFunds(
    date: string,
    amount: number,
    note: string | null,
  ) {
    if (!user) return;
    await addWalletTransaction(user.id, "holding", date, amount, note);
    await refetch();
    setAddingFunds(false);
  }

  async function handleTransfer(
    direction: TransferDirection,
    date: string,
    amount: number,
    note: string | null,
  ) {
    if (!user) return;
    await transferFunds(user.id, direction, date, amount, note);
    await recomputeAfterWalletChange(user.id);
    await refetch();
    setTransferring(false);
  }

  if (loading)
    return (
      <AppLayout title="Dashboard">
        <div className="text-muted">Loading…</div>
      </AppLayout>
    );

  return (
    <AppLayout
      title="Dashboard"
      subtitle="Performance + checklist compliance, all time"
      headerAction={
        <div className="flex items-center gap-2">
          <button
            onClick={() => setTransferring(true)}
            className="flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm font-medium text-text hover:bg-surface2"
          >
            <ArrowRightLeft size={14} /> Transfer
          </button>
          <button
            onClick={() => setAddingFunds(true)}
            className="flex items-center gap-1.5 rounded-lg border border-gold/30 px-3 py-2 text-sm font-medium text-gold hover:bg-gold/10"
          >
            <Plus size={14} /> Add Funds
          </button>
        </div>
      }
    >
      {/* KPI strip */}
      {/* Wallets — the two hero numbers your header buttons act on, given real visual weight */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-xl2 border border-gold/30 bg-gradient-to-br from-gold/10 to-surface p-5 shadow-panel">
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted">
            <Wallet size={14} className="text-gold" /> Current Wallet (Trading)
          </div>
          <div className="mt-2 font-display font-tabular text-3xl font-bold text-gold">
            {money(currentWallet)}
          </div>
          <p className="mt-1 text-xs text-muted">
            Powers every trade's margin sizing
          </p>
        </div>
        <div className="rounded-xl2 border border-border bg-surface p-5 shadow-panel">
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted">
            <Wallet size={14} /> Holding Wallet
          </div>
          <div className="mt-2 font-display font-tabular text-3xl font-bold text-text">
            {money(holdingBalance)}
          </div>
          <p className="mt-1 text-xs text-muted">
            Available to transfer into trading
          </p>
        </div>
        
      </div>

      {/* Secondary KPIs — 6 cards, divides evenly at every breakpoint, no orphaned row */}
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <StatCard label="Total Trades" value={overall.totalTrades} />
        <StatCard
          label="Win Rate"
          value={pct(overall.winRate)}
          tone={overall.winRate >= 0.5 ? "win" : "loss"}
        />
        <StatCard
          label="Net PnL"
          value={money(overall.netPnl)}
          tone={overall.netPnl >= 0 ? "win" : "loss"}
        />
        <StatCard
          label="Valid Gate Trades"
          value={overall.validGateTrades}
          icon={<ShieldCheck size={16} />}
        />
        <StatCard
          label="No Checklist"
          value={overall.noChecklistTrades}
          icon={<ShieldOff size={16} />}
        />
        <StatCard
          label="Avg R:R"
          value={r(overall.avgRR)}
          icon={<Target size={16} />}
        />
      </div>

      {/* Equity curve */}
      {equityCurve.length > 1 && (
        <div className="mt-6 rounded-xl2 border border-border bg-surface p-5 shadow-panel">
          <h2 className="mb-3 font-display text-sm font-semibold text-text">
            Equity Curve
          </h2>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart
              data={equityCurve}
              margin={{ top: 4, right: 12, left: -12, bottom: 0 }}
            >
              <CartesianGrid
                stroke="rgb(var(--border))"
                strokeDasharray="3 3"
                vertical={false}
              />
              <XAxis
                dataKey="i"
                stroke="rgb(var(--muted))"
                fontSize={11}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                stroke="rgb(var(--muted))"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                width={60}
              />
              <Tooltip
                contentStyle={{
                  background: "rgb(var(--surface))",
                  border: "1px solid rgb(var(--border))",
                  borderRadius: 8,
                  fontSize: 12,
                }}
                labelFormatter={(_, p) => p?.[0]?.payload?.date ?? ""}
                formatter={(v: number) => [`$${v.toFixed(2)}`, "Wallet"]}
              />
              <Line
                type="monotone"
                dataKey="wallet"
                stroke="rgb(var(--gold))"
                strokeWidth={2}
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Hero: Killzone Ring + Overall performance */}
      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-xl2 border border-border bg-surface p-5 shadow-panel lg:col-span-1">
          <h2 className="mb-3 font-display text-sm font-semibold text-text">
            24-Hour Killzone Ring
          </h2>
          <div className="flex justify-center">
            <SessionRing
              sessionDefs={sessionDefs}
              intensity={intensity}
              size={260}
            />
          </div>
          <div className="mt-4 flex flex-wrap justify-center gap-3 text-xs text-muted">
            <LegendDot color="var(--asia)" label="Asia" />
            <LegendDot color="var(--london)" label="London" />
            <LegendDot color="var(--ny)" label="New York" />
            <LegendDot color="var(--gold)" label="Killzone" dashed />
          </div>
        </div>

        <div className="rounded-xl2 border border-border bg-surface p-5 shadow-panel lg:col-span-2">
          <h2 className="mb-3 font-display text-sm font-semibold text-text">
            Overall Performance
          </h2>
          <div className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-3">
            <Metric
              label="Winners (W)"
              value={overall.wins}
              icon={<TrendingUp size={14} className="text-win" />}
            />
            <Metric
              label="Losers (L)"
              value={overall.losses}
              icon={<TrendingDown size={14} className="text-loss" />}
            />
            <Metric label="Break Even" value={overall.breakEven} />
            <Metric label="Total R Gained" value={r(overall.totalR)} />
            <Metric label="Avg R / Trade" value={r(overall.avgRPerTrade)} />
            <Metric
              label="Best Trade (R)"
              value={overall.bestTradeR !== null ? r(overall.bestTradeR) : "—"}
            />
            <Metric
              label="Worst Trade (R)"
              value={
                overall.worstTradeR !== null ? r(overall.worstTradeR) : "—"
              }
            />
          </div>

          <h3 className="mb-2 mt-5 text-xs font-medium uppercase tracking-wide text-muted">
            ICT Rules Checklist
          </h3>
          <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {ICT_RULES_CHECKLIST.map((rule) => (
              <li
                key={rule}
                className="flex items-start gap-2 text-xs text-muted"
              >
                <span className="mt-0.5 text-win">✓</span> {rule}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Win rate by session / setup type */}
      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Panel title="Win Rate by Session">
          <Table
            head={["Session", "Trades", "Win %"]}
            rows={sessionQuality.map((s) => [
              s.session,
              String(s.trades),
              pct(s.winRate),
            ])}
          />
        </Panel>
        <Panel title="Win Rate by Setup Type">
          <Table
            head={["Setup", "Trades", "Win %"]}
            rows={setupWR.map((s) => [
              s.setup,
              String(s.count),
              pct(s.winRate),
            ])}
          />
        </Panel>
      </div>

      {/* Bias / prime window / R:R quality */}
      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Panel title="Bias Alignment">
          <MetricList
            items={[
              ["Bullish WR", pct(bias.bullishWR)],
              ["Bearish WR", pct(bias.bearishWR)],
              ["Neutral WR", pct(bias.neutralWR)],
              ["With-Bias Trades", String(bias.withBiasTrades)],
              ["Counter-Bias Trades", String(bias.counterBiasTrades)],
            ]}
          />
        </Panel>
        <Panel title="Prime Window vs Non-Prime">
          <MetricList
            items={[
              ["Prime WR", pct(prime.primeWR)],
              ["Non-Prime WR", pct(prime.nonPrimeWR)],
              ["Prime Trades", String(prime.primeTrades)],
              ["Non-Prime Trades", String(prime.nonPrimeTrades)],
              [
                "Prime Avg R",
                prime.primeAvgR !== null ? r(prime.primeAvgR) : "—",
              ],
            ]}
          />
        </Panel>
        <Panel title="R:R Quality Filter">
          <MetricList
            items={[
              ["Avg R:R (all)", r(rrFilter.avgRRAll)],
              ["WR on R:R ≥ 1:2", pct(rrFilter.highRRWinRate)],
              ["WR on R:R < 1:2", pct(rrFilter.lowRRWinRate)],
              ["Max Consecutive Wins", String(rrFilter.maxConsecutiveWins)],
            ]}
          />
        </Panel>
      </div>

      {/* Monthly summary */}
      <div className="mt-6">
        <Panel title={`Monthly Summary — ${year}`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs uppercase tracking-wide text-muted">
                  <th className="py-2 pr-4">Month</th>
                  <th className="py-2 pr-4">Trades</th>
                  <th className="py-2 pr-4">Win %</th>
                  <th className="py-2 pr-4">Net PnL</th>
                  <th className="py-2 pr-4">Avg R:R</th>
                  <th className="py-2 pr-4">Valid Gate</th>
                  <th className="py-2 pr-4">No Checklist</th>
                  <th className="py-2 pr-4">Wallet</th>
                </tr>
              </thead>
              <tbody>
                {monthly.map((m) => (
                  <tr
                    key={m.key}
                    className="border-b border-border/60 font-tabular"
                  >
                    <td className="py-2 pr-4 font-medium">{m.label}</td>
                    <td className="py-2 pr-4">{m.trades}</td>
                    <td className="py-2 pr-4">
                      {m.trades ? (
                        <Badge tone={m.winRate >= 0.5 ? "win" : "loss"}>
                          {pct(m.winRate)}
                        </Badge>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td
                      className={`py-2 pr-4 ${m.netPnl > 0 ? "text-win" : m.netPnl < 0 ? "text-loss" : ""}`}
                    >
                      {money(m.netPnl)}
                    </td>
                    <td className="py-2 pr-4">{m.trades ? r(m.avgRR) : "—"}</td>
                    <td className="py-2 pr-4">{m.validGate}</td>
                    <td className="py-2 pr-4">{m.noChecklist}</td>
                    <td className="py-2 pr-4">{money(m.endWallet)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
      {addingFunds && (
        <AddFundsModal
          walletType="holding"
          walletLabel="Holding Wallet"
          onCancel={() => setAddingFunds(false)}
          onSave={handleAddFunds}
        />
      )}

      {transferring && (
        <TransferModal
          holdingBalance={holdingBalance}
          tradingBalance={currentWallet ?? 0}
          onCancel={() => setTransferring(false)}
          onSave={handleTransfer}
        />
      )}
    </AppLayout>
  );
}

function LegendDot({
  color,
  label,
  dashed,
}: {
  color: string;
  label: string;
  dashed?: boolean;
}) {
  return (
    <span className="flex items-center gap-1.5">
      <span
        className="inline-block h-2 w-2 rounded-full"
        style={{
          background: color,
          outline: dashed ? `1px dashed ${color}` : undefined,
          outlineOffset: 2,
        }}
      />
      {label}
    </span>
  );
}

function Metric({
  label,
  value,
  icon,
}: {
  label: string;
  value: string | number;
  icon?: React.ReactNode;
}) {
  return (
    <div>
      <div className="flex items-center gap-1.5 text-xs text-muted">
        {icon}
        {label}
      </div>
      <div className="font-tabular text-base font-semibold">{value}</div>
    </div>
  );
}

function MetricList({ items }: { items: [string, string][] }) {
  return (
    <dl className="space-y-2 text-sm">
      {items.map(([label, value]) => (
        <div key={label} className="flex items-center justify-between">
          <dt className="text-muted">{label}</dt>
          <dd className="font-tabular font-medium">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Panel({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl2 border border-border bg-surface p-5 shadow-panel">
      <h2 className="mb-3 font-display text-sm font-semibold text-text">
        {title}
      </h2>
      {children}
    </div>
  );
}

function Table({ head, rows }: { head: string[]; rows: string[][] }) {
  if (!rows.length) return <p className="text-sm text-muted">No data yet.</p>;
  return (
    <table className="w-full text-left text-sm">
      <thead>
        <tr className="border-b border-border text-xs uppercase tracking-wide text-muted">
          {head.map((h) => (
            <th key={h} className="py-2 pr-4">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, i) => (
          <tr key={i} className="border-b border-border/60 font-tabular">
            {row.map((cell, j) => (
              <td key={j} className="py-2 pr-4">
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
