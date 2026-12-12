import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { appForPath, getApp, type AppId } from './apps';
import { initialWindows, topWindow, windowsReducer, type Rect, type WindowsState } from './windowStore';

interface OsApi {
  state: WindowsState;
  area: { w: number; h: number };
  setArea: (a: { w: number; h: number }) => void;
  focusedId: AppId | null;
  launch: (id: AppId) => void;
  focus: (id: AppId) => void;
  close: (id: AppId) => void;
  minimize: (id: AppId) => void;
  toggleMaximize: (id: AppId) => void;
  setRect: (id: AppId, rect: Partial<Rect>) => void;
  paletteOpen: boolean;
  setPaletteOpen: (v: boolean) => void;
}

const OsContext = createContext<OsApi | null>(null);

/**
 * Window manager. The URL is the source of truth for *which* window is
 * focused: navigating to /projects/foo opens (or focuses) the Projects window
 * showing that page. Focusing/closing windows updates the URL in turn.
 */
export function OsProvider({ children, desktopMode }: { children: ReactNode; desktopMode: boolean }) {
  const [state, dispatch] = useReducer(windowsReducer, initialWindows);
  const [area, setArea] = useState({ w: 1280, h: 720 });
  const [paletteOpen, setPaletteOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const stateRef = useRef(state);
  stateRef.current = state;
  const areaRef = useRef(area);
  areaRef.current = area;

  const currentPath = `${location.pathname}${location.search}`;
  const routeApp = appForPath(location.pathname);
  const currentPathRef = useRef(currentPath);
  currentPathRef.current = currentPath;

  // URL → windows
  useEffect(() => {
    if (!desktopMode || !routeApp) return;
    dispatch({ type: 'open', id: routeApp, path: currentPath, size: getApp(routeApp).size, area: areaRef.current });
  }, [desktopMode, routeApp, currentPath]);

  const top = topWindow(state);
  const focusedId = desktopMode ? (routeApp && top?.id === routeApp ? routeApp : (top?.id ?? null)) : routeApp;

  const launch = useCallback(
    (id: AppId) => {
      const existing = stateRef.current.windows.find((w) => w.id === id);
      navigate(existing ? existing.path : getApp(id).path);
    },
    [navigate],
  );

  const focus = useCallback(
    (id: AppId) => {
      const win = stateRef.current.windows.find((w) => w.id === id);
      if (!win) return;
      dispatch({ type: 'focus', id });
      if (win.path !== currentPathRef.current) navigate(win.path, { replace: true });
    },
    [navigate],
  );

  const leave = useCallback(
    (id: AppId) => {
      const next = topWindow(stateRef.current, id);
      navigate(next ? next.path : '/', { replace: true });
    },
    [navigate],
  );

  const close = useCallback(
    (id: AppId) => {
      const wasFocused = topWindow(stateRef.current)?.id === id;
      dispatch({ type: 'close', id });
      if (wasFocused) leave(id);
    },
    [leave],
  );

  const minimize = useCallback(
    (id: AppId) => {
      const wasFocused = topWindow(stateRef.current)?.id === id;
      dispatch({ type: 'minimize', id });
      if (wasFocused) leave(id);
    },
    [leave],
  );

  const toggleMaximize = useCallback((id: AppId) => dispatch({ type: 'toggleMaximize', id }), []);
  const setRect = useCallback((id: AppId, rect: Partial<Rect>) => dispatch({ type: 'setRect', id, rect, area: areaRef.current }), []);

  // Global shortcut: Ctrl/Cmd + K opens the command palette.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const api = useMemo<OsApi>(
    () => ({ state, area, setArea, focusedId, launch, focus, close, minimize, toggleMaximize, setRect, paletteOpen, setPaletteOpen }),
    [state, area, focusedId, launch, focus, close, minimize, toggleMaximize, setRect, paletteOpen],
  );

  return <OsContext.Provider value={api}>{children}</OsContext.Provider>;
}

export function useOs(): OsApi {
  const ctx = useContext(OsContext);
  if (!ctx) throw new Error('useOs must be used inside <OsProvider>');
  return ctx;
}
