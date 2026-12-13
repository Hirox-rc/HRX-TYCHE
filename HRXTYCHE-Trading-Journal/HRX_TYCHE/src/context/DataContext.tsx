import { createContext, useContext, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useAuth } from './AuthContext';
import type { Trade, DailyChecklistRow, HeatmapSignal, SessionDefinition, SettingsList } from '@/types';
import { listTrades, attachTradeGates } from '@/lib/api/trades';
import { listChecklist } from '@/lib/api/checklist';
import { listHeatmapSignals } from '@/lib/api/heatmap';
import { listSessionDefinitions, listSettingsLists } from '@/lib/api/settings';
import { DEFAULT_SESSIONS } from '@/lib/constants';
import type { WalletTransaction } from '@/types';
import { listWalletTransactions } from '@/lib/api/wallet';



interface DataContextValue {
  trades: Array<Trade & { checklistStatus: string; h1Green: string; m5Green: string; m1Green: string; tradeGate: string; checklistPlan: string }>;
  checklist: DailyChecklistRow[];
  heatmapSignals: HeatmapSignal[];
  sessionDefs: SessionDefinition[];
  settingsLists: SettingsList[];
   usdtDeposits: WalletTransaction[];
  bnbDeposits: WalletTransaction[];
  holdingTransactions: WalletTransaction[];
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}

const DataContext = createContext<DataContextValue | undefined>(undefined);

export function DataProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [trades, setTrades] = useState<DataContextValue['trades']>([]);
  const [checklist, setChecklist] = useState<DailyChecklistRow[]>([]);
  const [heatmapSignals, setHeatmapSignals] = useState<HeatmapSignal[]>([]);
  const [sessionDefs, setSessionDefs] = useState<SessionDefinition[]>([]);
  const [settingsLists, setSettingsLists] = useState<SettingsList[]>([]);
  const [usdtDeposits, setUsdtDeposits] = useState<WalletTransaction[]>([]);
  const [bnbDeposits, setBnbDeposits] = useState<WalletTransaction[]>([]);
  const [holdingTransactions, setHoldingTransactions] = useState<WalletTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const hasLoadedOnce = useRef(false);

  const refetch = useCallback(async () => {
    if (!user) return;
    if (!hasLoadedOnce.current) setLoading(true);
    setError(null);
    try {
      const [rawTrades, checklistRows, signals, defs, lists, usdt, bnb, holding] = await Promise.all([
        listTrades(user.id),
        listChecklist(user.id),
        listHeatmapSignals(user.id),
        listSessionDefinitions(user.id),
        listSettingsLists(user.id),
         listWalletTransactions(user.id, 'usdt'),
        listWalletTransactions(user.id, 'bnb'),
        listWalletTransactions(user.id, 'holding'),
      ]);
      const gated = attachTradeGates(rawTrades, checklistRows);
      setTrades(gated as DataContextValue['trades']);
      setChecklist(checklistRows);
      setHeatmapSignals(signals);
      setSessionDefs(defs.length ? defs : (DEFAULT_SESSIONS as unknown as SessionDefinition[]));
      setSettingsLists(lists);
      setUsdtDeposits(usdt);
      setBnbDeposits(bnb);
      setHoldingTransactions(holding);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load data');
    } finally {
  hasLoadedOnce.current = true;
  setLoading(false);
}
  }, [user]);

  useEffect(() => {
    if (user) void refetch();
  }, [user, refetch]);

  return (
    <DataContext.Provider value={{ trades, checklist, heatmapSignals, sessionDefs, settingsLists, usdtDeposits, bnbDeposits,  holdingTransactions, loading, error, refetch }}>
      {children}
    </DataContext.Provider>
  );
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used within DataProvider');
  return ctx;
}

