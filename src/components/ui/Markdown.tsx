import { useEffect, useMemo, useRef } from 'react';
import { renderMarkdown } from '@/lib/markdown';
import { localize } from '@/lib/localize';
import { useI18n } from '@/i18n';
import { cn } from '@/lib/utils';
import type { Bilingual } from './Content';

/**
 * Renders sanitised Markdown. Code blocks are highlighted lazily so
 * highlight.js only loads on pages that actually contain code.
 */
export function Markdown({ source, className, lang }: { source: string | null | undefined; className?: string; lang?: string }) {
  const html = useMemo(() => renderMarkdown(source), [source]);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const blocks = el.querySelectorAll<HTMLElement>('pre code');
    if (blocks.length === 0) return;
    let cancelled = false;
    void import('@/lib/highlight').then(({ highlightElement }) => {
      if (cancelled) return;
      blocks.forEach((b) => highlightElement(b));
    });
    return () => {
      cancelled = true;
    };
  }, [html]);

  if (!html) return null;
  return (
    <div
      ref={ref}
      lang={lang}
      dir={lang ? (lang === 'ar' ? 'rtl' : 'ltr') : undefined}
      className={cn('prose-os', className)}
      // Safe: `html` comes only from renderMarkdown(), which sanitises with DOMPurify.
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

/** Localised Markdown field. */
export function TMarkdown({ row, field, className }: { row: Bilingual | null | undefined; field: string; className?: string }) {
  const { locale } = useI18n();
  const text = localize(row as never, field, locale);
  if (!text.value) return null;
  return <Markdown source={text.value} className={className} lang={text.isFallback ? text.lang : undefined} />;
}
