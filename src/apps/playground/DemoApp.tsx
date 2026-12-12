import { useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { BrainCircuit } from 'lucide-react';
import { useDemo } from '@/data/public';
import { getSupabase } from '@/lib/supabase';
import { useI18n } from '@/i18n';
import { l } from '@/lib/localize';
import { AppPage } from '@/components/AppPage';
import { EmptyState, QueryView } from '@/components/ui/Primitives';
import { ButtonLink } from '@/components/ui/Button';
import { DemoView } from './DemoView';

export default function DemoApp() {
  const { slug = '' } = useParams();
  const { t, locale } = useI18n();
  const query = useDemo(slug);
  const projectId = query.data?.project_id ?? null;
  const project = useQuery({
    queryKey: ['public', 'project-ref', projectId],
    enabled: !!projectId,
    queryFn: async () => {
      const { data } = await getSupabase()
        .from('projects')
        .select('slug,title_en,title_ar')
        .eq('id', projectId!)
        .eq('status', 'published')
        .lte('published_at', new Date().toISOString())
        .maybeSingle();
      return data;
    },
  });

  return (
    <QueryView query={query} className="m-6">
      {(demo) =>
        demo ? (
          <DemoView demo={demo} project={project.data ? { slug: project.data.slug, title: l(project.data, 'title', locale) } : null} />
        ) : (
          <AppPage>
            <EmptyState title={t('ai.empty')} icon={<BrainCircuit className="h-7 w-7" aria-hidden="true" />}>
              <ButtonLink to="/playground" size="sm" className="mt-2">
                {t('ai.playground.title')}
              </ButtonLink>
            </EmptyState>
          </AppPage>
        )
      }
    </QueryView>
  );
}
