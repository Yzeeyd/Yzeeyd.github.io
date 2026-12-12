import { GraduationCap } from 'lucide-react';
import type { Education } from '@/types/content';
import { useI18n } from '@/i18n';
import { localize, langProps } from '@/lib/localize';
import { T } from '@/components/ui/Content';
import { TMarkdown } from '@/components/ui/Markdown';
import { Badge } from '@/components/ui/Primitives';

export function EducationList({ items, compact }: { items: Education[]; compact?: boolean }) {
  const { t, locale, formatDate } = useI18n();
  return (
    <ol className="flex flex-col gap-3">
      {items.map((e) => {
        const institution = localize(e, 'institution', locale);
        const degree = localize(e, 'degree', locale);
        const field = localize(e, 'field', locale);
        const range = [formatDate(e.started_on, 'month'), e.ended_on ? formatDate(e.ended_on, 'month') : t('common.present')].filter(Boolean).join(' – ');
        return (
          <li key={e.id} className="flex gap-3 rounded-xl border border-line bg-surface p-4">
            <GraduationCap className="mt-0.5 h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="font-medium text-fg">
                <span {...langProps(degree)}>{degree.value}</span>
                {field.value && (
                  <>
                    {', '}
                    <span {...langProps(field)}>{field.value}</span>
                  </>
                )}
              </p>
              <p className="text-sm text-fg-muted" {...langProps(institution)}>
                {e.url ? (
                  <a href={e.url} target="_blank" rel="noopener noreferrer" className="hover:text-accent">
                    {institution.value}
                  </a>
                ) : (
                  institution.value
                )}
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-fg-subtle">
                {range && <span>{range}</span>}
                {e.is_expected && <Badge tone="info">{t('about.expected')}</Badge>}
                {e.grade && (
                  <span>
                    {t('about.grade')}: <span dir="ltr">{e.grade}</span>
                  </span>
                )}
              </div>
              {!compact && <TMarkdown row={e} field="description" className="mt-2 text-sm" />}
              {compact && <T row={e} field="description" as="p" className="mt-1 line-clamp-2 text-sm text-fg-muted" />}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
