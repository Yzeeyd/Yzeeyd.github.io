import { useState, type ElementType, type ReactNode } from 'react';
import { ImageOff } from 'lucide-react';
import { langProps, localize } from '@/lib/localize';
import { mediaUrl } from '@/lib/supabase';
import { useI18n } from '@/i18n';
import { cn } from '@/lib/utils';

export type Bilingual = Record<string, unknown>;

/**
 * Renders one bilingual field in the visitor's language, falling back to the
 * other language with the correct `lang`/`dir` attributes.
 */
export function T({
  row,
  field,
  as: As = 'span',
  className,
  fallback,
}: {
  row: Bilingual | null | undefined;
  field: string;
  as?: ElementType;
  className?: string;
  fallback?: ReactNode;
}) {
  const { locale } = useI18n();
  const text = localize(row as never, field, locale);
  if (!text.value) return fallback ? <>{fallback}</> : null;
  return (
    <As className={className} {...langProps(text)}>
      {text.value}
    </As>
  );
}

/** Image from the public media bucket (or an absolute URL) with graceful failure. */
export function MediaImage({
  path,
  alt,
  className,
  imgClassName,
  eager,
  width,
  height,
}: {
  path: string | null | undefined;
  alt: string;
  className?: string;
  imgClassName?: string;
  eager?: boolean;
  width?: number;
  height?: number;
}) {
  const [failed, setFailed] = useState(false);
  const src = mediaUrl(path);
  if (!src || failed) {
    return (
      <div className={cn('flex items-center justify-center bg-surface-2 text-fg-subtle', className)} role={alt ? 'img' : undefined} aria-label={alt || undefined}>
        <ImageOff className="h-6 w-6" aria-hidden="true" />
      </div>
    );
  }
  return (
    <div className={cn('overflow-hidden bg-surface-2', className)}>
      <img
        src={src}
        alt={alt}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        width={width}
        height={height}
        onError={() => setFailed(true)}
        className={cn('h-full w-full object-cover', imgClassName)}
      />
    </div>
  );
}

/** Notice shown when content is displayed in the other language. */
export function FallbackNotice({ lang }: { lang: 'en' | 'ar' }) {
  const { t } = useI18n();
  return (
    <p className="rounded-lg border border-line bg-surface-2 px-3 py-2 text-xs text-fg-muted">
      {t('common.fallbackNotice', { lang: t(lang === 'en' ? 'lang.en' : 'lang.ar') })}
    </p>
  );
}
