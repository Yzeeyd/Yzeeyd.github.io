import { useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { useI18n } from '@/i18n';
import { Button } from '@/components/ui/Button';
import { isAllowedEmbed, type RunnerProps } from '../registry';

/**
 * Third-party embeds load only after explicit consent, only from hosts on
 * the admin-managed allow-list, only over https, inside a sandboxed iframe
 * with no referrer.
 */
export default function EmbedDemo({ demo, allowedEmbedHosts }: RunnerProps) {
  const { t, locale } = useI18n();
  const [consent, setConsent] = useState(false);
  if (!demo.embed_url) return null;
  const host = new URL(demo.embed_url).hostname;
  if (!isAllowedEmbed(demo.embed_url, allowedEmbedHosts)) {
    return (
      <p className="flex items-center gap-2 rounded-xl border border-danger/40 bg-danger-soft p-4 text-sm text-fg" role="alert">
        <ShieldAlert className="h-4 w-4 text-danger" aria-hidden="true" />
        {t('ai.embedBlocked', { host })}
      </p>
    );
  }
  if (!consent) {
    return (
      <div className="flex flex-col items-start gap-3 rounded-xl border border-line bg-surface-2 p-5">
        <p className="text-sm text-fg-muted">{t('ai.embedConsent', { host })}</p>
        <Button variant="primary" onClick={() => setConsent(true)}>
          {t('ai.embedLoad')}
        </Button>
      </div>
    );
  }
  return (
    <iframe
      src={demo.embed_url}
      title={demo[`title_${locale}`] || demo.title_en || demo.title_ar}
      sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
      referrerPolicy="no-referrer"
      loading="lazy"
      allow="clipboard-write"
      className="h-[70vh] min-h-[480px] w-full rounded-xl border border-line bg-white"
    />
  );
}
