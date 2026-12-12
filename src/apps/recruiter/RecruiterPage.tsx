import { Link } from 'react-router';
import { ArrowLeft, BadgeCheck, Download, ExternalLink, Languages, MapPin, Moon, Printer, Sun } from 'lucide-react';
import { GithubIcon } from '@/components/icons/BrandIcons';
import {
  useCertifications,
  useEducation,
  useExperiences,
  useProfile,
  useProjects,
  useSettings,
  useSkills,
} from '@/data/public';
import { useI18n } from '@/i18n';
import { usePrefs } from '@/lib/prefs';
import { l, localize, langProps } from '@/lib/localize';
import { useDocumentMeta } from '@/lib/seo';
import { useCv } from '@/hooks/useCv';
import { T } from '@/components/ui/Content';
import { TMarkdown } from '@/components/ui/Markdown';
import { Badge, ErrorState, LoadingState } from '@/components/ui/Primitives';
import { Button, buttonClass } from '@/components/ui/Button';
import { ProfileLinks } from '@/components/ProfileLinks';
import { EducationList } from '@/apps/career/EducationList';
import { groupSkills } from '@/apps/career/CareerApp';

/**
 * Recruiter mode: a fast, single-column, print-friendly summary without
 * windows or animation. Everything is still loaded from the database.
 */
export default function RecruiterPage() {
  const { t, locale, toggleLocale, formatDate } = useI18n();
  const { resolvedTheme, toggleTheme } = usePrefs();
  const profileQ = useProfile();
  const settings = useSettings();
  const projects = useProjects();
  const skills = useSkills();
  const experiences = useExperiences();
  const education = useEducation();
  const certs = useCertifications();
  const cv = useCv();
  const p = profileQ.data;
  const name = localize(p, 'full_name', locale);
  useDocumentMeta({ title: `${t('recruiter.title')} — ${name.value}`, path: 'recruiter', description: l(p, 'headline', locale) }, [name.value]);

  const featuredProjects = (() => {
    const list = projects.data ?? [];
    const featured = list.filter((x) => x.featured);
    return (featured.length ? featured : list).slice(0, 6);
  })();
  const keySkills = (() => {
    const all = skills.data?.skills ?? [];
    const featured = all.filter((s) => s.featured);
    return featured.length ? featured : all;
  })();

  if (profileQ.isPending) return <LoadingState className="min-h-dvh" />;
  if (profileQ.isError) return <ErrorState error={profileQ.error} onRetry={() => void profileQ.refetch()} className="m-6" />;

  return (
    <div className="min-h-dvh bg-bg">
      <a href="#main" className="sr-only-focusable fixed start-2 top-2 z-50 rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-accent-fg">
        {t('common.skipToContent')}
      </a>
      <header className="no-print sticky top-0 z-40 border-b border-line bg-bg-elev/90 backdrop-blur-md">
        <div className="mx-auto flex h-12 max-w-4xl items-center gap-2 px-4">
          <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-medium text-fg-muted hover:text-fg">
            <ArrowLeft className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
            {t('recruiter.backToOs')}
          </Link>
          <div className="flex-1" />
          <button type="button" onClick={toggleLocale} className="flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-fg-muted hover:bg-surface-2" aria-label={t('os.toggleLanguage')}>
            <Languages className="h-4 w-4" aria-hidden="true" />
            {locale === 'en' ? 'عربي' : 'EN'}
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-fg-muted hover:bg-surface-2"
            aria-label={t('os.toggleTheme')}
          >
            {resolvedTheme === 'dark' ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
          </button>
          <Button size="sm" onClick={() => window.print()} icon={<Printer className="h-4 w-4" aria-hidden="true" />}>
            <span className="sr-only sm:not-sr-only">{t('recruiter.print')}</span>
          </Button>
        </div>
      </header>

      <main id="main" tabIndex={-1} className="mx-auto flex max-w-4xl flex-col gap-10 px-4 py-8 focus:outline-none">
        <section aria-labelledby="r-name" className="flex flex-col gap-3">
          <p className="label-mono">{t('recruiter.title')}</p>
          <h1 id="r-name" className="font-display text-3xl font-semibold tracking-tight sm:text-4xl" {...langProps(name)}>
            {name.value}
          </h1>
          <T row={p} field="headline" as="p" className="text-lg text-fg-muted" />
          <div className="flex flex-wrap items-center gap-3 text-sm text-fg-muted">
            {l(p, 'location', locale) && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-4 w-4" aria-hidden="true" />
                {l(p, 'location', locale)}
              </span>
            )}
            {p?.open_to_work && <Badge tone="accent">{t('desktop.openToWork')}</Badge>}
          </div>
          {l(p, 'availability', locale) && (
            <p className="text-sm">
              <span className="font-semibold">{t('recruiter.availability')}:</span> <T row={p} field="availability" />
            </p>
          )}
          <div className="no-print flex flex-wrap gap-2 pt-1">
            {cv.urlEn && (
              <a href={cv.urlEn} onClick={cv.onDownload} target="_blank" rel="noopener" className={buttonClass('primary')}>
                <Download className="h-4 w-4" aria-hidden="true" />
                {t('about.cvEn')}
              </a>
            )}
            {cv.urlAr && (
              <a href={cv.urlAr} onClick={cv.onDownload} target="_blank" rel="noopener" className={buttonClass('secondary')}>
                <Download className="h-4 w-4" aria-hidden="true" />
                {t('about.cvAr')}
              </a>
            )}
          </div>
          <ProfileLinks profile={p} variant="row" className="gap-x-5" />
        </section>

        {(l(settings.data, 'recruiter_note', locale) || l(p, 'bio', locale)) && (
          <section aria-labelledby="r-summary">
            <h2 id="r-summary" className="mb-3 border-b border-line pb-2 font-display text-lg font-semibold">
              {t('recruiter.summary')}
            </h2>
            {l(settings.data, 'recruiter_note', locale) ? <TMarkdown row={settings.data} field="recruiter_note" /> : <TMarkdown row={p} field="bio" />}
          </section>
        )}

        {keySkills.length > 0 && (
          <section aria-labelledby="r-skills">
            <h2 id="r-skills" className="mb-3 border-b border-line pb-2 font-display text-lg font-semibold">
              {t('recruiter.keySkills')}
            </h2>
            <dl className="flex flex-col gap-2 text-sm">
              {groupSkills(skills.data?.categories ?? [], keySkills).map((g) => (
                <div key={g.category?.id ?? 'other'} className="grid gap-1 sm:grid-cols-[12rem_1fr]">
                  <dt className="font-medium text-fg">{g.category ? l(g.category, 'name', locale) : t('career.uncategorized')}</dt>
                  <dd className="text-fg-muted">{g.skills.map((s) => l(s, 'name', locale)).join(' · ')}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        {featuredProjects.length > 0 && (
          <section aria-labelledby="r-projects">
            <h2 id="r-projects" className="mb-3 border-b border-line pb-2 font-display text-lg font-semibold">
              {t('recruiter.selectedProjects')}
            </h2>
            <ul className="flex flex-col gap-4">
              {featuredProjects.map((pr) => (
                <li key={pr.id} className="flex flex-col gap-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <Link to={`/projects/${pr.slug}`} className="font-semibold text-fg hover:text-accent">
                      {l(pr, 'title', locale)}
                    </Link>
                    <span className="flex gap-3 text-xs">
                      {pr.github_url && (
                        <a href={pr.github_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-fg-muted hover:text-accent">
                          <GithubIcon className="h-3.5 w-3.5" aria-hidden="true" />
                          GitHub
                        </a>
                      )}
                      {pr.demo_url && (
                        <a href={pr.demo_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-fg-muted hover:text-accent">
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                          {t('projects.demo')}
                        </a>
                      )}
                    </span>
                  </div>
                  <T row={pr} field="summary" as="p" className="text-sm text-fg-muted" />
                  {pr.technologies.length > 0 && (
                    <p className="font-mono text-xs text-fg-subtle" dir="ltr">
                      {pr.technologies.join(' · ')}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        {experiences.data && experiences.data.length > 0 && (
          <section aria-labelledby="r-exp">
            <h2 id="r-exp" className="mb-3 border-b border-line pb-2 font-display text-lg font-semibold">
              {t('recruiter.experience')}
            </h2>
            <ul className="flex flex-col gap-4">
              {experiences.data.map((e) => (
                <li key={e.id}>
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="font-semibold text-fg">
                      {l(e, 'role', locale)} · <span className="font-normal text-fg-muted">{l(e, 'organization', locale)}</span>
                    </p>
                    <p className="text-xs text-fg-subtle">
                      {formatDate(e.started_on, 'month')} – {e.ended_on ? formatDate(e.ended_on, 'month') : t('common.present')}
                    </p>
                  </div>
                  <TMarkdown row={e} field="description" className="mt-1 text-sm" />
                </li>
              ))}
            </ul>
          </section>
        )}

        {education.data && education.data.length > 0 && (
          <section aria-labelledby="r-edu">
            <h2 id="r-edu" className="mb-3 border-b border-line pb-2 font-display text-lg font-semibold">
              {t('recruiter.education')}
            </h2>
            <EducationList items={education.data} compact />
          </section>
        )}

        {certs.data && certs.data.length > 0 && (
          <section aria-labelledby="r-certs">
            <h2 id="r-certs" className="mb-3 border-b border-line pb-2 font-display text-lg font-semibold">
              {t('recruiter.certifications')}
            </h2>
            <ul className="flex flex-col gap-2 text-sm">
              {certs.data.map((c) => (
                <li key={c.id} className="flex flex-wrap items-baseline justify-between gap-2">
                  <span>
                    <span className="font-medium text-fg">{l(c, 'name', locale)}</span>
                    <span className="text-fg-muted"> · {l(c, 'issuer', locale)}</span>
                    {c.issued_on && <span className="text-fg-subtle"> · {formatDate(c.issued_on, 'month')}</span>}
                  </span>
                  {c.verification_url && (
                    <a href={c.verification_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-accent hover:underline">
                      <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      {t('certs.verify')}
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        <section aria-labelledby="r-contact" className="border-t border-line pt-6">
          <h2 id="r-contact" className="mb-3 font-display text-lg font-semibold">
            {t('recruiter.contact')}
          </h2>
          <ProfileLinks profile={p} />
        </section>
      </main>
    </div>
  );
}
