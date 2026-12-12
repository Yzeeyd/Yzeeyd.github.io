import type { HTMLAttributes, ReactNode } from 'react';
import { AlertTriangle, Inbox, RefreshCw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useT } from '@/i18n';
import { Button, Spinner } from './Button';

export function Badge({
  tone = 'neutral',
  className,
  children,
  ...rest
}: HTMLAttributes<HTMLSpanElement> & { tone?: 'neutral' | 'accent' | 'signal' | 'danger' | 'info' }) {
  const tones = {
    neutral: 'bg-surface-2 text-fg-muted border-line',
    accent: 'bg-accent-soft text-accent border-accent/30',
    signal: 'bg-signal-soft text-signal border-signal/30',
    danger: 'bg-danger-soft text-danger border-danger/30',
    info: 'bg-surface-2 text-info border-info/30',
  } as const;
  return (
    <span
      className={cn('inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap', tones[tone], className)}
      {...rest}
    >
      {children}
    </span>
  );
}

export function Card({ className, children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('panel p-5', className)} {...rest}>
      {children}
    </div>
  );
}

export function SectionTitle({ children, className, id, as: As = 'h2' }: { children: ReactNode; className?: string; id?: string; as?: 'h2' | 'h3' }) {
  return (
    <As id={id} className={cn('font-display text-lg font-semibold tracking-tight text-fg', className)}>
      {children}
    </As>
  );
}

export function LoadingState({ label, className }: { label?: string; className?: string }) {
  const t = useT();
  return (
    <div className={cn('flex min-h-40 items-center justify-center gap-3 text-fg-muted', className)} role="status" aria-live="polite">
      <Spinner />
      <span className="text-sm">{label ?? t('common.loading')}</span>
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-lg bg-surface-2', className)} aria-hidden="true" />;
}

export function ErrorState({ error, onRetry, className }: { error?: unknown; onRetry?: () => void; className?: string }) {
  const t = useT();
  const message = error instanceof Error ? error.message : typeof error === 'string' ? error : '';
  return (
    <div role="alert" className={cn('flex flex-col items-center gap-3 rounded-xl border border-danger/30 bg-danger-soft p-6 text-center', className)}>
      <AlertTriangle className="h-6 w-6 text-danger" aria-hidden="true" />
      <p className="font-medium text-fg">{t('common.error')}</p>
      {message && (
        <details className="max-w-full text-xs text-fg-muted">
          <summary className="cursor-pointer">{t('common.errorDetails')}</summary>
          <code className="mt-2 block break-all">{message}</code>
        </details>
      )}
      {onRetry && (
        <Button size="sm" onClick={onRetry} icon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}>
          {t('common.retry')}
        </Button>
      )}
    </div>
  );
}

export function EmptyState({ title, children, icon, className }: { title: string; children?: ReactNode; icon?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col items-center gap-3 rounded-xl border border-dashed border-line-strong p-10 text-center', className)}>
      <span className="text-fg-subtle">{icon ?? <Inbox className="h-7 w-7" aria-hidden="true" />}</span>
      <p className="font-medium text-fg">{title}</p>
      {children && <div className="text-sm text-fg-muted">{children}</div>}
    </div>
  );
}

interface QueryLike<T> {
  data: T | undefined;
  isPending: boolean;
  isError: boolean;
  error: unknown;
  refetch: () => unknown;
}

/** Renders loading / error states for a React Query result, then children. */
export function QueryView<T>({
  query,
  children,
  loading,
  className,
}: {
  query: QueryLike<T>;
  children: (data: T) => ReactNode;
  loading?: ReactNode;
  className?: string;
}) {
  if (query.isPending) return <>{loading ?? <LoadingState className={className} />}</>;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} className={className} />;
  return <>{children(query.data as T)}</>;
}

export function Chip({
  active,
  children,
  className,
  ...rest
}: { active?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={cn(
        'inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors',
        active ? 'border-accent bg-accent-soft text-accent' : 'border-line text-fg-muted hover:border-line-strong hover:text-fg',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="rounded border border-line bg-surface-2 px-1.5 py-0.5 font-mono text-[0.7rem] text-fg-muted">{children}</kbd>;
}
