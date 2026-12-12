import { useState } from 'react';
import { Link } from 'react-router';
import { ArrowLeft, BrainCircuit, CalendarRange, ExternalLink, FileText, Star, UserRound } from 'lucide-react';
import { GithubIcon } from '@/components/icons/BrandIcons';
import type { ProjectDetail } from '@/data/public';
import type { ProjectMedia } from '@/types/content';
import { parseMetrics } from '@/types/content';
import { useI18n } from '@/i18n';
import { l, langProps, localize } from '@/lib/localize';
import { mediaUrl } from '@/lib/supabase';
import { markdownToText } from '@/lib/markdown';
import { useDocumentMeta } from '@/lib/seo';
import { formatBytes } from '@/lib/utils';
import { AppPage } from '@/components/AppPage';
import { FallbackNotice, MediaImage } from '@/components/ui/Content';
import { TMarkdown } from '@/components/ui/Markdown';
import { Badge, SectionTitle } from '@/components/ui/Primitives';
import { ExternalButton } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';

/**
 * Presentational project page. Used by the public route and by the admin
 * preview (which passes draft data), so both render identically.
 */
export function ProjectView({ detail, preview = false }: { detail: ProjectDetail; preview?: boolean }) {
  const { t, locale, formatDate } = useI18n();
  const { project, media, demos } = detail;
  const title = localize(project, 'title', locale);
  const summary = localize(project, 'summary', locale);
  const description = localize(project, 'description', locale);
  const role = localize(project, 'role', locale);
  const metrics = parseMetrics(project.metrics);
  const gallery = media.filter((m) => (m.kind === 'image' || m.kind === 'diagram') && m.storage_path);
  const files = media.filter((m) => !(m.kind === 'image' || m.kind === 'diagram') || !m.storage_path);
  const [lightbox, setLightbox] = useState<ProjectMedia | null>(null);

  useDocumentMeta(
    preview
      ? { title: title.value, noindex: true }
      : {
          title: title.value,
          description: summary.value || markdownToText(description.value, 200),
          image: mediaUrl(project.cover_image_path),
          path: `projects/${project.slug}`,
          type: 'article',
        },
  );

  const timeline =
    project.started_on || project.completed_on
      ? `${formatDate(project.started_on, 'month') || '…'} – ${project.completed_on ? formatDate(project.completed_on, 'month') : t('common.present')}`
      : '';

  return (
    <AppPage wide>
      <article className="flex flex-col gap-8">
        <header className="flex flex-col gap-4">
          {!preview && (
            <Link to="/projects" className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-fg-muted hover:text-fg">
              <ArrowLeft className="h-3.5 w-3.5 rtl:-scale-x-100" aria-hidden="true" />
              {t('projects.backToAll')}
            </Link>
          )}
          <div className="flex flex-wrap items-center gap-1.5">
            {project.featured && (
              <Badge tone="signal">
                <Star className="h-3 w-3" aria-hidden="true" />
                {t('common.featured')}
              </Badge>
            )}
            {project.category && <Badge>{project.category}</Badge>}
          </div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-fg @2xl:text-3xl" {...langProps(title)}>
            {title.value}
          </h1>
          {summary.value && (
            <p className="max-w-3xl text-base leading-7 text-fg-muted" {...langProps(summary)}>
              {summary.value}
            </p>
          )}
          {(title.isFallback || description.isFallback) && <FallbackNotice lang={title.isFallback ? title.lang : description.lang} />}
          <dl className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
            {role.value && (
              <div>
                <dt className="sr-only">{t('projects.role')}</dt>
                <dd className="flex items-center gap-2 text-fg">
                  <UserRound className="h-4 w-4 text-fg-subtle" aria-hidden="true" />
                  <span {...langProps(role)}>{role.value}</span>
                </dd>
              </div>
            )}
            {timeline && (
              <div>
                <dt className="sr-only">{t('projects.timeline')}</dt>
                <dd className="flex items-center gap-2 text-fg">
                  <CalendarRange className="h-4 w-4 text-fg-subtle" aria-hidden="true" />
                  {timeline}
                </dd>
              </div>
            )}
          </dl>
          <div className="flex flex-wrap gap-2">
            {project.github_url && (
              <ExternalButton href={project.github_url} variant="primary" icon={<GithubIcon className="h-4 w-4" aria-hidden="true" />} newTabLabel={t('common.externalLink')}>
                {t('projects.github')}
              </ExternalButton>
            )}
            {project.demo_url && (
              <ExternalButton href={project.demo_url} icon={<ExternalLink className="h-4 w-4" aria-hidden="true" />} newTabLabel={t('common.externalLink')}>
                {t('projects.demo')}
              </ExternalButton>
            )}
            {demos.map((d) => (
              <Link
                key={d.id}
                to={`/playground/${d.slug}`}
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-accent/40 bg-accent-soft px-4 text-sm font-medium text-accent hover:border-accent"
              >
                <BrainCircuit className="h-4 w-4" aria-hidden="true" />
                {t('projects.relatedDemo')}: {l(d, 'title', locale)}
              </Link>
            ))}
          </div>
        </header>

        {project.cover_image_path && (
          <MediaImage
            path={project.cover_image_path}
            alt={l(project, 'cover_alt', locale) || title.value}
            className="aspect-[16/8] w-full rounded-xl border border-line"
            eager
          />
        )}

        {project.technologies.length > 0 && (
          <section aria-labelledby="stack-title">
            <SectionTitle id="stack-title" as="h2" className="mb-3 text-base">
              {t('projects.stack')}
            </SectionTitle>
            <ul className="flex flex-wrap gap-1.5">
              {project.technologies.map((tech) => (
                <li key={tech} className="rounded-md border border-line bg-surface-2 px-2 py-1 font-mono text-xs text-fg" dir="ltr">
                  {tech}
                </li>
              ))}
            </ul>
          </section>
        )}

        {description.value && (
          <section aria-labelledby="overview-title">
            <SectionTitle id="overview-title" className="mb-3">
              {t('projects.overview')}
            </SectionTitle>
            <TMarkdown row={project} field="description" />
          </section>
        )}

        {(project.architecture_image_path || project.architecture_en || project.architecture_ar) && (
          <section aria-labelledby="arch-title" className="flex flex-col gap-4">
            <SectionTitle id="arch-title">{t('projects.architecture')}</SectionTitle>
            {project.architecture_image_path && (
              <a href={mediaUrl(project.architecture_image_path) ?? '#'} target="_blank" rel="noopener noreferrer" className="block">
                <MediaImage
                  path={project.architecture_image_path}
                  alt={`${t('projects.architecture')} — ${title.value}`}
                  className="w-full rounded-xl border border-line bg-white"
                  imgClassName="object-contain"
                />
              </a>
            )}
            <TMarkdown row={project} field="architecture" />
          </section>
        )}

        {(metrics.length > 0 || project.results_en || project.results_ar) && (
          <section aria-labelledby="results-title" className="flex flex-col gap-4">
            <SectionTitle id="results-title">{t('projects.results.title')}</SectionTitle>
            {metrics.length > 0 && (
              <figure className="flex flex-col gap-2">
                <ul className="grid gap-3 @lg:grid-cols-2 @3xl:grid-cols-3">
                  {metrics.map((m, i) => {
                    const label = localize(m, 'label', locale);
                    const note = localize(m, 'note', locale);
                    return (
                      <li key={i} className="rounded-xl border border-line bg-surface-2 p-4">
                        <p className="font-mono text-2xl font-semibold text-fg" dir="ltr">
                          {m.value}
                        </p>
                        {label.value && (
                          <p className="mt-1 text-sm font-medium text-fg" {...langProps(label)}>
                            {label.value}
                          </p>
                        )}
                        {note.value && (
                          <p className="mt-1 text-xs text-fg-muted" {...langProps(note)}>
                            {note.value}
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ul>
                <figcaption className="text-xs text-fg-subtle">{t('projects.metricsNote')}</figcaption>
              </figure>
            )}
            <TMarkdown row={project} field="results" />
          </section>
        )}

        {gallery.length > 0 && (
          <section aria-labelledby="gallery-title">
            <SectionTitle id="gallery-title" className="mb-3">
              {t('projects.gallery')}
            </SectionTitle>
            <ul className="grid grid-cols-2 gap-3 @3xl:grid-cols-3">
              {gallery.map((m) => {
                const alt = l(m, 'alt', locale) || l(m, 'title', locale) || title.value;
                return (
                  <li key={m.id}>
                    <button type="button" onClick={() => setLightbox(m)} className="block w-full overflow-hidden rounded-lg border border-line text-start">
                      <MediaImage path={m.storage_path} alt={alt} className="aspect-[4/3] w-full" />
                      {l(m, 'title', locale) && <span className="block truncate px-2 py-1.5 text-xs text-fg-muted">{l(m, 'title', locale)}</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {files.length > 0 && (
          <section aria-labelledby="docs-title">
            <SectionTitle id="docs-title" className="mb-3">
              {t('projects.documents')}
            </SectionTitle>
            <ul className="flex flex-col gap-2">
              {files.map((m) => {
                const href = m.storage_path ? mediaUrl(m.storage_path) : m.external_url;
                if (!href) return null;
                const name = l(m, 'title', locale) || m.storage_path?.split('/').pop() || href;
                return (
                  <li key={m.id}>
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-3 rounded-lg border border-line bg-surface px-3 py-2.5 text-sm hover:border-line-strong"
                    >
                      <FileText className="h-4 w-4 text-fg-subtle" aria-hidden="true" />
                      <span className="flex-1 truncate text-fg">{name}</span>
                      {m.size_bytes ? <span className="text-xs text-fg-subtle">{formatBytes(m.size_bytes)}</span> : null}
                      <span className="sr-only">({t('common.externalLink')})</span>
                    </a>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </article>

      <Dialog open={!!lightbox} onClose={() => setLightbox(null)} title={lightbox ? l(lightbox, 'title', locale) || title.value : ''} className="max-w-4xl">
        {lightbox && (
          <div className="p-3">
            <img
              src={mediaUrl(lightbox.storage_path) ?? ''}
              alt={l(lightbox, 'alt', locale) || l(lightbox, 'title', locale) || title.value}
              className="max-h-[75vh] w-full rounded-lg object-contain"
            />
          </div>
        )}
      </Dialog>
    </AppPage>
  );
}
