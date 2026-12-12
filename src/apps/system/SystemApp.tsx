import { Link } from 'react-router';
import { Lock, RotateCcw } from 'lucide-react';
import { GithubIcon } from '@/components/icons/BrandIcons';
import { useI18n } from '@/i18n';
import { usePrefs, type MotionPref, type ThemePref } from '@/lib/prefs';
import { env } from '@/lib/env';
import { useDocumentMeta } from '@/lib/seo';
import { AppPage } from '@/components/AppPage';
import { Segmented, Switch } from '@/components/ui/Form';
import { Button } from '@/components/ui/Button';
import { SectionTitle } from '@/components/ui/Primitives';
import { replayBoot } from '@/os/BootScreen';

export default function SystemApp() {
  const { t, locale, setLocale } = useI18n();
  const prefs = usePrefs();
  useDocumentMeta({ title: t('system.title'), path: 'system' });

  return (
    <AppPage title={t('system.title')}>
      <div className="flex flex-col gap-6">
        <section aria-labelledby="pref-lang" className="flex flex-col gap-2">
          <SectionTitle id="pref-lang" className="text-base">
            {t('system.language')}
          </SectionTitle>
          <Segmented
            label={t('system.language')}
            value={locale}
            onChange={setLocale}
            options={[
              { value: 'en', label: 'English' },
              { value: 'ar', label: <span lang="ar">العربية</span> },
            ]}
          />
        </section>
        <section aria-labelledby="pref-theme" className="flex flex-col gap-2">
          <SectionTitle id="pref-theme" className="text-base">
            {t('system.theme')}
          </SectionTitle>
          <Segmented<ThemePref>
            label={t('system.theme')}
            value={prefs.theme}
            onChange={prefs.setTheme}
            options={[
              { value: 'system', label: t('os.theme.system') },
              { value: 'light', label: t('os.theme.light') },
              { value: 'dark', label: t('os.theme.dark') },
            ]}
          />
        </section>
        <section aria-labelledby="pref-motion" className="flex flex-col gap-2">
          <SectionTitle id="pref-motion" className="text-base">
            {t('system.motion')}
          </SectionTitle>
          <Segmented<MotionPref>
            label={t('system.motion')}
            value={prefs.motion}
            onChange={prefs.setMotion}
            options={[
              { value: 'system', label: t('system.motion.system') },
              { value: 'reduce', label: t('system.motion.reduce') },
              { value: 'full', label: t('system.motion.full') },
            ]}
          />
          <p className="text-xs text-fg-subtle">{t('system.motionHelp')}</p>
        </section>
        <section aria-labelledby="pref-boot" className="flex flex-col gap-2">
          <SectionTitle id="pref-boot" className="text-base">
            {t('system.boot')}
          </SectionTitle>
          <Button size="sm" className="w-fit" onClick={replayBoot} icon={<RotateCcw className="h-4 w-4" aria-hidden="true" />}>
            {t('system.replayBoot')}
          </Button>
        </section>
        <section aria-labelledby="pref-privacy" className="flex flex-col gap-3">
          <SectionTitle id="pref-privacy" className="text-base">
            {t('system.privacy')}
          </SectionTitle>
          <p className="text-sm leading-6 text-fg-muted">{t('system.privacyBody')}</p>
          <Switch checked={prefs.analyticsOptOut} onChange={prefs.setAnalyticsOptOut} label={t('system.analyticsOptOut')} />
        </section>
        <section aria-labelledby="pref-about" className="flex flex-col gap-2 border-t border-line pt-5">
          <SectionTitle id="pref-about" className="text-base">
            {t('system.about')}
          </SectionTitle>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            <dt className="text-fg-subtle">{t('system.version')}</dt>
            <dd className="font-mono" dir="ltr">
              {env.version}
            </dd>
            <dt className="text-fg-subtle">{t('system.build')}</dt>
            <dd className="font-mono" dir="ltr">
              {env.buildCommit.slice(0, 7)} {env.buildTime && `· ${env.buildTime.slice(0, 10)}`}
            </dd>
          </dl>
          <p className="text-sm text-fg-muted">{t('system.stack')}</p>
          <div className="flex flex-wrap gap-3 text-sm">
            <a href="https://github.com/yzeeyd/yzeeyd.github.io" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-accent hover:underline">
              <GithubIcon className="h-4 w-4" aria-hidden="true" />
              {t('system.source')}
            </a>
            <Link to="/admin" className="inline-flex items-center gap-1.5 text-fg-subtle hover:text-fg">
              <Lock className="h-4 w-4" aria-hidden="true" />
              {t('admin.title')}
            </Link>
          </div>
        </section>
      </div>
    </AppPage>
  );
}
