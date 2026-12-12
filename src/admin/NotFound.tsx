import { useI18n } from '@/i18n';
import { ButtonLink } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/Primitives';

export default function NotFound() {
  const { t } = useI18n();
  return (
    <div className="p-6">
      <EmptyState title={t('app.notFound')}>
        <ButtonLink to="/admin" variant="secondary" className="mt-3">
          {t('admin.dashboard')}
        </ButtonLink>
      </EmptyState>
    </div>
  );
}
