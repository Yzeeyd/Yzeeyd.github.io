import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react';
import { cn } from '@/lib/utils';

type Tone = 'success' | 'error' | 'info';
interface ToastItem {
  id: number;
  message: string;
  tone: Tone;
}
interface ToastApi {
  toast: (message: string, tone?: Tone) => void;
}

const ToastContext = createContext<ToastApi | null>(null);
let counter = 0;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const dismiss = useCallback((id: number) => setItems((xs) => xs.filter((x) => x.id !== id)), []);
  const toast = useCallback(
    (message: string, tone: Tone = 'info') => {
      const id = ++counter;
      setItems((xs) => [...xs.slice(-3), { id, message, tone }]);
      window.setTimeout(() => dismiss(id), tone === 'error' ? 8000 : 4000);
    },
    [dismiss],
  );
  const api = useMemo(() => ({ toast }), [toast]);
  const icons = { success: CheckCircle2, error: AlertTriangle, info: Info } as const;

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[1100] flex flex-col items-center gap-2 px-4" aria-live="polite" role="status">
        <AnimatePresence initial={false}>
          {items.map((item) => {
            const Icon = icons[item.tone];
            return (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 12 }}
                className={cn(
                  'pointer-events-auto flex max-w-md items-start gap-3 rounded-xl border bg-surface px-4 py-3 text-sm shadow-window',
                  item.tone === 'error' ? 'border-danger/40' : item.tone === 'success' ? 'border-accent/40' : 'border-line',
                )}
              >
                <Icon
                  className={cn('mt-0.5 h-4 w-4 shrink-0', item.tone === 'error' ? 'text-danger' : item.tone === 'success' ? 'text-accent' : 'text-info')}
                  aria-hidden="true"
                />
                <span className="text-fg">{item.message}</span>
                <button type="button" onClick={() => dismiss(item.id)} className="ms-2 text-fg-subtle hover:text-fg" aria-label="Dismiss">
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>');
  return ctx;
}
