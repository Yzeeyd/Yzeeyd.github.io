import { useMemo, useState } from 'react';
import { Award, BadgeCheck, Star } from 'lucide-react';
import { useCertifications } from '@/data/public';
import { useI18n } from '@/i18n';
import { l, localize, langProps } from '@/lib/localize';
import { useDocumentMeta } from '@/lib/seo';
import { AppPage } from '@/components/AppPage';
import { MediaImage, T } from '@/components/ui/Content';
import { Badge, Chip, EmptyState, QueryView } from '@/components/ui/Primitives';
import { ExternalButton } from '@/components/ui/Button';

export default function CertificationsApp() {
  const { t, locale, formatDate } = useI18n();
  const query = useCertifications();
  const [issuer, setIssuer] = useState('');
  useDocumentMeta({ title: t('certs.title'), path: 'certifications' });
  const issuers = useMemo(() => [...new Set((query.data ?? []).map((c) => l(c, 'issuer', locale)).filter(Boolean))].sort(), [query.data, locale]);

  return (
    <AppPage title={t('certs.title')} wide>
      <QueryView query={query}>
        {(certs) =>
          certs.length === 0 ? (
            <EmptyState title={t('certs.empty')} icon={<Award className="h-7 w-7" aria-hidden="true" />} />
          ) : (
            <div className="flex flex-col gap-4">
              {issuers.length > 1 && (
                <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('certs.issuer')}>
                  <Chip active={!issuer} onClick={() => setIssuer('')}>
                    {t('certs.allIssuers')}
                  </Chip>
                  {issuers.map((i) => (
                    <Chip key={i} active={issuer === i} onClick={() => setIssuer(issuer === i ? '' : i)}>
                      {i}
                    </Chip>
                  ))}
                </div>
              )}
              <ul className="grid gap-4 @2xl:grid-cols-2 @4xl:grid-cols-3">
                {certs
                  .filter((c) => !issuer || l(c, 'issuer', locale) === issuer)
                  .map((c) => {
                    const name = localize(c, 'name', locale);
                    const expired = c.expires_on ? new Date(`${c.expires_on}T00:00:00Z`) < new Date() : false;
                    return (
                      <li key={c.id} className="flex flex-col overflow-hidden rounded-xl border border-line bg-surface">
                        {c.image_path ? (
                          <MediaImage path={c.image_path} alt={name.value} className="aspect-[16/10] w-full border-b border-line" imgClassName="object-contain p-3" />
                        ) : (
                          <div className="flex aspect-[16/10] items-center justify-center border-b border-line bg-surface-2" aria-hidden="true">
                            <Award className="h-10 w-10 text-signal" />
                          </div>
                        )}
                        <div className="flex flex-1 flex-col gap-2 p-4">
                          <div className="flex flex-wrap gap-1.5">
                            {c.featured && (
                              <Badge tone="signal">
                                <Star className="h-3 w-3" aria-hidden="true" />
                                {t('common.featured')}
                              </Badge>
                            )}
                            {expired && <Badge tone="danger">{t('certs.expires', { date: formatDate(c.expires_on) })}</Badge>}
                          </div>
                          <h3 className="font-display leading-snug font-semibold text-fg" {...langProps(name)}>
                            {name.value}
                          </h3>
                          <T row={c} field="issuer" as="p" className="text-sm text-fg-muted" />
                          <div className="text-xs text-fg-subtle">
                            {c.issued_on && <p>{t('certs.issued', { date: formatDate(c.issued_on) })}</p>}
                            {c.expires_on && !expired && <p>{t('certs.expires', { date: formatDate(c.expires_on) })}</p>}
                            {c.credential_id && (
                              <p className="mt-1 flex gap-1">
                                <span>{t('certs.credentialId')}:</span>
                                <span className="font-mono break-all" dir="ltr">
                                  {c.credential_id}
                                </span>
                              </p>
                            )}
                          </div>
                          <T row={c} field="description" as="p" className="line-clamp-3 text-sm text-fg-muted" />
                          {c.skills.length > 0 && (
                            <ul className="flex flex-wrap gap-1">
                              {c.skills.map((s) => (
                                <li key={s} className="rounded bg-surface-2 px-1.5 py-0.5 text-[0.68rem] text-fg-muted">
                                  {s}
                                </li>
                              ))}
                            </ul>
                          )}
                          {c.verification_url && (
                            <ExternalButton
                              href={c.verification_url}
                              size="sm"
                              className="mt-auto w-fit"
                              icon={<BadgeCheck className="h-4 w-4 text-accent" aria-hidden="true" />}
                              newTabLabel={t('common.externalLink')}
                            >
                              {t('certs.verify')}
                            </ExternalButton>
                          )}
                        </div>
                      </li>
                    );
                  })}
              </ul>
            </div>
          )
        }
      </QueryView>
    </AppPage>
  );
}
