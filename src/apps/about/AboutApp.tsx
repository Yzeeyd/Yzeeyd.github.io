import { Download } from 'lucide-react';
import { useEducation, useProfile } from '@/data/public';
import { useI18n } from '@/i18n';
import { localize, langProps } from '@/lib/localize';
import { useDocumentMeta } from '@/lib/seo';
import { useCv } from '@/hooks/useCv';
import { AppPage } from '@/components/AppPage';
import { MediaImage, T } from '@/components/ui/Content';
import { TMarkdown } from '@/components/ui/Markdown';
import { QueryView, SectionTitle, Badge } from '@/components/ui/Primitives';
import { buttonClass } from '@/components/ui/Button';
import { ProfileLinks, profileLinks } from '@/components/ProfileLinks';
import { EducationList } from '@/apps/career/EducationList';

export default function AboutApp() {
  const { t, locale } = useI18n();
  const profileQ = useProfile();
  const education = useEducation();
  const cv = useCv();
  const name = localize(profileQ.data, 'full_name', locale);
  useDocumentMeta({ title: name.value || t('about.title'), path: 'about', description: localize(profileQ.data, 'headline', locale).value });

  return (
    <AppPage>
      <QueryView query={profileQ}>
        {(p) => (
          <div className="flex flex-col gap-8">
            <header className="flex flex-col gap-4 @lg:flex-row @lg:items-center">
              {p?.avatar_path && <MediaImage path={p.avatar_path} alt={name.value} className="h-24 w-24 shrink-0 rounded-2xl border border-line" eager />}
              <div className="min-w-0">
                <h1 className="font-display text-2xl font-semibold tracking-tight @lg:text-3xl" {...langProps(name)}>
                  {name.value}
                </h1>
                <T row={p} field="headline" as="p" className="mt-1 text-fg-muted" />
                <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-fg-subtle">
                  <T
                    row={p}
                    field="location"
                    as="span"
                    className="inline-flex items-center gap-1"
                    fallback={null}
                  />
                  {p?.open_to_work && <Badge tone="accent">{t('desktop.openToWork')}</Badge>}
                </div>
                <T row={p} field="availability" as="p" className="mt-2 text-sm text-fg" />
              </div>
            </header>

            <TMarkdown row={p} field="bio" />

            {profileLinks(p).length > 0 && (
              <section aria-labelledby="links-title">
                <SectionTitle id="links-title" className="mb-3 text-base">
                  {t('about.links')}
                </SectionTitle>
                <ProfileLinks profile={p} />
              </section>
            )}

            <section aria-labelledby="cv-title">
              <SectionTitle id="cv-title" className="mb-3 text-base">
                {t('about.cv')}
              </SectionTitle>
              {cv.urlEn || cv.urlAr ? (
                <div className="flex flex-wrap gap-2">
                  {cv.urlEn && (
                    <a href={cv.urlEn} onClick={cv.onDownload} target="_blank" rel="noopener" className={buttonClass('primary')} hrefLang="en">
                      <Download className="h-4 w-4" aria-hidden="true" />
                      {t('about.cvEn')}
                    </a>
                  )}
                  {cv.urlAr && (
                    <a href={cv.urlAr} onClick={cv.onDownload} target="_blank" rel="noopener" className={buttonClass('secondary')} hrefLang="ar">
                      <Download className="h-4 w-4" aria-hidden="true" />
                      {t('about.cvAr')}
                    </a>
                  )}
                </div>
              ) : (
                <p className="text-sm text-fg-muted">{t('about.noCv')}</p>
              )}
            </section>

            {education.data && education.data.length > 0 && (
              <section aria-labelledby="edu-title">
                <SectionTitle id="edu-title" className="mb-3 text-base">
                  {t('about.education')}
                </SectionTitle>
                <EducationList items={education.data} />
              </section>
            )}
          </div>
        )}
      </QueryView>
    </AppPage>
  );
}
