import { AppLayout } from "@/components/layout/AppLayout";
import { ICT_REFERENCE } from "@/lib/constants";
import { MAX_LOSS_PCT_TARGET, ROUND_TRIP_FEE_RATE } from "@/lib/constants";

export default function ICTReference() {
  return (
    <AppLayout
      title="ICT Reference"
      subtitle="Concepts quick-reference guide + auto-calc column formulas"
    >
      <div className="overflow-x-auto rounded-xl2 border border-border bg-surface shadow-panel">
        <table className="w-full min-w-[900px] text-left text-sm">
          <thead>
            <tr className="border-b border-border text-xs uppercase tracking-wide text-muted">
              <th className="px-3 py-2.5">Concept</th>
              <th className="px-3 py-2.5">Abbrev.</th>
              <th className="px-3 py-2.5">Description</th>
              <th className="px-3 py-2.5">Entry Trigger</th>
              <th className="px-3 py-2.5">Best Session</th>
              <th className="px-3 py-2.5">Notes</th>
            </tr>
          </thead>
          <tbody>
            {ICT_REFERENCE.map((row) => (
              <tr
                key={row.abbrev}
                className="border-b border-border/60 align-top"
              >
                <td className="px-3 py-3 font-medium">{row.concept}</td>
                <td className="px-3 py-3">
                  <span className="rounded bg-gold/15 px-1.5 py-0.5 text-xs text-gold">
                    {row.abbrev}
                  </span>
                </td>
                <td className="max-w-xs px-3 py-3 text-muted">
                  {row.description}
                </td>
                <td className="max-w-xs px-3 py-3 text-muted">{row.entry}</td>
                <td className="px-3 py-3 text-muted">{row.bestSession}</td>
                <td className="max-w-xs px-3 py-3 text-muted">{row.notes}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-6 rounded-xl2 border border-border bg-surface p-5 shadow-panel">
        <h2 className="mb-3 font-display text-sm font-semibold">
          Trade Log — Auto-Calc Column Guide
        </h2>
        <dl className="space-y-2 font-tabular text-sm">
          {[
            // ['L/CAL', '0.07 × Entry ÷ |Entry − SL| — exact leverage for 7% max loss'],
            [
              "L/CAL",
              `${MAX_LOSS_PCT_TARGET} × Entry ÷ (|Entry − SL| + ${ROUND_TRIP_FEE_RATE} × Entry) — leverage sized so a stop-loss hit loses ${MAX_LOSS_PCT_TARGET * 100}% of margin total, INCLUDING round-trip Binance fees (~${ROUND_TRIP_FEE_RATE * 100}%), not just the price move`,
            ],
            ["LEV", "FLOOR(L/CAL, 1) — conservative whole-number leverage"],
            [
              "TP1 / TP2 Profit $",
              "Margin × LEV × |TP − Entry| / Entry (Long +, Short −) — entered manually from your exchange fill",
            ],
            ["Gross PnL $", "TP1 Profit + TP2 Profit"],
            ["Net PnL $", "Gross PnL − Fee"],
            ["PnL %", "Net PnL / Margin × 100"],
            [
              "R:R",
              "Uses Exit Price if present, else falls back to TP1: |Exit − Entry| / |Entry − SL|",
            ],
          ].map(([label, desc]) => (
            <div
              key={label}
              className="flex flex-col gap-1 border-b border-border/60 pb-2 sm:flex-row sm:gap-4"
            >
              <dt className="w-40 shrink-0 font-medium text-gold">{label}</dt>
              <dd className="text-muted">{desc}</dd>
            </div>
          ))}
        </dl>
      </div>
    </AppLayout>
  );
}
