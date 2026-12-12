import { Link } from 'react-router';
import { ExternalLink, Star } from 'lucide-react';
import { GithubIcon } from '@/components/icons/BrandIcons';
import type { ProjectSummary } from '@/types/content';
import { useI18n } from '@/i18n';
import { localize, langProps, l } from '@/lib/localize';
import { cn } from '@/lib/utils';
import { MediaImage } from '@/components/ui/Content';
import { Badge } from '@/components/ui/Primitives';

export function ProjectCard({ project, layout = 'grid' }: { project: ProjectSummary; layout?: 'grid' | 'list' }) {
  const { t, locale, formatDate } = useI18n();
  const title = localize(project, 'title', locale);
  const summary = localize(project, 'summary', locale);
  const alt = l(project, 'cover_alt', locale) || title.value;
  const list = layout === 'list';

  return (
    <article
      className={cn(
        'group relative flex overflow-hidden rounded-xl border border-line bg-surface transition-colors hover:border-line-strong',
        list ? 'flex-row items-stretch' : 'flex-col',
      )}
    >
      <MediaImage
        path={project.cover_image_path}
        alt={alt}
        className={cn(list ? 'w-36 shrink-0 @lg:w-48' : 'aspect-[16/9] w-full', 'border-line', list ? 'border-e' : 'border-b')}
        imgClassName="transition-transform duration-300 group-hover:scale-[1.02]"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-2 p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {project.featured && (
            <Badge tone="signal">
              <Star className="h-3 w-3" aria-hidden="true" />
              {t('common.featured')}
            </Badge>
          )}
          {project.category && <Badge>{project.category}</Badge>}
          {project.completed_on && <span className="text-[0.7rem] text-fg-subtle">{formatDate(project.completed_on, 'month')}</span>}
        </div>
        <h3 className="font-display text-base leading-snug font-semibold text-fg" {...langProps(title)}>
          <Link to={`/projects/${project.slug}`} className="after:absolute after:inset-0 focus-visible:outline-none">
            {title.value}
          </Link>
        </h3>
        {summary.value && (
          <p className="line-clamp-3 text-sm leading-6 text-fg-muted" {...langProps(summary)}>
            {summary.value}
          </p>
        )}
        <div className="mt-auto flex items-end justify-between gap-2 pt-1">
          <ul className="flex flex-wrap gap-1" aria-label={t('projects.stack')}>
            {project.technologies.slice(0, 4).map((tech) => (
              <li key={tech} className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[0.68rem] text-fg-muted" dir="ltr">
                {tech}
              </li>
            ))}
            {project.technologies.length > 4 && <li className="px-1 text-[0.68rem] text-fg-subtle">+{project.technologies.length - 4}</li>}
          </ul>
          <div className="relative z-[1] flex shrink-0 gap-1">
            {project.github_url && (
              <a
                href={project.github_url}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-md p-1.5 text-fg-subtle hover:bg-surface-2 hover:text-fg"
                aria-label={`${t('projects.github')} — ${title.value} (${t('common.externalLink')})`}
              >
                <GithubIcon className="h-4 w-4" aria-hidden="true" />
              </a>
            )}
            {project.demo_url && (
              <a
                href={project.demo_url}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-md p-1.5 text-fg-subtle hover:bg-surface-2 hover:text-fg"
                aria-label={`${t('projects.demo')} — ${title.value} (${t('common.externalLink')})`}
              >
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
