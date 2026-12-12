import { Link } from 'react-router';
import { BrainCircuit, ScanEye } from 'lucide-react';
import { useDemos } from '@/data/public';
import { useI18n } from '@/i18n';
import { localize, langProps } from '@/lib/localize';
import { useDocumentMeta } from '@/lib/seo';
import { AppPage } from '@/components/AppPage';
import { EmptyState, QueryView } from '@/components/ui/Primitives';
import { DemoBadges } from './DemoView';

export default function PlaygroundApp() {
  const { t, locale } = useI18n();
  const query = useDemos();
  useDocumentMeta({ title: t('ai.playground.title'), path: 'playground', description: t('ai.playground.intro') });

  return (
    <AppPage title={t('ai.playground.title')} subtitle={t('ai.playground.intro')} wide>
      <QueryView query={query}>
        {(demos) => (
          <div className="flex flex-col gap-4">
            {demos.length === 0 ? (
              <EmptyState title={t('ai.empty')} icon={<BrainCircuit className="h-7 w-7" aria-hidden="true" />} />
            ) : (
              <ul className="grid gap-4 @2xl:grid-cols-2 @4xl:grid-cols-3">
                {demos.map((d) => {
                  const title = localize(d, 'title', locale);
                  const desc = localize(d, 'description', locale);
                  return (
                    <li key={d.id}>
                      <article className="relative flex h-full flex-col gap-2 rounded-xl border border-line bg-surface p-4 hover:border-line-strong">
                        <DemoBadges demo={d} />
                        <h3 className="font-display font-semibold text-fg" {...langProps(title)}>
                          <Link to={`/playground/${d.slug}`} className="after:absolute after:inset-0">
                            {title.value}
                          </Link>
                        </h3>
                        {desc.value && (
                          <p className="line-clamp-3 text-sm text-fg-muted" {...langProps(desc)}>
                            {desc.value}
                          </p>
                        )}
                      </article>
                    </li>
                  );
                })}
              </ul>
            )}
            <Link to="/vision" className="flex items-center gap-3 rounded-xl border border-dashed border-line-strong p-4 text-sm hover:border-accent">
              <ScanEye className="h-5 w-5 text-info" aria-hidden="true" />
              <span>
                <span className="block font-medium text-fg">{t('vision.title')}</span>
                <span className="block text-fg-muted">{t('vision.intro')}</span>
              </span>
            </Link>
          </div>
        )}
      </QueryView>
    </AppPage>
  );
}
