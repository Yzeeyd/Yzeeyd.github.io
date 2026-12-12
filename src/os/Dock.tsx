import { useI18n } from '@/i18n';
import { cn } from '@/lib/utils';
import { APPS, getApp, type AppId } from './apps';
import { useOs } from './OsContext';

export function Dock() {
  const { t } = useI18n();
  const os = useOs();
  const dockApps = APPS.filter((a) => a.dock);
  // Running apps that are not pinned to the dock also appear (after a divider).
  const extra = os.state.windows.filter((w) => !dockApps.some((a) => a.id === w.id)).map((w) => getApp(w.id));

  const onClick = (id: AppId) => {
    const win = os.state.windows.find((w) => w.id === id);
    if (win && os.focusedId === id && !win.minimized) os.minimize(id);
    else os.launch(id);
  };

  const renderItem = (id: AppId) => {
    const app = getApp(id);
    const win = os.state.windows.find((w) => w.id === id);
    const Icon = app.icon;
    const label = t(app.title);
    return (
      <li key={id}>
        <button
          type="button"
          onClick={() => onClick(id)}
          className={cn(
            'group relative flex h-11 w-11 items-center justify-center rounded-xl border transition-all hover:-translate-y-0.5',
            os.focusedId === id ? 'border-accent/50 bg-accent-soft' : 'border-line bg-surface hover:border-line-strong',
          )}
          aria-label={label}
          aria-current={os.focusedId === id ? 'true' : undefined}
          title={label}
        >
          <Icon className={cn('h-5 w-5', app.tile)} aria-hidden="true" />
          {win && (
            <span
              className={cn('absolute -bottom-1.5 h-1 w-1 rounded-full', win.minimized ? 'bg-fg-subtle' : 'bg-accent')}
              aria-hidden="true"
            />
          )}
        </button>
      </li>
    );
  };

  return (
    <nav aria-label={t('os.dock')} className="no-print pointer-events-none absolute inset-x-0 bottom-3 z-[800] flex justify-center">
      <ul className="pointer-events-auto flex items-center gap-1.5 rounded-2xl border border-line bg-bg-elev/85 p-1.5 shadow-window backdrop-blur-md">
        {dockApps.map((a) => renderItem(a.id))}
        {extra.length > 0 && <li aria-hidden="true" className="mx-1 h-7 w-px bg-line" />}
        {extra.map((a) => renderItem(a.id))}
      </ul>
    </nav>
  );
}
