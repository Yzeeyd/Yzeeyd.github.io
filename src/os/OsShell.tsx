import { useEffect, useLayoutEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { AnimatePresence } from 'framer-motion';
import { ArrowLeft, Home } from 'lucide-react';
import { useI18n } from '@/i18n';
import { useMediaQuery } from '@/lib/prefs';
import { useProfile, useSettings } from '@/data/public';
import { l } from '@/lib/localize';
import { setSiteName } from '@/lib/seo';
import { cn } from '@/lib/utils';
import { APPS, appForPath, getApp } from './apps';
import { OsProvider, useOs } from './OsContext';
import { OsWindow } from './Window';
import { TopBar } from './TopBar';
import { Dock } from './Dock';
import { NeuralBackground } from './NeuralBackground';
import { DesktopIcons, LatestWidget, SystemMonitor, WelcomeWidget } from './DesktopWidgets';
import { BootScreen } from './BootScreen';
import { CommandPalette } from './CommandPalette';
import { AppRoutes } from './AppRoutes';
import { topWindow } from './windowStore';
import { absoluteUrl, useDocumentMeta } from '@/lib/seo';

/** Desktop layout from 1024 px; below that a phone-style launcher. */
export function OsShell() {
  const desktopMode = useMediaQuery('(min-width: 1024px)');
  const { locale } = useI18n();
  const { data: settings } = useSettings();
  useEffect(() => {
    if (settings) setSiteName(l(settings, 'site_name', locale));
  }, [settings, locale]);

  return (
    <OsProvider desktopMode={desktopMode}>
      <BootScreen />
      {desktopMode ? <DesktopShell /> : <MobileShell />}
      <CommandPalette />
    </OsProvider>
  );
}

function SkipLink() {
  const { t } = useI18n();
  return (
    <a
      href="#main"
      className="sr-only-focusable fixed start-2 top-2 z-[3000] rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-accent-fg"
    >
      {t('common.skipToContent')}
    </a>
  );
}

function DesktopShell() {
  const os = useOs();
  const { t, locale } = useI18n();
  const areaRef = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const visible = os.state.windows.filter((w) => !w.minimized);
  const top = topWindow(os.state);

  useLayoutEffect(() => {
    const el = areaRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      if (entry) os.setArea({ w: entry.contentRect.width, h: entry.contentRect.height });
    });
    ro.observe(el);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);


  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <SkipLink />
      {location.pathname === '/' && <HomeMeta />}
      <TopBar />
      <main id="main" tabIndex={-1} className="dot-grid relative min-h-0 flex-1 overflow-hidden focus:outline-none">
        <NeuralBackground />
        <div className="absolute inset-0 flex">
          <DesktopIcons />
          <div className="pointer-events-none flex flex-1 items-start justify-center gap-5 overflow-y-auto p-6 pb-24 xl:items-center">
            <div className="pointer-events-auto flex w-full max-w-4xl flex-col gap-4 xl:flex-row xl:items-start">
              <div className="flex-1">
                <WelcomeWidget />
              </div>
              <div className="flex w-full flex-col gap-4 xl:w-72">
                <SystemMonitor />
                <LatestWidget />
              </div>
            </div>
          </div>
        </div>
        <div ref={areaRef} className="pointer-events-none absolute inset-x-2 top-2 bottom-[76px]" dir="ltr">
          <div className="pointer-events-auto" dir={locale === 'ar' ? 'rtl' : 'ltr'}>
            <AnimatePresence>
              {visible.map((w) => (
                <OsWindow key={w.id} win={w} focused={top?.id === w.id} constraintsRef={areaRef} />
              ))}
            </AnimatePresence>
          </div>
        </div>
        <p className="sr-only">{t('desktop.neuralHint')}</p>
        <Dock />
      </main>
    </div>
  );
}

function MobileShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const { t } = useI18n();
  const appId = appForPath(location.pathname);
  const app = appId ? getApp(appId) : null;
  const mainRef = useRef<HTMLElement>(null);

  // Scroll to top and move focus to content when the page changes.
  useEffect(() => {
    window.scrollTo(0, 0);
    if (app) mainRef.current?.focus({ preventScroll: true });
  }, [location.pathname, app]);

  const goBack = () => {
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (idx > 0) navigate(-1);
    else navigate(location.pathname.split('/').slice(0, -1).join('/') || '/');
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <SkipLink />
      <TopBar compact />
      {app ? (
        <>
          <div className="sticky top-0 z-[700] flex h-12 items-center gap-2 border-b border-line bg-bg-elev/90 px-2 backdrop-blur-md">
            <button
              type="button"
              onClick={goBack}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-fg-muted hover:bg-surface-2"
              aria-label={t('common.back')}
            >
              <ArrowLeft className="h-5 w-5 rtl:-scale-x-100" aria-hidden="true" />
            </button>
            <h1 className="flex flex-1 items-center gap-2 truncate text-sm font-semibold">
              <app.icon className={cn('h-4 w-4', app.tile)} aria-hidden="true" />
              {t(app.title)}
            </h1>
            <Link to="/" className="flex h-9 w-9 items-center justify-center rounded-lg text-fg-muted hover:bg-surface-2" aria-label={t('os.home')}>
              <Home className="h-5 w-5" aria-hidden="true" />
            </Link>
          </div>
          <main id="main" ref={mainRef} tabIndex={-1} className="flex-1 focus:outline-none">
            <AppRoutes location={location} />
          </main>
        </>
      ) : (
        <main id="main" tabIndex={-1} className="dot-grid flex-1 px-4 pt-4 pb-10 focus:outline-none">
          <HomeMeta />
          <MobileLauncher />
        </main>
      )}
    </div>
  );
}

/** Title/description/JSON-LD for the home page (built from DB content). */
function HomeMeta() {
  const { locale } = useI18n();
  const { data: settings } = useSettings();
  const { data: profile } = useProfile();
  const name = l(profile, 'full_name', locale);
  useDocumentMeta(
    {
      title: '',
      description: l(settings, 'seo_description', locale) || l(profile, 'headline', locale),
      path: '',
      type: 'profile',
      jsonLd: profile
        ? {
            '@context': 'https://schema.org',
            '@type': 'Person',
            name,
            jobTitle: l(profile, 'headline', locale) || undefined,
            url: absoluteUrl(''),
            sameAs: [profile.github_url, profile.linkedin_url, profile.website_url, profile.kaggle_url, profile.huggingface_url, profile.scholar_url].filter(Boolean),
          }
        : null,
    },
    [profile, settings, locale],
  );
  return null;
}

function MobileLauncher() {
  const { t } = useI18n();
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-5">
      <WelcomeWidget />
      <nav aria-label={t('os.group.apps')}>
        <ul className="grid grid-cols-4 gap-x-2 gap-y-4 sm:grid-cols-5">
          {APPS.map((app) => (
            <li key={app.id}>
              <Link to={app.path} className="flex flex-col items-center gap-1.5 rounded-xl p-1 text-center">
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-line bg-surface shadow-sm">
                  <app.icon className={cn('h-6 w-6', app.tile)} aria-hidden="true" />
                </span>
                <span className="line-clamp-2 text-[0.7rem] leading-tight font-medium text-fg">{t(app.title)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <SystemMonitor />
      <LatestWidget />
    </div>
  );
}
