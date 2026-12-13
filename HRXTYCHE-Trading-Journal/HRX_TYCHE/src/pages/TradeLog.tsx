import { useMemo, useState } from "react";
import { Plus, Pencil, Trash2, ExternalLink } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Badge, resultTone, greenTone } from "@/components/ui/Badge";
import { TradeForm } from "@/components/trades/TradeForm";
import { useData } from "@/context/DataContext";
import { useAuth } from "@/context/AuthContext";
import { upsertTrade, deleteTrade, type TradeDraft } from "@/lib/api/trades";
import type { Trade } from "@/types";
import { useConfirmDialog } from "@/components/ui/ConfirmDialog";

export default function TradeLog() {
  const { user } = useAuth();
  const confirmDialog = useConfirmDialog();
  const { trades, sessionDefs, refetch, loading } = useData();
  const [monthFilter, setMonthFilter] = useState("all");
  const [pairFilter, setPairFilter] = useState("all");
  const [editing, setEditing] = useState<Trade | "new" | null>(null);
  const [hiddenIds, setHiddenIds] = useState<Set<string>>(new Set());
const [deleteError, setDeleteError] = useState<string | null>(null);

  const months = useMemo(
    () =>
      Array.from(new Set(trades.map((t) => t.trade_date.slice(0, 7))))
        .sort()
        .reverse(),
    [trades],
  );
  const pairs = useMemo(
    () =>
      Array.from(
        new Set(trades.map((t) => t.pair).filter(Boolean)),
      ) as string[],
    [trades],
  );

  const filtered = useMemo(() => {
    return trades
      .filter(
        (t) => monthFilter === "all" || t.trade_date.startsWith(monthFilter),
      )
            .filter((t) => !hiddenIds.has(t.id))
      .sort(
        (a, b) =>
          b.trade_date.localeCompare(a.trade_date) ||
          b.created_at.localeCompare(a.created_at),
      );
   }, [trades, monthFilter, pairFilter, hiddenIds]);
   
  async function handleSave(draft: TradeDraft) {
    if (!user) return;
    await upsertTrade(user.id, draft);
    await refetch();
    setEditing(null);
  }

  async function handleDelete(id: string) {
    if (!user) return;
    const ok = await confirmDialog({
      title: "Delete this trade?",
      message: "This will recompute the wallet chain for all later trades.",
      danger: true,
    });
        if (!ok) return;
    setDeleteError(null);
    setHiddenIds((s) => new Set(s).add(id));
    try {
      await deleteTrade(user.id, id);
      await refetch();
    } catch (err) {
      setHiddenIds((s) => { const n = new Set(s); n.delete(id); return n; });
      setDeleteError(err instanceof Error ? err.message : 'Could not delete this trade. Please try again.');
      {deleteError && <p className="mb-3 text-sm text-loss">{deleteError}</p>}
    }
  }
  return (
    <AppLayout
      title="Trade Log"
      subtitle="Every trade, one live table — filter by month or pair"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <select
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            className={selectCls}
          >
            <option value="all">All months</option>
            {months.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
          <select
            value={pairFilter}
            onChange={(e) => setPairFilter(e.target.value)}
            className={selectCls}
          >
            <option value="all">All pairs</option>
            {pairs.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>
        <button
          onClick={() => setEditing("new")}
          className="flex items-center gap-2 rounded-lg bg-gold px-4 py-2 text-sm font-medium text-bg hover:opacity-90"
        >
          <Plus size={16} /> Log Trade
        </button>
      </div>

      {loading ? (
        <div className="text-muted">Loading…</div>
      ) : filtered.length === 0 ? (
        <EmptyState onAdd={() => setEditing("new")} />
      ) : (
        <div className="overflow-x-auto rounded-xl2 border border-border bg-surface shadow-panel">
          <table className="w-full min-w-[1100px] text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs uppercase tracking-wide text-muted">
                {[
                  "Date",
                  "Session",
                  "Pair",
                  "Dir",
                  "Setup",
                  "Entry",
                  "SL",
                  "LEV",
                  "R:R",
                  "Result",
                  "Net PnL",
                  "Wallet",
                  "Gate",
                  "Actions",
                ].map((h) => (
                  <th key={h} className="whitespace-nowrap px-3 py-2.5">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((t) => (
                <tr
                  key={t.id}
                  className="border-b border-border/60 font-tabular hover:bg-surface2/50"
                >
                  <td className="whitespace-nowrap px-3 py-2">
                    {t.trade_date}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2">
                    {t.session ?? "—"}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2">
                    {t.pair ?? "—"}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2">
                    {t.direction ?? "—"}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2">
                    {t.setup_type ?? "—"}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2">
                    {t.entry_price ?? "—"}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2">
                    {t.stop_loss ?? "—"}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2">
                    {t.lev ?? "—"}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2">
                    {typeof t.rr === "number" ? t.rr.toFixed(2) : "—"}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2">
                    {t.result && (
                      <Badge tone={resultTone(t.result)}>{t.result}</Badge>
                    )}
                  </td>
                  <td
                    className={`whitespace-nowrap px-3 py-2 ${(t.net_pnl ?? 0) > 0 ? "text-win" : (t.net_pnl ?? 0) < 0 ? "text-loss" : ""}`}
                  >
                    {t.net_pnl !== null ? `$${t.net_pnl.toFixed(2)}` : "—"}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2">
                    {t.next_wallet !== null
                      ? `$${t.next_wallet.toFixed(2)}`
                      : "—"}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2">
                    <Badge
                      tone={t.tradeGate === "VALID TO ENTER" ? "win" : "gold"}
                    >
                      {t.tradeGate === "VALID TO ENTER" ? "VALID" : "WAIT"}
                    </Badge>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2">
                    <div className="flex items-center gap-1">
                      {[
                        { href: t.tv_link, label: "Before" },
                        { href: t.tv_link_result, label: "Result" },
                        { href: t.tv_link_htf, label: "1H" },
                      ]
                        .filter(
                          (l): l is { href: string; label: string } => !!l.href,
                        )
                        .map((l) => (
                          <a
                            key={l.label}
                            href={l.href}
                            target="_blank"
                            rel="noreferrer"
                            title={`${l.label} chart`}
                            className="inline-flex items-center gap-0.5 rounded px-1.5 py-1 text-[11px] font-medium text-gold hover:bg-gold/10"
                          >
                            <ExternalLink size={11} /> {l.label}
                          </a>
                        ))}
                      <button
                        onClick={() => setEditing(t)}
                        className="rounded p-1.5 text-muted hover:bg-surface2 hover:text-text"
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        onClick={() => handleDelete(t.id)}
                        className="rounded p-1.5 text-muted hover:bg-surface2 hover:text-loss"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <TradeForm
          initial={editing === "new" ? undefined : editing}
          onCancel={() => setEditing(null)}
          onSave={handleSave}
        />
      )}

      <p className="mt-3 text-xs text-muted">
        {sessionDefs.length} sessions/killzones configured — edit hour ranges in
        Settings.
      </p>
    </AppLayout>
  );
}

const selectCls =
  "rounded-lg border border-border bg-surface2 px-3 py-2 text-sm outline-none focus:border-gold";

function EmptyState({ onAdd }: { onAdd: () => void }) {
  return (
    <div className="rounded-xl2 border border-dashed border-border bg-surface p-10 text-center">
      <p className="text-sm text-muted">
        No trades logged yet. Every field auto-calculates as you type — margin,
        leverage, R:R, PnL, and the running wallet balance.
      </p>
      <button
        onClick={onAdd}
        className="mt-4 rounded-lg bg-gold px-4 py-2 text-sm font-medium text-bg hover:opacity-90"
      >
        Log your first trade
      </button>
    </div>
  );
}
