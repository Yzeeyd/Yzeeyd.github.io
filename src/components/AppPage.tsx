import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** Standard padding + header for content inside a window or mobile page. */
export function AppPage({
  title,
  subtitle,
  actions,
  children,
  className,
  wide,
}: {
  title?: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  wide?: boolean;
}) {
  return (
    <div className={cn('@container mx-auto w-full px-4 py-5 sm:px-6', wide ? 'max-w-6xl' : 'max-w-4xl', className)}>
      {(title || actions) && (
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            {title && <h2 className="font-display text-xl font-semibold tracking-tight text-fg sm:text-2xl">{title}</h2>}
            {subtitle && <p className="mt-1 max-w-2xl text-sm leading-6 text-fg-muted">{subtitle}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </div>
  );
}
