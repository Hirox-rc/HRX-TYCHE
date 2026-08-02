import { useState, type FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import { Target, Loader2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { ThemeToggle } from '@/components/ui/ThemeToggle';

export default function Login() {
  const { user, signIn, signUp, loading } = useAuth();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState<string | null>(null);

  if (!loading && user) return <Navigate to="/" replace />;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setBusy(true);
    const action = mode === 'signin' ? signIn : signUp;
    const { error } = await action(email, password);
    setBusy(false);
    if (error) {
      setError(error);
    } else if (mode === 'signup') {
      setInfo('Account created. Check your email to confirm, then sign in.');
      setMode('signin');
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-bg px-4 text-text">
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>

      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gold/15 text-gold">
            <Target size={24} />
          </div>
          <h1 className="font-display text-2xl font-semibold">HRX TYCHE </h1>
          <p className="mt-1 text-sm text-muted">Sign in to your trading Journal</p>
        </div>

        <form onSubmit={handleSubmit} className="rounded-xl2 border border-border bg-surface p-6 shadow-panel">
          <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-muted">Email</label>
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mb-4 w-full rounded-lg border border-border bg-surface2 px-3 py-2 text-sm outline-none focus:border-gold"
            placeholder="you@example.com"
          />

          <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-muted">Password</label>
          <input
            type="password"
            required
            minLength={6}
            autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mb-4 w-full rounded-lg border border-border bg-surface2 px-3 py-2 text-sm outline-none focus:border-gold"
            placeholder="••••••••"
          />

          {error && <p className="mb-4 text-sm text-loss">{error}</p>}
          {info && <p className="mb-4 text-sm text-win">{info}</p>}

          <button
            type="submit"
            disabled={busy}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-gold px-3 py-2.5 text-sm font-medium text-bg transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            {busy && <Loader2 size={16} className="animate-spin" />}
            {mode === 'signin' ? 'Sign in' : 'Create account'}
          </button>

          <button
            type="button"
            onClick={() => {
              setMode(mode === 'signin' ? 'signup' : 'signin');
              setError(null);
              setInfo(null);
            }}
            className="mt-4 w-full text-center text-xs text-muted hover:text-text"
          >
            {mode === 'signin' ? "First time here? Create your account" : 'Already have an account? Sign in'}
          </button>
        </form>
      </div>
    </div>
  );
}
