import { Moon, Sun } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';

export function ThemeToggle() {
  const { theme, toggle } = useTheme();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={`Switch to ${isDark ? 'light' : 'dark'} mode`}
      aria-pressed={!isDark}
      className="relative inline-flex h-8 w-16 items-center rounded-full border border-border bg-surface2 transition-colors"
    >
      <span
        className="absolute inset-y-0.5 flex h-7 w-7 items-center justify-center rounded-full bg-surface shadow-panel transition-transform duration-200"
        style={{ transform: isDark ? 'translateX(2px)' : 'translateX(32px)' }}
      >
        {isDark ? <Moon size={14} className="text-gold" /> : <Sun size={14} className="text-gold" />}
      </span>
    </button>
  );
}
