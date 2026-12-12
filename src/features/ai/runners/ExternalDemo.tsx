import { ExternalLink } from 'lucide-react';
import { useI18n } from '@/i18n';
import { usePrefs } from '@/lib/prefs';
import { track } from '@/lib/analytics';
import { ExternalButton } from '@/components/ui/Button';
import type { RunnerProps } from '../registry';

export default function ExternalDemo({ demo }: RunnerProps) {
  const { t, locale } = useI18n();
  const { analyticsOptOut } = usePrefs();
  if (!demo.external_url) return null;
  const host = new URL(demo.external_url).hostname;
  return (
    <div className="flex flex-col items-start gap-3 rounded-xl border border-line bg-surface-2 p-5">
      <p className="text-sm text-fg-muted">{t('ai.externalNotice', { host })}</p>
      <ExternalButton
        href={demo.external_url}
        variant="primary"
        icon={<ExternalLink className="h-4 w-4" aria-hidden="true" />}
        newTabLabel={t('common.externalLink')}
        onClick={() => track('outbound', `/playground/${demo.slug}`, { optOut: analyticsOptOut, locale })}
      >
        {t('ai.openExternal')}
      </ExternalButton>
    </div>
  );
}
