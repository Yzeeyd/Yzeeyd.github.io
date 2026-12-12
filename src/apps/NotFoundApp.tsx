import { useLocation } from 'react-router';
import { Ghost } from 'lucide-react';
import { useI18n } from '@/i18n';
import { useDocumentMeta } from '@/lib/seo';
import { AppPage } from '@/components/AppPage';
import { EmptyState } from '@/components/ui/Primitives';
import { ButtonLink } from '@/components/ui/Button';

export default function NotFoundApp() {
  const { t } = useI18n();
  const { pathname } = useLocation();
  useDocumentMeta({ title: t('os.notFound.title'), noindex: true });
  return (
    <AppPage>
      <EmptyState title={t('os.notFound.title')} icon={<Ghost className="h-8 w-8" aria-hidden="true" />}>
        {/* U+2068/U+2069 isolate the (LTR) path inside Arabic text */}
        <p>{t('os.notFound.body', { path: `\u2068${pathname}\u2069` })}</p>
        <ButtonLink to="/" size="sm" className="mt-3">
          {t('os.notFound.home')}
        </ButtonLink>
      </EmptyState>
    </AppPage>
  );
}
