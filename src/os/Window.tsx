import { useEffect, useId, useRef, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { motion, useDragControls, useMotionValue } from 'framer-motion';
import { Maximize2, Minimize2, Minus, X } from 'lucide-react';
import { useI18n } from '@/i18n';
import { cn } from '@/lib/utils';
import { getApp } from './apps';
import { useOs } from './OsContext';
import type { WindowState } from './windowStore';
import { AppRoutes } from './AppRoutes';

/**
 * A draggable, resizable, focusable OS window. It is a non-modal region
 * (role="region" with a label) so assistive tech can navigate between
 * windows like page landmarks; keyboard users can move it with arrow keys
 * on the focused title bar.
 */
export function OsWindow({ win, focused, constraintsRef }: { win: WindowState; focused: boolean; constraintsRef: React.RefObject<HTMLDivElement | null> }) {
  const { t } = useI18n();
  const os = useOs();
  const app = getApp(win.id);
  const titleId = useId();
  const hintId = useId();
  const controls = useDragControls();
  const x = useMotionValue(win.rect.x);
  const y = useMotionValue(win.rect.y);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const title = t(app.title);
  const Icon = app.icon;

  // Keep motion values in sync with stored geometry (e.g. after keyboard moves).
  useEffect(() => {
    x.set(win.maximized ? 0 : win.rect.x);
    y.set(win.maximized ? 0 : win.rect.y);
  }, [win.rect.x, win.rect.y, win.maximized, x, y]);

  // Move focus into a freshly opened window so keyboard/screen-reader users land in it.
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, []);

  const onTitleKey = (e: ReactKeyboardEvent) => {
    const step = e.shiftKey ? 60 : 20;
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    const move = moves[e.key];
    if (move && !win.maximized) {
      e.preventDefault();
      os.setRect(win.id, { x: win.rect.x + move[0], y: win.rect.y + move[1] });
    }
  };

  const startResize = (e: ReactPointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startY = e.clientY;
    const { w, h } = win.rect;
    const onMove = (ev: PointerEvent) => os.setRect(win.id, { w: w + (ev.clientX - startX), h: h + (ev.clientY - startY) });
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  return (
    <motion.section
      role="region"
      aria-labelledby={titleId}
      data-window={win.id}
      data-focused={focused || undefined}
      drag={!win.maximized}
      dragListener={false}
      dragControls={controls}
      dragMomentum={false}
      dragElastic={0}
      dragConstraints={constraintsRef}
      onDragEnd={() => os.setRect(win.id, { x: x.get(), y: y.get() })}
      onPointerDownCapture={() => !focused && os.focus(win.id)}
      onFocusCapture={() => !focused && os.focus(win.id)}
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={{ duration: 0.16, ease: 'easeOut' }}
      style={{
        x,
        y,
        zIndex: win.z,
        width: win.maximized ? '100%' : win.rect.w,
        height: win.maximized ? '100%' : win.rect.h,
      }}
      className={cn(
        'absolute top-0 left-0 flex flex-col overflow-hidden rounded-xl border bg-surface shadow-window',
        focused ? 'border-line-strong' : 'border-line',
        win.maximized && 'rounded-none',
      )}
    >
      <header
        className={cn(
          'flex h-10 shrink-0 cursor-grab items-center gap-2 border-b border-line px-2 select-none active:cursor-grabbing',
          focused ? 'bg-surface-2' : 'bg-surface',
        )}
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('button')) return;
          if (!win.maximized) controls.start(e);
        }}
        onDoubleClick={(e) => {
          if (!(e.target as HTMLElement).closest('button')) os.toggleMaximize(win.id);
        }}
      >
        <div className="flex items-center gap-1" dir="ltr">
          <WindowButton label={t('os.window.close', { title })} onClick={() => os.close(win.id)} tone="close">
            <X className="h-3 w-3" aria-hidden="true" />
          </WindowButton>
          <WindowButton label={t('os.window.minimize', { title })} onClick={() => os.minimize(win.id)} tone="min">
            <Minus className="h-3 w-3" aria-hidden="true" />
          </WindowButton>
          <WindowButton
            label={t(win.maximized ? 'os.window.restore' : 'os.window.maximize', { title })}
            onClick={() => os.toggleMaximize(win.id)}
            tone="max"
          >
            {win.maximized ? <Minimize2 className="h-3 w-3" aria-hidden="true" /> : <Maximize2 className="h-3 w-3" aria-hidden="true" />}
          </WindowButton>
        </div>
        <h2
          id={titleId}
          ref={headingRef}
          tabIndex={-1}
          aria-describedby={hintId}
          onKeyDown={onTitleKey}
          className="flex min-w-0 flex-1 items-center justify-center gap-2 rounded px-2 py-0.5 text-sm font-medium text-fg focus:outline-none focus-visible:bg-accent-soft focus-visible:outline-1 focus-visible:outline-accent/40"
        >
          <Icon className={cn('h-4 w-4 shrink-0', app.tile)} aria-hidden="true" />
          <span className="truncate">{title}</span>
          <span className="hidden truncate font-mono text-[0.7rem] text-fg-subtle md:inline" dir="ltr" aria-hidden="true">
            {win.path}
          </span>
        </h2>
        <span id={hintId} className="sr-only">
          {t('os.window.drag')}
        </span>
        <span className="w-[68px]" aria-hidden="true" />
      </header>
      <div className="scroll-thin relative min-h-0 flex-1 overflow-auto overscroll-contain" data-window-body>
        <AppRoutes location={win.path} />
      </div>
      {!win.maximized && (
        <div
          role="presentation"
          title={t('os.window.resize')}
          onPointerDown={startResize}
          className="absolute right-0 bottom-0 h-4 w-4 cursor-nwse-resize"
          style={{ background: 'linear-gradient(135deg, transparent 50%, var(--line-strong) 50%)' }}
        />
      )}
    </motion.section>
  );
}

function WindowButton({ label, onClick, tone, children }: { label: string; onClick: () => void; tone: 'close' | 'min' | 'max'; children: React.ReactNode }) {
  const tones = {
    close: 'hover:bg-danger hover:text-white',
    min: 'hover:bg-signal hover:text-black',
    max: 'hover:bg-accent hover:text-accent-fg',
  } as const;
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn('flex h-6 w-6 items-center justify-center rounded-md text-fg-subtle transition-colors', tones[tone])}
    >
      {children}
    </button>
  );
}
