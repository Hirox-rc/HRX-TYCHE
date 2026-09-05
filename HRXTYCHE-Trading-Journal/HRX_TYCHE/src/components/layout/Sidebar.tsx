import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard, NotebookPen, ListChecks, Radar,NotebookText, CalendarRange,
  Clock, ShieldAlert, CalendarDays, BookOpen, ClipboardList, Settings as SettingsIcon, Target, LogOut, Coins
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';


const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/trade-log', label: 'Trade Log', icon: NotebookPen },
  { to: '/daily-checklist', label: 'Daily Checklist', icon: ListChecks },
  { to: '/session-heatmap', label: 'Session Heatmap', icon: Radar },
  { to: '/session-journal', label: 'Session Journal', icon: NotebookText },
  { to: '/monthly-analysis', label: 'Monthly Analysis', icon: CalendarRange },
  { to: '/best-hours', label: 'Best Hours', icon: Clock },
  { to: '/sl-analysis', label: 'SL Analysis', icon: ShieldAlert },
  { to: '/weekly-review', label: 'Weekly Review', icon: CalendarDays },
  { to: '/ict-reference', label: 'ICT Reference', icon: BookOpen },
  { to: '/checklist-guide', label: 'Checklist Guide', icon: ClipboardList },
  { to: '/settings', label: 'Settings', icon: SettingsIcon },
   { to: '/fee-management', label: 'Fee Management', icon: Coins },
];

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { user, signOut } = useAuth();

  return (
    <div className="flex h-full flex-col bg-surface">
      <div className="flex items-center gap-2 px-5 py-5">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gold/15 text-gold">
          <Target size={18} />
        </div>
        <div>
          <div className="font-display text-sm font-semibold leading-tight text-text">HRX TYCHE</div>
          <div className="text-[11px] leading-tight text-muted">Performance Analytics</div>
        </div>
      </div>

      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-2">
        {NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
                isActive
                  ? 'bg-gold/12 text-gold font-medium'
                  : 'text-muted hover:bg-surface2 hover:text-text'
              }`
            }
          >
            <Icon size={16} strokeWidth={2} />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-border px-3 py-3">
        <div className="mb-2 truncate px-3 text-xs text-muted">{user?.email}</div>
        <button
          onClick={() => void signOut()}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted transition-colors hover:bg-surface2 hover:text-loss"
        >
          <LogOut size={16} /> Sign out
        </button>
      </div>
    </div>
  );
}
