import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { FolderGit2, LayoutGrid, List } from 'lucide-react';
import { useProjects } from '@/data/public';
import { useI18n } from '@/i18n';
import { useDocumentMeta } from '@/lib/seo';
import { cn } from '@/lib/utils';
import { AppPage } from '@/components/AppPage';
import { Chip, EmptyState, QueryView, Skeleton } from '@/components/ui/Primitives';
import { SearchInput } from '@/components/ui/Form';
import { Button } from '@/components/ui/Button';
import { ProjectCard } from './ProjectCard';
import { facetCounts, filterProjects } from './filterProjects';

export default function ProjectsApp() {
  const { t } = useI18n();
  const query = useProjects();
  const [params, setParams] = useSearchParams();
  const [layout, setLayout] = useState<'grid' | 'list'>('grid');
  const filters = { q: params.get('q') ?? '', category: params.get('category') ?? '', tech: params.get('tech') ?? '' };

  useDocumentMeta({ title: t('projects.title'), path: 'projects' });

  const update = (key: 'q' | 'category' | 'tech', value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  const projects = query.data;
  const categories = useMemo(() => facetCounts((projects ?? []).map((p) => [p.category])), [projects]);
  const techs = useMemo(() => facetCounts((projects ?? []).map((p) => p.technologies)).slice(0, 18), [projects]);
  const results = useMemo(() => filterProjects(projects ?? [], filters), [projects, filters.q, filters.category, filters.tech]); // eslint-disable-line react-hooks/exhaustive-deps
  const hasFilters = !!(filters.q || filters.category || filters.tech);

  return (
    <AppPage title={t('projects.title')} wide>
      <QueryView
        query={query}
        loading={
          <div className="grid gap-4 @2xl:grid-cols-2 @4xl:grid-cols-3">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-72" />
            ))}
          </div>
        }
      >
        {(all) =>
          all.length === 0 ? (
            <EmptyState title={t('projects.empty')} icon={<FolderGit2 className="h-7 w-7" aria-hidden="true" />} />
          ) : (
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <SearchInput
                  label={t('projects.search')}
                  value={filters.q}
                  onChange={(e) => update('q', e.target.value)}
                  className="min-w-48 flex-1"
                />
                <div className="flex rounded-lg border border-line p-0.5" role="group" aria-label={t('projects.filters')}>
                  <button
                    type="button"
                    onClick={() => setLayout('grid')}
                    aria-pressed={layout === 'grid'}
                    aria-label={t('projects.view.grid')}
                    className={cn('rounded-md p-2', layout === 'grid' ? 'bg-surface-2 text-fg' : 'text-fg-subtle')}
                  >
                    <LayoutGrid className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setLayout('list')}
                    aria-pressed={layout === 'list'}
                    aria-label={t('projects.view.list')}
                    className={cn('rounded-md p-2', layout === 'list' ? 'bg-surface-2 text-fg' : 'text-fg-subtle')}
                  >
                    <List className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {categories.length > 1 && (
                <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('projects.category')}>
                  <Chip active={!filters.category} onClick={() => update('category', '')}>
                    {t('projects.allCategories')}
                  </Chip>
                  {categories.map((c) => (
                    <Chip key={c.value} active={filters.category === c.value} onClick={() => update('category', filters.category === c.value ? '' : c.value)}>
                      {c.value} <span className="text-fg-subtle">{c.count}</span>
                    </Chip>
                  ))}
                </div>
              )}

              {techs.length > 0 && (
                <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('projects.technology')}>
                  {techs.map((c) => (
                    <Chip
                      key={c.value}
                      active={filters.tech.toLowerCase() === c.value.toLowerCase()}
                      onClick={() => update('tech', filters.tech === c.value ? '' : c.value)}
                      className="font-mono"
                      dir="ltr"
                    >
                      {c.value}
                    </Chip>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-between text-xs text-fg-subtle" aria-live="polite">
                <span>{t('projects.results', { n: results.length })}</span>
                {hasFilters && (
                  <Button size="sm" variant="ghost" onClick={() => setParams(new URLSearchParams(), { replace: true })}>
                    {t('projects.clearFilters')}
                  </Button>
                )}
              </div>

              {results.length === 0 ? (
                <EmptyState title={t('projects.noMatch')} />
              ) : (
                <ul className={cn('grid gap-4', layout === 'grid' ? '@2xl:grid-cols-2 @4xl:grid-cols-3' : 'grid-cols-1')}>
                  {results.map((p) => (
                    <li key={p.id} className="flex">
                      <ProjectCard project={p} layout={layout} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )
        }
      </QueryView>
    </AppPage>
  );
}
