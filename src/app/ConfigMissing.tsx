import { Settings2 } from 'lucide-react';
import { useI18n } from '@/i18n';

export function ConfigMissing() {
  const { t } = useI18n();
  return (
    <main className="dot-grid flex min-h-dvh items-center justify-center p-6">
      <div className="panel max-w-lg p-8 text-center shadow-window">
        <Settings2 className="mx-auto h-8 w-8 text-signal" aria-hidden="true" />
        <h1 className="mt-4 font-display text-xl font-semibold">{t('os.config.title')}</h1>
        <p className="mt-2 text-sm leading-6 text-fg-muted">{t('os.config.body')}</p>
      </div>
    </main>
  );
}
