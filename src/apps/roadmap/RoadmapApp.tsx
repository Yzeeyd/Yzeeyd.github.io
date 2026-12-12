import { useState } from 'react';
import { CheckCircle2, Circle, CircleDashed, Compass, ExternalLink } from 'lucide-react';
import { useRoadmap } from '@/data/public';
import { useI18n } from '@/i18n';
import { localize, langProps } from '@/lib/localize';
import { useDocumentMeta } from '@/lib/seo';
import { cn } from '@/lib/utils';
import type { RoadmapProgress, RoadmapTrack } from '@/types/content';
import { AppPage } from '@/components/AppPage';
import { T } from '@/components/ui/Content';
import { Badge, Chip, EmptyState, QueryView } from '@/components/ui/Primitives';

const COLUMNS: RoadmapProgress[] = ['completed', 'in_progress', 'planned'];
const TRACKS: RoadmapTrack[] = ['career', 'learning', 'research', 'project'];
const ICONS = { completed: CheckCircle2, in_progress: Circle, planned: CircleDashed } as const;

export default function RoadmapApp() {
  const { t, locale, formatDate } = useI18n();
  const query = useRoadmap();
  const [track, setTrack] = useState<RoadmapTrack | ''>('');
  useDocumentMeta({ title: t('roadmap.title'), path: 'roadmap' });

  return (
    <AppPage title={t('roadmap.title')} wide>
      <QueryView query={query}>
        {(items) =>
          items.length === 0 ? (
            <EmptyState title={t('roadmap.empty')} icon={<Compass className="h-7 w-7" aria-hidden="true" />} />
          ) : (
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('roadmap.allTracks')}>
                <Chip active={!track} onClick={() => setTrack('')}>
                  {t('roadmap.allTracks')}
                </Chip>
                {TRACKS.filter((tr) => items.some((i) => i.track === tr)).map((tr) => (
                  <Chip key={tr} active={track === tr} onClick={() => setTrack(track === tr ? '' : tr)}>
                    {t(`track.${tr}`)}
                  </Chip>
                ))}
              </div>
              <div className="grid gap-4 @3xl:grid-cols-3">
                {COLUMNS.map((col) => {
                  const Icon = ICONS[col];
                  const colItems = items.filter((i) => i.progress === col && (!track || i.track === track));
                  return (
                    <section key={col} aria-labelledby={`col-${col}`} className="rounded-xl border border-line bg-surface-2/60 p-3">
                      <h3 id={`col-${col}`} className="mb-3 flex items-center gap-2 px-1 text-sm font-semibold text-fg">
                        <Icon className={cn('h-4 w-4', col === 'completed' ? 'text-accent' : col === 'in_progress' ? 'text-signal' : 'text-fg-subtle')} aria-hidden="true" />
                        {t(`progress.${col}`)}
                        <span className="text-xs font-normal text-fg-subtle">{colItems.length}</span>
                      </h3>
                      <ul className="flex flex-col gap-2">
                        {colItems.map((item) => {
                          const title = localize(item, 'title', locale);
                          return (
                            <li key={item.id} className="rounded-lg border border-line bg-surface p-3">
                              <div className="flex items-start justify-between gap-2">
                                <p className="text-sm font-medium text-fg" {...langProps(title)}>
                                  {title.value}
                                </p>
                                <Badge>{t(`track.${item.track}`)}</Badge>
                              </div>
                              <T row={item} field="description" as="p" className="mt-1 text-xs leading-5 text-fg-muted" />
                              <div className="mt-2 flex flex-wrap items-center gap-2 text-[0.7rem] text-fg-subtle">
                                {item.completed_on && <span>{t('roadmap.completedOn', { date: formatDate(item.completed_on, 'month') })}</span>}
                                {!item.completed_on && item.target_date && <span>{t('roadmap.target', { date: formatDate(item.target_date, 'month') })}</span>}
                                {item.link_url && (
                                  <a href={item.link_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-accent hover:underline">
                                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                                    <span className="sr-only">{t('common.externalLink')}</span>
                                    {new URL(item.link_url).hostname}
                                  </a>
                                )}
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    </section>
                  );
                })}
              </div>
            </div>
          )
        }
      </QueryView>
    </AppPage>
  );
}
