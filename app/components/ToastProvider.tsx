'use client';

import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from 'react';

type ToastType = 'success' | 'error' | 'info';

interface ToastItem {
  id: number;
  type: ToastType;
  message: string;
}

interface ToastContextValue {
  showToast: (message: string, type?: ToastType) => void;
  success: (message: string) => void;
  error: (message: string) => void;
  info: (message: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const removeToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, type: ToastType = 'info') => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [...prev, { id, type, message }]);

      setTimeout(() => {
        removeToast(id);
      }, 3200);
    },
    [removeToast]
  );

  const success = useCallback(
    (message: string) => showToast(message, 'success'),
    [showToast]
  );
  const error = useCallback(
    (message: string) => showToast(message, 'error'),
    [showToast]
  );
  const info = useCallback(
    (message: string) => showToast(message, 'info'),
    [showToast]
  );

  return (
    <ToastContext.Provider value={{ showToast, success, error, info }}>
      {children}

      {/* Sağ Alt Toast Konteyneri */}
      <div className="pointer-events-none fixed right-5 bottom-5 z-50 flex w-full max-w-sm flex-col gap-2.5">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium shadow-lg backdrop-blur-xl transition-all duration-300 ${
              toast.type === 'success'
                ? 'border-emerald-200 bg-emerald-50/95 text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-950/90 dark:text-emerald-200'
                : toast.type === 'error'
                ? 'border-red-200 bg-red-50/95 text-red-900 dark:border-red-500/40 dark:bg-red-950/90 dark:text-red-200'
                : 'border-zinc-200 bg-white/95 text-zinc-900 dark:border-white/15 dark:bg-[#12121a]/95 dark:text-zinc-100'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <span
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                  toast.type === 'success'
                    ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                    : toast.type === 'error'
                    ? 'bg-red-500/20 text-red-700 dark:text-red-300'
                    : 'bg-zinc-200 text-zinc-700 dark:bg-white/15 dark:text-zinc-200'
                }`}
              >
                {toast.type === 'success'
                  ? '✓'
                  : toast.type === 'error'
                  ? '!'
                  : 'i'}
              </span>
              <span>{toast.message}</span>
            </div>
            <button
              type="button"
              onClick={() => removeToast(toast.id)}
              className="rounded-md p-0.5 text-xs opacity-60 transition hover:bg-black/5 hover:opacity-100 dark:hover:bg-white/10"
              aria-label="Bildirimi kapat"
            >
              ✕
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast yalnızca ToastProvider içinde kullanılabilir.');
  }
  return ctx;
}