import { Link } from 'react-router';
import { ArrowUpRight, BriefcaseBusiness, Download, FolderGit2, SquareTerminal } from 'lucide-react';
import { useCertifications, useDemos, usePosts, useProfile, useProjects, useSettings } from '@/data/public';
import { useI18n } from '@/i18n';
import { localize, langProps, l } from '@/lib/localize';
import { cn } from '@/lib/utils';
import { useCv } from '@/hooks/useCv';
import { ButtonLink, buttonClass } from '@/components/ui/Button';
import { MediaImage, T } from '@/components/ui/Content';
import { Skeleton } from '@/components/ui/Primitives';
import { APPS } from './apps';
import { useOs } from './OsContext';

export function DesktopIcons() {
  const { t } = useI18n();
  const os = useOs();
  return (
    <nav aria-label={t('os.desktop')} className="relative z-[1] w-fit p-4">
      <ul className="grid grid-flow-col grid-rows-[repeat(auto-fill,100px)] gap-1" style={{ maxHeight: 'calc(100dvh - 160px)' }}>
        {APPS.filter((a) => a.desktop).map((app) => {
          const Icon = app.icon;
          return (
            <li key={app.id}>
              <button
                type="button"
                onClick={() => os.launch(app.id)}
                className="group flex h-full w-[88px] flex-col items-center gap-1.5 rounded-xl p-2 text-center hover:bg-surface/70 focus-visible:bg-surface/70"
              >
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-line bg-surface shadow-sm transition-transform group-hover:-translate-y-0.5">
                  <Icon className={cn('h-6 w-6', app.tile)} aria-hidden="true" />
                </span>
                <span className="line-clamp-2 text-[0.72rem] leading-tight font-medium text-fg">{t(app.title)}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function WelcomeWidget() {
  const { t, locale } = useI18n();
  const profile = useProfile();
  const settings = useSettings();
  const cv = useCv();
  const p = profile.data;
  const name = localize(p, 'full_name', locale);
  const tagline = localize(settings.data, 'tagline', locale);

  return (
    <section aria-labelledby="welcome-title" className="panel w-full max-w-xl p-6 shadow-window">
      <p className="label-mono">
        {t('desktop.welcome')} {l(settings.data, 'site_name', locale)}
      </p>
      <div className="mt-4 flex items-start gap-4">
        {p?.avatar_path && <MediaImage path={p.avatar_path} alt={name.value} className="h-16 w-16 shrink-0 rounded-2xl border border-line" eager />}
        <div className="min-w-0">
          {profile.isPending ? (
            <>
              <Skeleton className="h-7 w-56" />
              <Skeleton className="mt-2 h-4 w-72" />
            </>
          ) : (
            <>
              <h1 id="welcome-title" className="font-display text-2xl font-semibold tracking-tight text-fg sm:text-3xl" {...langProps(name)}>
                {name.value}
              </h1>
              <T row={p} field="headline" as="p" className="mt-1 text-sm text-fg-muted" />
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-fg-subtle">
                <T row={p} field="location" as="span" className="inline-flex items-center gap-1" fallback={null} />
                {p?.open_to_work && (
                  <span className="inline-flex items-center gap-1.5 text-accent">
                    <span className="h-1.5 w-1.5 animate-pulse-dot rounded-full bg-accent" aria-hidden="true" />
                    {t('desktop.openToWork')}
                  </span>
                )}
              </div>
            </>
          )}
        </div>
      </div>
      {tagline.value && (
        <p className="mt-4 text-sm leading-6 text-fg-muted" {...langProps(tagline)}>
          {tagline.value}
        </p>
      )}
      <div className="mt-5 flex flex-wrap gap-2">
        <ButtonLink to="/projects" variant="primary" icon={<FolderGit2 className="h-4 w-4" aria-hidden="true" />}>
          {t('desktop.viewProjects')}
        </ButtonLink>
        {cv.url && (
          <a href={cv.url} download onClick={cv.onDownload} className={buttonClass('secondary')} target="_blank" rel="noopener">
            <Download className="h-4 w-4" aria-hidden="true" />
            {t('desktop.downloadCv')}
          </a>
        )}
        <ButtonLink to="/terminal" variant="ghost" icon={<SquareTerminal className="h-4 w-4" aria-hidden="true" />}>
          {t('desktop.openTerminal')}
        </ButtonLink>
      </div>
      <Link
        to="/recruiter"
        className="mt-4 flex items-center justify-between gap-3 rounded-lg border border-dashed border-line-strong px-3 py-2 text-sm text-fg-muted hover:border-accent hover:text-fg"
      >
        <span className="inline-flex items-center gap-2">
          <BriefcaseBusiness className="h-4 w-4 text-accent" aria-hidden="true" />
          {t('desktop.recruiterCta')}
        </span>
        <ArrowUpRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
      </Link>
    </section>
  );
}

export function SystemMonitor() {
  const { t, formatNumber } = useI18n();
  const projects = useProjects();
  const certs = useCertifications();
  const posts = usePosts();
  const demos = useDemos();
  const anyError = projects.isError || certs.isError || posts.isError || demos.isError;
  const stats = [
    { key: 'desktop.stats.projects', q: projects, to: '/projects' },
    { key: 'desktop.stats.certifications', q: certs, to: '/certifications' },
    { key: 'desktop.stats.posts', q: posts, to: '/blog' },
    { key: 'desktop.stats.demos', q: demos, to: '/playground' },
  ] as const;

  return (
    <section aria-labelledby="sysmon-title" className="panel w-full p-4 shadow-window">
      <div className="flex items-center justify-between">
        <h2 id="sysmon-title" className="label-mono">
          {t('desktop.stats')}
        </h2>
        <span className={cn('inline-flex items-center gap-1.5 text-[0.7rem]', anyError ? 'text-danger' : 'text-accent')}>
          <span className={cn('h-1.5 w-1.5 rounded-full', anyError ? 'bg-danger' : 'animate-pulse-dot bg-accent')} aria-hidden="true" />
          {t(anyError ? 'os.status.offline' : 'os.status.online')}
        </span>
      </div>
      <ul className="mt-3 grid grid-cols-2 gap-2">
        {stats.map((s) => (
          <li key={s.key}>
            <Link to={s.to} className="block rounded-lg border border-line bg-surface-2 px-3 py-2 hover:border-line-strong">
              <span className="block text-[0.7rem] text-fg-subtle">{t(s.key)}</span>
              <span className="block font-mono text-xl font-semibold text-fg tabular-nums">
                {s.q.isPending ? '…' : s.q.isError ? '—' : formatNumber(s.q.data?.length ?? 0)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function LatestWidget() {
  const { t, locale, formatDate } = useI18n();
  const projects = useProjects();
  const posts = usePosts();
  const featured = projects.data?.find((p) => p.featured) ?? projects.data?.[0];
  const latestPost = posts.data?.[0];
  if (!featured && !latestPost) return null;
  return (
    <section aria-labelledby="latest-title" className="panel w-full p-4 shadow-window">
      <h2 id="latest-title" className="label-mono">
        {t('desktop.latest')}
      </h2>
      <ul className="mt-3 flex flex-col gap-2">
        {featured && (
          <li>
            <Link to={`/projects/${featured.slug}`} className="flex gap-3 rounded-lg p-1.5 hover:bg-surface-2">
              <MediaImage path={featured.cover_image_path} alt="" className="h-12 w-16 shrink-0 rounded-md border border-line" />
              <span className="min-w-0">
                <span className="block text-[0.7rem] text-signal">{t('desktop.featured')}</span>
                <span className="block truncate text-sm font-medium text-fg">{l(featured, 'title', locale)}</span>
              </span>
            </Link>
          </li>
        )}
        {latestPost && (
          <li>
            <Link to={`/blog/${latestPost.slug}`} className="block rounded-lg p-1.5 hover:bg-surface-2">
              <span className="block text-[0.7rem] text-fg-subtle">{formatDate(latestPost.published_at)}</span>
              <span className="block truncate text-sm font-medium text-fg">{l(latestPost, 'title', locale)}</span>
            </Link>
          </li>
        )}
      </ul>
    </section>
  );
}

