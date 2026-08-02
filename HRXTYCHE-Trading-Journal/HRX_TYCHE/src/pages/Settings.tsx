import { useMemo, useState } from "react";
import { Plus, X } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { useData } from "@/context/DataContext";
import { useAuth } from "@/context/AuthContext";
import {
  addSettingsListValue,
  removeSettingsListValue,
  groupSettingsLists,
  upsertSessionDefinition,
} from "@/lib/api/settings";
import { decimalHourToTime, timeToDecimalHour } from "@/lib/killzones";

const LIST_LABELS: Record<string, string> = {
  pairs: "Pairs",
  sessions: "Sessions",
  direction: "Direction",
  bias: "Bias",
  liquidity: "Liquidity",
  trend: "Trend",
  structure: "Structure",
  wave: "Wave",
  status: "Status",
  setup_type: "Setup Type",
};

export default function SettingsPage() {
  const { user } = useAuth();
  const { settingsLists, sessionDefs, refetch } = useData();
  const grouped = useMemo(
    () => groupSettingsLists(settingsLists),
    [settingsLists],
  );
  const [newValue, setNewValue] = useState<Record<string, string>>({});

  async function addValue(listKey: string) {
    if (!user) return;
    const value = (newValue[listKey] ?? "").trim();
    if (!value) return;
    await addSettingsListValue(user.id, listKey, value);
    setNewValue((f) => ({ ...f, [listKey]: "" }));
    await refetch();
  }

  async function removeValue(id: string) {
    if (!user) return;
    await removeSettingsListValue(user.id, id);
    await refetch();
  }

  async function updateHours(id: string, start_hour: number, end_hour: number) {
    if (!user) return;
    await upsertSessionDefinition(user.id, { id, start_hour, end_hour });
    await refetch();
  }

  return (
    <AppLayout
      title="Settings"
      subtitle="Pro Settings — validation lists and session/killzone hour ranges"
    >
      <div className="rounded-xl2 border border-border bg-surface p-5 shadow-panel">
        <h2 className="mb-1 font-display text-sm font-semibold">
          Sessions & Killzones
        </h2>
        <p className="mb-4 text-xs text-muted">
          Hour ranges are 0–23. A range that wraps past midnight (e.g. 23 → 2)
          is handled automatically.
        </p>
        <div className="space-y-2">
          {sessionDefs.map((s) => (
            <div
              key={s.id}
              className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-surface2 px-3 py-2"
            >
              <span
                className={`h-2.5 w-2.5 rounded-full ${s.kind === "killzone" ? "ring-2 ring-gold ring-offset-2 ring-offset-surface2" : ""}`}
                style={{
                  background:
                    s.kind === "killzone" ? "transparent" : `var(--${s.color})`,
                }}
              />
              <span className="w-32 text-sm font-medium">{s.name}</span>
              <span className="text-xs uppercase text-muted">{s.kind}</span>
              <div className="ml-auto flex items-center gap-2 text-sm">
                <input
                  type="time"
                  defaultValue={decimalHourToTime(s.start_hour)}
                  onBlur={(e) =>
                    updateHours(
                      s.id,
                      timeToDecimalHour(e.target.value),
                      s.end_hour,
                    )
                  }
                  className="rounded border border-border bg-surface px-2 py-1 font-tabular"
                />
                <span className="text-muted">to</span>
                <input
                  type="time"
                  defaultValue={decimalHourToTime(s.end_hour)}
                  onBlur={(e) =>
                    updateHours(
                      s.id,
                      s.start_hour,
                      timeToDecimalHour(e.target.value),
                    )
                  }
                  className="rounded border border-border bg-surface px-2 py-1 font-tabular"
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
        {Object.entries(LIST_LABELS).map(([key, label]) => (
          <div
            key={key}
            className="rounded-xl2 border border-border bg-surface p-5 shadow-panel"
          >
            <h3 className="mb-3 font-display text-sm font-semibold">{label}</h3>
            <div className="mb-3 flex flex-wrap gap-2">
              {(grouped[key] ?? []).map((item) => (
                <span
                  key={item.id}
                  className="flex items-center gap-1.5 rounded-full border border-border bg-surface2 px-2.5 py-1 text-xs"
                >
                  {item.value}
                  <button
                    onClick={() => removeValue(item.id)}
                    className="text-muted hover:text-loss"
                  >
                    <X size={12} />
                  </button>
                </span>
              ))}
              {!grouped[key]?.length && (
                <span className="text-xs text-muted">No values yet.</span>
              )}
            </div>
            <div className="flex gap-2">
              <input
                value={newValue[key] ?? ""}
                onChange={(e) =>
                  setNewValue((f) => ({ ...f, [key]: e.target.value }))
                }
                onKeyDown={(e) => e.key === "Enter" && addValue(key)}
                placeholder={`Add to ${label.toLowerCase()}…`}
                className="flex-1 rounded-lg border border-border bg-surface2 px-3 py-1.5 text-sm outline-none focus:border-gold"
              />
              <button
                onClick={() => addValue(key)}
                className="rounded-lg border border-border p-1.5 text-muted hover:bg-surface2 hover:text-gold"
              >
                <Plus size={16} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </AppLayout>
  );
}
