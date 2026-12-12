import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Newspaper } from 'lucide-react';
import { usePosts } from '@/data/public';
import { useI18n } from '@/i18n';
import { localize, langProps, l } from '@/lib/localize';
import { useDocumentMeta } from '@/lib/seo';
import type { PostSummary } from '@/types/content';
import { AppPage } from '@/components/AppPage';
import { MediaImage } from '@/components/ui/Content';
import { Chip, EmptyState, QueryView, Badge } from '@/components/ui/Primitives';
import { SearchInput } from '@/components/ui/Form';

export function filterPosts(posts: PostSummary[], q: string, tag: string): PostSummary[] {
  const query = q.trim().toLowerCase();
  return posts.filter((p) => {
    if (tag && !p.tags.includes(tag)) return false;
    if (!query) return true;
    const hay = [p.title_en, p.title_ar, p.excerpt_en, p.excerpt_ar, ...p.tags].join(' ').toLowerCase();
    return query.split(/\s+/).every((w) => hay.includes(w));
  });
}

export default function BlogApp() {
  const { t, locale, formatDate } = useI18n();
  const query = usePosts();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const tag = params.get('tag') ?? '';
  useDocumentMeta({ title: t('blog.title'), path: 'blog' });

  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };
  const tags = useMemo(() => [...new Set((query.data ?? []).flatMap((p) => p.tags))].sort(), [query.data]);

  return (
    <AppPage title={t('blog.title')}>
      <QueryView query={query}>
        {(posts) =>
          posts.length === 0 ? (
            <EmptyState title={t('blog.empty')} icon={<Newspaper className="h-7 w-7" aria-hidden="true" />} />
          ) : (
            <div className="flex flex-col gap-4">
              <SearchInput label={t('blog.search')} value={q} onChange={(e) => set('q', e.target.value)} />
              {tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('blog.allTags')}>
                  <Chip active={!tag} onClick={() => set('tag', '')}>
                    {t('blog.allTags')}
                  </Chip>
                  {tags.map((tg) => (
                    <Chip key={tg} active={tag === tg} onClick={() => set('tag', tag === tg ? '' : tg)}>
                      #{tg}
                    </Chip>
                  ))}
                </div>
              )}
              {(() => {
                const results = filterPosts(posts, q, tag);
                if (results.length === 0) return <EmptyState title={t('blog.noMatch')} />;
                return (
                  <ul className="flex flex-col gap-3">
                    {results.map((p) => {
                      const title = localize(p, 'title', locale);
                      const excerpt = localize(p, 'excerpt', locale);
                      const onlyOther = !p[`title_${locale}`];
                      return (
                        <li key={p.id}>
                          <article className="group relative flex gap-4 rounded-xl border border-line bg-surface p-4 hover:border-line-strong">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2 text-xs text-fg-subtle">
                                <time dateTime={p.published_at ?? undefined}>{formatDate(p.published_at)}</time>
                                <span aria-hidden="true">·</span>
                                <span>{t('common.minutes', { n: p.reading_minutes })}</span>
                                {p.featured && <Badge tone="signal">{t('common.featured')}</Badge>}
                                {onlyOther && <Badge>{t('common.inLanguage', { lang: t(locale === 'en' ? 'lang.ar' : 'lang.en') })}</Badge>}
                              </div>
                              <h3 className="mt-1 font-display text-lg leading-snug font-semibold text-fg" {...langProps(title)}>
                                <Link to={`/blog/${p.slug}`} className="after:absolute after:inset-0">
                                  {title.value}
                                </Link>
                              </h3>
                              {excerpt.value && (
                                <p className="mt-1 line-clamp-2 text-sm leading-6 text-fg-muted" {...langProps(excerpt)}>
                                  {excerpt.value}
                                </p>
                              )}
                              {p.tags.length > 0 && (
                                <ul className="mt-2 flex flex-wrap gap-1.5 text-xs text-fg-subtle">
                                  {p.tags.map((tg) => (
                                    <li key={tg}>#{tg}</li>
                                  ))}
                                </ul>
                              )}
                            </div>
                            {p.cover_image_path && (
                              <MediaImage path={p.cover_image_path} alt={l(p, 'cover_alt', locale)} className="hidden h-24 w-32 shrink-0 rounded-lg border border-line @lg:block" />
                            )}
                          </article>
                        </li>
                      );
                    })}
                  </ul>
                );
              })()}
            </div>
          )
        }
      </QueryView>
    </AppPage>
  );
}
