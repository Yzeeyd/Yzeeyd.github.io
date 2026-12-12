import { useState } from 'react';
import { Check, Copy, Mail } from 'lucide-react';
import { useProfile } from '@/data/public';
import { useI18n } from '@/i18n';
import { useDocumentMeta } from '@/lib/seo';
import { AppPage } from '@/components/AppPage';
import { EmptyState, QueryView } from '@/components/ui/Primitives';
import { Button, buttonClass } from '@/components/ui/Button';
import { ProfileLinks, profileLinks } from '@/components/ProfileLinks';
import { T } from '@/components/ui/Content';

export default function ContactApp() {
  const { t } = useI18n();
  const query = useProfile();
  const [copied, setCopied] = useState(false);
  useDocumentMeta({ title: t('contact.title'), path: 'contact' });

  return (
    <AppPage title={t('contact.title')} subtitle={t('contact.intro')}>
      <QueryView query={query}>
        {(p) =>
          profileLinks(p).length === 0 ? (
            <EmptyState title={t('contact.noLinks')} />
          ) : (
            <div className="flex flex-col gap-6">
              <T row={p} field="availability" as="p" className="rounded-lg border border-accent/30 bg-accent-soft px-4 py-3 text-sm text-fg" />
              {p?.public_email && (
                <div className="flex flex-wrap items-center gap-2">
                  <a href={`mailto:${p.public_email}`} className={buttonClass('primary', 'lg')}>
                    <Mail className="h-4 w-4" aria-hidden="true" />
                    <span dir="ltr">{p.public_email}</span>
                  </a>
                  <Button
                    size="lg"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(p.public_email!);
                        setCopied(true);
                        window.setTimeout(() => setCopied(false), 2000);
                      } catch {
                        /* clipboard unavailable */
                      }
                    }}
                    icon={copied ? <Check className="h-4 w-4 text-accent" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
                    aria-live="polite"
                  >
                    {copied ? t('common.copied') : t('contact.copyEmail')}
                  </Button>
                </div>
              )}
              <ProfileLinks profile={p ? { ...p, public_email: null } : p} />
            </div>
          )
        }
      </QueryView>
    </AppPage>
  );
}
