import { useParams } from 'react-router';
import { Newspaper } from 'lucide-react';
import { usePost } from '@/data/public';
import { useI18n } from '@/i18n';
import { AppPage } from '@/components/AppPage';
import { EmptyState, QueryView } from '@/components/ui/Primitives';
import { ButtonLink } from '@/components/ui/Button';
import { PostView } from './PostView';

export default function PostApp() {
  const { slug = '' } = useParams();
  const { t } = useI18n();
  const query = usePost(slug);
  return (
    <QueryView query={query} className="m-6">
      {(post) =>
        post ? (
          <PostView post={post} />
        ) : (
          <AppPage>
            <EmptyState title={t('blog.notFound')} icon={<Newspaper className="h-7 w-7" aria-hidden="true" />}>
              <ButtonLink to="/blog" size="sm" className="mt-2">
                {t('blog.backToAll')}
              </ButtonLink>
            </EmptyState>
          </AppPage>
        )
      }
    </QueryView>
  );
}
