import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { DataProvider } from '@/context/DataContext';
import Login from '@/pages/Login';
import Dashboard from '@/pages/Dashboard';
import TradeLog from '@/pages/TradeLog';
import DailyChecklist from '@/pages/DailyChecklist';
import SessionHeatmap from '@/pages/SessionHeatmap';
import MonthlyAnalysis from '@/pages/MonthlyAnalysis';
import BestHours from '@/pages/BestHours';
import SLAnalysis from '@/pages/SLAnalysis';
import WeeklyReview from '@/pages/WeeklyReview';
import ICTReference from '@/pages/ICTReference';
import ChecklistGuide from '@/pages/ChecklistGuide';
import SettingsPage from '@/pages/Settings';
import { ConfirmProvider } from '@/components/ui/ConfirmDialog';
import FeeManagement from '@/pages/FeeManagement';
import SessionJournal from '@/pages/SessionJournal';

function FullScreenLoader() {
  return (
    <div className="flex h-screen w-full items-center justify-center bg-bg text-muted">
      <Loader2 className="animate-spin" />
    </div>
  );
}

function ProtectedRoutes() {
  const { user, loading } = useAuth();
  if (loading) return <FullScreenLoader />;
  if (!user) return <Navigate to="/login" replace />;
  return (
    <DataProvider>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/trade-log" element={<TradeLog />} />
        <Route path="/daily-checklist" element={<DailyChecklist />} />
        <Route path="/session-heatmap" element={<SessionHeatmap />} />
<Route path="/session-journal" element={<SessionJournal />} />
        <Route path="/monthly-analysis" element={<MonthlyAnalysis />} />
        <Route path="/best-hours" element={<BestHours />} />
        <Route path="/sl-analysis" element={<SLAnalysis />} />
        <Route path="/weekly-review" element={<WeeklyReview />} />
        <Route path="/ict-reference" element={<ICTReference />} />
        <Route path="/checklist-guide" element={<ChecklistGuide />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/fee-management" element={<FeeManagement />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </DataProvider>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <ConfirmProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/*" element={<ProtectedRoutes />} />
          </Routes>
        </BrowserRouter>
        </ConfirmProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
