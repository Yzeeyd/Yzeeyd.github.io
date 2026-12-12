import { useParams } from 'react-router';
import { FolderGit2 } from 'lucide-react';
import { useProject } from '@/data/public';
import { useI18n } from '@/i18n';
import { AppPage } from '@/components/AppPage';
import { EmptyState, QueryView } from '@/components/ui/Primitives';
import { ButtonLink } from '@/components/ui/Button';
import { ProjectView } from './ProjectView';

export default function ProjectDetailApp() {
  const { slug = '' } = useParams();
  const { t } = useI18n();
  const query = useProject(slug);
  return (
    <QueryView query={query} className="m-6">
      {(detail) =>
        detail ? (
          <ProjectView detail={detail} />
        ) : (
          <AppPage>
            <EmptyState title={t('projects.notFound')} icon={<FolderGit2 className="h-7 w-7" aria-hidden="true" />}>
              <ButtonLink to="/projects" size="sm" className="mt-2">
                {t('projects.backToAll')}
              </ButtonLink>
            </EmptyState>
          </AppPage>
        )
      }
    </QueryView>
  );
}
