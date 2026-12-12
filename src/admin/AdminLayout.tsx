import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { BarChart3, DatabaseBackup, ExternalLink, Gauge, Images, Languages, LogOut, Menu, Moon, Settings, Sun, UserRound, X } from 'lucide-react';
import { useI18n } from '@/i18n';
import { usePrefs } from '@/lib/prefs';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { useAuth } from './auth';
import { ENTITIES } from './entities';

// --------------------------------------------------- unsaved-changes guard ---

interface GuardApi {
  setDirty: (dirty: boolean) => void;
  confirmLeave: () => boolean;
}
const GuardContext = createContext<GuardApi>({ setDirty: () => {}, confirmLeave: () => true });

function GuardProvider({ children }: { children: ReactNode }) {
  const dirtyRef = useRef(false);
  const { t } = useI18n();
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (dirtyRef.current) e.preventDefault();
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, []);
  const api: GuardApi = {
    setDirty: (d) => {
      dirtyRef.current = d;
    },
    confirmLeave: () => {
      if (!dirtyRef.current) return true;
      const ok = window.confirm(t('admin.leaveConfirm'));
      if (ok) dirtyRef.current = false;
      return ok;
    },
  };
  return <GuardContext.Provider value={api}>{children}</GuardContext.Provider>;
}

/** Register a form's dirty state; navigation through the admin chrome asks before discarding. */
export function useUnsavedGuard(dirty: boolean) {
  const { setDirty } = useContext(GuardContext);
  useEffect(() => {
    setDirty(dirty);
    return () => setDirty(false);
  }, [dirty, setDirty]);
}

export function useConfirmLeave() {
  return useContext(GuardContext).confirmLeave;
}

// ------------------------------------------------------------------ page ---

export function AdminPage({ title, subtitle, actions, children, back }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; children: ReactNode; back?: ReactNode }) {
  return (
    <div className="@container mx-auto w-full max-w-6xl px-4 py-6 sm:px-6">
      {back}
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-fg">{title}</h1>
          {subtitle && <div className="mt-1 text-sm text-fg-muted">{subtitle}</div>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children}
    </div>
  );
}

// ---------------------------------------------------------------- layout ---

function NavItem({ to, icon: Icon, label, end, onNavigate }: { to: string; icon: typeof Gauge; label: string; end?: boolean; onNavigate: () => void }) {
  const confirmLeave = useConfirmLeave();
  return (
    <NavLink
      to={to}
      end={end}
      onClick={(e) => {
        if (!confirmLeave()) e.preventDefault();
        else onNavigate();
      }}
      className={({ isActive }) =>
        cn(
          'flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors',
          isActive ? 'bg-accent-soft font-medium text-accent' : 'text-fg-muted hover:bg-surface-2 hover:text-fg',
        )
      }
    >
      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span className="truncate">{label}</span>
    </NavLink>
  );
}

export function AdminLayout() {
  const { t, toggleLocale, locale } = useI18n();
  const { resolvedTheme, toggleTheme } = usePrefs();
  const { session, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    document.title = `${t('admin.title')} · YAZEED AI OS`;
    let robots = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    if (!robots) {
      robots = document.createElement('meta');
      robots.name = 'robots';
      document.head.appendChild(robots);
    }
    robots.content = 'noindex, nofollow';
  }, [t]);

  // Move focus to the main region on route change for screen-reader users.
  const mainRef = useRef<HTMLElement>(null);
  useEffect(() => {
    mainRef.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [location.pathname]);

  const nav = (
    <nav aria-label={t('admin.title')} className="flex flex-col gap-4 p-3">
      <div className="flex flex-col gap-0.5">
        <NavItem to="/admin" end icon={Gauge} label={t('admin.dashboard')} onNavigate={close} />
      </div>
      <div className="flex flex-col gap-0.5">
        <p className="label-mono px-3 pb-1">{t('admin.content')}</p>
        {ENTITIES.map((e) => (
          <NavItem key={e.key} to={`/admin/${e.route}`} icon={e.icon} label={t(e.nav)} onNavigate={close} />
        ))}
        <NavItem to="/admin/media" icon={Images} label={t('admin.nav.media')} onNavigate={close} />
      </div>
      <div className="flex flex-col gap-0.5">
        <p className="label-mono px-3 pb-1">{t('admin.site')}</p>
        <NavItem to="/admin/profile" icon={UserRound} label={t('admin.nav.profile')} onNavigate={close} />
        <NavItem to="/admin/settings" icon={Settings} label={t('admin.nav.settings')} onNavigate={close} />
        <NavItem to="/admin/analytics" icon={BarChart3} label={t('admin.nav.analytics')} onNavigate={close} />
        <NavItem to="/admin/backup" icon={DatabaseBackup} label={t('admin.nav.backup')} onNavigate={close} />
      </div>
    </nav>
  );

  return (
    <GuardProvider>
      <div className="min-h-dvh bg-bg text-fg">
        <a href="#admin-main" className="sr-only-focusable">
          {t('common.skipToContent')}
        </a>
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-line bg-bg/90 px-3 backdrop-blur">
          <Button size="icon" variant="ghost" className="lg:hidden" aria-label={open ? t('common.close') : t('admin.title')} aria-expanded={open} aria-controls="admin-nav" onClick={() => setOpen((v) => !v)}>
            {open ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
          </Button>
          <Link to="/admin" className="flex items-center gap-2 font-display text-sm font-semibold">
            <span className="h-2.5 w-2.5 rounded-full bg-accent" aria-hidden="true" />
            YAZEED AI OS <span className="font-mono text-xs font-normal text-fg-subtle">/ admin</span>
          </Link>
          <div className="ms-auto flex items-center gap-1">
            <a href={`${import.meta.env.BASE_URL}`} target="_blank" rel="noopener noreferrer" className="hidden items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm text-fg-muted hover:bg-surface-2 hover:text-fg sm:inline-flex">
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
              {t('admin.viewSite')}
            </a>
            <Button size="icon" variant="ghost" onClick={toggleLocale} aria-label={locale === 'en' ? 'العربية' : 'English'}>
              <Languages className="h-4 w-4" aria-hidden="true" />
            </Button>
            <Button size="icon" variant="ghost" onClick={toggleTheme} aria-label={t('system.theme')}>
              {resolvedTheme === 'dark' ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
            </Button>
            <span className="hidden max-w-48 truncate px-2 text-xs text-fg-subtle md:inline" dir="ltr">
              {session?.user.email}
            </span>
            <Button size="sm" variant="ghost" icon={<LogOut className="h-4 w-4" aria-hidden="true" />} onClick={() => void signOut()}>
              <span className="hidden sm:inline">{t('admin.signOut')}</span>
            </Button>
          </div>
        </header>
        <div className="flex">
          <aside id="admin-nav" className={cn('fixed inset-y-14 start-0 z-20 w-64 overflow-y-auto border-e border-line bg-bg scroll-thin lg:sticky lg:top-14 lg:block lg:h-[calc(100dvh-3.5rem)]', open ? 'block' : 'hidden')}>
            {nav}
          </aside>
          {open && <button type="button" aria-hidden="true" tabIndex={-1} className="fixed inset-0 top-14 z-10 bg-black/40 lg:hidden" onClick={close} />}
          <main id="admin-main" ref={mainRef} tabIndex={-1} className="min-w-0 flex-1 focus:outline-none">
            <Outlet />
          </main>
        </div>
      </div>
    </GuardProvider>
  );
}
