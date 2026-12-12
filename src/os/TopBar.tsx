import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { BriefcaseBusiness, Languages, Moon, Search, Sun } from 'lucide-react';
import { useI18n } from '@/i18n';
import { usePrefs } from '@/lib/prefs';
import { useSettings } from '@/data/public';
import { l } from '@/lib/localize';
import { env } from '@/lib/env';
import { cn } from '@/lib/utils';
import { Kbd } from '@/components/ui/Primitives';
import { useOs } from './OsContext';

export function TopBar({ compact = false }: { compact?: boolean }) {
  const { t, locale, toggleLocale, formatDate } = useI18n();
  const { resolvedTheme, toggleTheme } = usePrefs();
  const { data: settings } = useSettings();
  const os = useOs();
  const siteName = l(settings, 'site_name', locale) || env.siteName;
  const now = useClock();

  return (
    <header className="no-print relative z-[900] flex h-11 shrink-0 items-center gap-2 border-b border-line bg-bg-elev/85 px-3 backdrop-blur-md">
      <Link
        to="/"
        className="flex items-center gap-2 rounded-md px-1.5 py-1 font-display text-sm font-semibold tracking-tight text-fg hover:bg-surface-2"
        aria-label={`${siteName} — ${t('os.home')}`}
      >
        <span className="relative flex h-5 w-5 items-center justify-center rounded-md bg-accent-soft" aria-hidden="true">
          <span className="h-2 w-2 animate-pulse-dot rounded-full bg-accent" />
        </span>
        <span className="truncate">{siteName}</span>
      </Link>

      <div className="flex-1" />

      <button
        type="button"
        onClick={() => os.setPaletteOpen(true)}
        className={cn(
          'flex h-8 items-center gap-2 rounded-lg border border-line bg-surface px-2.5 text-xs text-fg-muted hover:border-line-strong hover:text-fg',
          compact && 'w-8 justify-center px-0',
        )}
        aria-keyshortcuts="Control+K Meta+K"
      >
        <Search className="h-3.5 w-3.5" aria-hidden="true" />
        {/* The visible label doubles as the accessible name, so speech-input users can say what they see. */}
        <span className={compact ? 'sr-only' : 'sr-only lg:not-sr-only'}>{t('os.commandPalette')}</span>
        {!compact && (
          <span className="hidden lg:inline" dir="ltr" aria-hidden="true">
            <Kbd>Ctrl K</Kbd>
          </span>
        )}
      </button>

      <button
        type="button"
        onClick={toggleLocale}
        className="flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-fg-muted hover:bg-surface-2 hover:text-fg"
        aria-label={t('os.toggleLanguage')}
        lang={locale === 'en' ? 'ar' : 'en'}
      >
        <Languages className="h-4 w-4" aria-hidden="true" />
        <span>{locale === 'en' ? 'عربي' : 'EN'}</span>
      </button>

      <button
        type="button"
        onClick={toggleTheme}
        className="flex h-8 w-8 items-center justify-center rounded-lg text-fg-muted hover:bg-surface-2 hover:text-fg"
        aria-label={`${t('os.toggleTheme')}: ${t(resolvedTheme === 'dark' ? 'os.theme.light' : 'os.theme.dark')}`}
      >
        {resolvedTheme === 'dark' ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
      </button>

      <Link
        to="/recruiter"
        className={cn(
          'flex h-8 items-center gap-1.5 rounded-lg bg-accent px-2.5 text-xs font-semibold text-accent-fg hover:bg-accent/90',
          compact && 'w-8 justify-center px-0',
        )}
        aria-label={compact ? t('os.recruiterMode') : undefined}
      >
        <BriefcaseBusiness className="h-4 w-4" aria-hidden="true" />
        {!compact && <span>{t('os.recruiterMode')}</span>}
      </Link>

      {!compact && (
        <time className="hidden ps-1 font-mono text-xs text-fg-muted tabular-nums xl:block" dateTime={now.toISOString()} dir="ltr">
          {formatDate(now, 'day')} ·{' '}
          {now.toLocaleTimeString(locale === 'ar' ? 'ar-u-nu-latn' : 'en-GB', { hour: '2-digit', minute: '2-digit' })}
        </time>
      )}
    </header>
  );
}

function useClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}
