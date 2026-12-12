import { Suspense } from 'react';
import { Link } from 'react-router';
import { ArrowLeft, FlaskConical, FolderGit2 } from 'lucide-react';
import type { AiDemo } from '@/types/content';
import { useI18n } from '@/i18n';
import { localize, langProps } from '@/lib/localize';
import { useDocumentMeta } from '@/lib/seo';
import { useSettings } from '@/data/public';
import { demoAvailability, getRunner, resolveModelUrl } from '@/features/ai/registry';
import { AppPage } from '@/components/AppPage';
import { TMarkdown } from '@/components/ui/Markdown';
import { Badge, LoadingState, SectionTitle } from '@/components/ui/Primitives';
import { ErrorBoundary } from '@/components/ErrorBoundary';

export function DemoBadges({ demo }: { demo: AiDemo }) {
  const { t } = useI18n();
  const runner = getRunner(demo.runner);
  const availability = demoAvailability(demo);
  return (
    <div className="flex flex-wrap gap-1.5">
      {runner ? <Badge tone={runner.kind === 'browser' ? 'accent' : 'info'}>{t(runner.badge)}</Badge> : <Badge tone="danger">{demo.runner}</Badge>}
      {!availability.ok && availability.reason === 'model-missing' && <Badge tone="signal">{t('ai.modelMissing')}</Badge>}
      {demo.featured && <Badge tone="signal">{t('common.featured')}</Badge>}
    </div>
  );
}

export function DemoView({ demo, preview = false, project }: { demo: AiDemo; preview?: boolean; project?: { slug: string; title: string } | null }) {
  const { t, locale } = useI18n();
  const { data: settings } = useSettings();
  const title = localize(demo, 'title', locale);
  const description = localize(demo, 'description', locale);
  const runner = getRunner(demo.runner);
  const availability = demoAvailability(demo);
  useDocumentMeta(preview ? { title: title.value, noindex: true } : { title: title.value, description: description.value, path: `playground/${demo.slug}` });

  return (
    <AppPage>
      <div className="flex flex-col gap-6">
        {!preview && (
          <Link to="/playground" className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-fg-muted hover:text-fg">
            <ArrowLeft className="h-3.5 w-3.5 rtl:-scale-x-100" aria-hidden="true" />
            {t('ai.playground.title')}
          </Link>
        )}
        <header className="flex flex-col gap-2">
          <DemoBadges demo={demo} />
          <h1 className="font-display text-2xl font-semibold tracking-tight" {...langProps(title)}>
            {title.value}
          </h1>
          {description.value && (
            <p className="text-sm leading-6 text-fg-muted" {...langProps(description)}>
              {description.value}
            </p>
          )}
          {project && (
            <Link to={`/projects/${project.slug}`} className="inline-flex w-fit items-center gap-1.5 text-sm text-accent hover:underline">
              <FolderGit2 className="h-4 w-4" aria-hidden="true" />
              {t('ai.relatedProject')}: {project.title}
            </Link>
          )}
        </header>

        <section aria-label={title.value} className="rounded-2xl border border-line bg-surface p-4 @lg:p-6">
          {!runner || availability.ok === false ? (
            <div className="flex items-start gap-3 rounded-xl bg-surface-2 p-4">
              <FlaskConical className="mt-0.5 h-5 w-5 shrink-0 text-signal" aria-hidden="true" />
              <div>
                <p className="font-medium text-fg">
                  {!runner
                    ? t('ai.runner.unsupported')
                    : !availability.ok && availability.reason === 'model-missing'
                      ? t('ai.modelMissing')
                      : t('ai.unavailable')}
                </p>
                {runner && !availability.ok && availability.reason === 'model-missing' && <p className="mt-1 text-sm text-fg-muted">{t('ai.modelMissingBody')}</p>}
              </div>
            </div>
          ) : (
            <ErrorBoundary resetKey={demo.id}>
              <Suspense fallback={<LoadingState label={t('ai.loadingRuntime')} />}>
                <runner.Component demo={demo} modelUrl={resolveModelUrl(demo)} allowedEmbedHosts={settings?.embed_allowed_hosts ?? []} />
              </Suspense>
            </ErrorBoundary>
          )}
        </section>

        {(demo.model_card_en || demo.model_card_ar) && (
          <section aria-labelledby="model-card-title">
            <SectionTitle id="model-card-title" className="mb-3">
              {t('ai.modelCard')}
            </SectionTitle>
            <TMarkdown row={demo} field="model_card" className="rounded-xl border border-line bg-surface-2/50 p-4 text-sm" />
          </section>
        )}
      </div>
    </AppPage>
  );
}
