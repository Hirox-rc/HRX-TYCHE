import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { AlertTriangle, HelpCircle } from 'lucide-react';

interface ConfirmOptions {
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Red/destructive styling for delete-type actions. Default false. */
  danger?: boolean;
}

type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmFn | undefined>(undefined);

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [request, setRequest] = useState<ConfirmOptions | null>(null);
  const resolver = useRef<(value: boolean) => void>();

  const confirmDialog: ConfirmFn = useCallback((options) => {
    setRequest(options);
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  function respond(value: boolean) {
    resolver.current?.(value);
    setRequest(null);
  }

  return (
    <ConfirmContext.Provider value={confirmDialog}>
      {children}
      {request && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm rounded-xl2 border border-border bg-surface p-6 shadow-panel">
            <div className="mb-4 flex items-start gap-3">
              <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${request.danger ? 'bg-loss/15 text-loss' : 'bg-gold/15 text-gold'}`}>
                {request.danger ? <AlertTriangle size={18} /> : <HelpCircle size={18} />}
              </div>
              <div>
                <h2 className="font-display text-base font-semibold text-text">{request.title}</h2>
                {request.message && <p className="mt-1 text-sm text-muted">{request.message}</p>}
              </div>
            </div>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => respond(false)}
                className="rounded-lg border border-border px-4 py-2 text-sm text-muted hover:bg-surface2"
              >
                {request.cancelLabel ?? 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => respond(true)}
                autoFocus
                className={`rounded-lg px-4 py-2 text-sm font-medium hover:opacity-90 ${
                  request.danger ? 'bg-loss text-white' : 'bg-gold text-bg'
                }`}
              >
                {request.confirmLabel ?? (request.danger ? 'Delete' : 'Confirm')}
              </button>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  );
}

/** await confirmDialog({ title, message, danger }) — resolves true/false, replaces window.confirm(). */
export function useConfirmDialog() {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error('useConfirmDialog must be used within ConfirmProvider');
  return ctx;
}