import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { MotionConfig } from 'framer-motion';

export type ThemePref = 'light' | 'dark' | 'system';
export type MotionPref = 'system' | 'reduce' | 'full';

const THEME_KEY = 'yaios.theme';
const MOTION_KEY = 'yaios.motion';
const OPT_OUT_KEY = 'yaios.analytics-opt-out';

function read<T extends string>(key: string, allowed: readonly T[], fallback: T): T {
  try {
    const v = window.localStorage.getItem(key);
    return (allowed as readonly string[]).includes(v ?? '') ? (v as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: string | null) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    /* ignore */
  }
}

function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia(query).matches : false,
  );
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const mql = window.matchMedia(query);
    const onChange = () => setMatches(mql.matches);
    onChange();
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, [query]);
  return matches;
}
export { useMediaQuery };

interface PrefsValue {
  theme: ThemePref;
  resolvedTheme: 'light' | 'dark';
  setTheme: (t: ThemePref) => void;
  toggleTheme: () => void;
  motion: MotionPref;
  setMotion: (m: MotionPref) => void;
  /** Effective: should decorative motion be reduced? */
  reducedMotion: boolean;
  analyticsOptOut: boolean;
  setAnalyticsOptOut: (v: boolean) => void;
}

const PrefsContext = createContext<PrefsValue | null>(null);

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemePref>(() => read(THEME_KEY, ['light', 'dark', 'system'] as const, 'system'));
  const [motion, setMotionState] = useState<MotionPref>(() => read(MOTION_KEY, ['system', 'reduce', 'full'] as const, 'system'));
  const [analyticsOptOut, setOptOutState] = useState<boolean>(() => read(OPT_OUT_KEY, ['1', '0'] as const, '0') === '1');
  const systemDark = useMediaQuery('(prefers-color-scheme: dark)');
  const systemReduced = useMediaQuery('(prefers-reduced-motion: reduce)');

  const resolvedTheme: 'light' | 'dark' = theme === 'system' ? (systemDark ? 'dark' : 'light') : theme;
  const reducedMotion = motion === 'reduce' || (motion === 'system' && systemReduced);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', resolvedTheme === 'dark');
  }, [resolvedTheme]);

  useEffect(() => {
    const html = document.documentElement;
    if (motion === 'system') delete html.dataset.motion;
    else html.dataset.motion = motion;
  }, [motion]);

  const setTheme = useCallback((t: ThemePref) => {
    setThemeState(t);
    write(THEME_KEY, t);
  }, []);
  const setMotion = useCallback((m: MotionPref) => {
    setMotionState(m);
    write(MOTION_KEY, m === 'system' ? null : m);
  }, []);
  const setAnalyticsOptOut = useCallback((v: boolean) => {
    setOptOutState(v);
    write(OPT_OUT_KEY, v ? '1' : null);
  }, []);

  const value = useMemo<PrefsValue>(
    () => ({
      theme,
      resolvedTheme,
      setTheme,
      toggleTheme: () => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark'),
      motion,
      setMotion,
      reducedMotion,
      analyticsOptOut,
      setAnalyticsOptOut,
    }),
    [theme, resolvedTheme, setTheme, motion, setMotion, reducedMotion, analyticsOptOut, setAnalyticsOptOut],
  );

  return (
    <PrefsContext.Provider value={value}>
      <MotionConfig reducedMotion={motion === 'reduce' ? 'always' : motion === 'full' ? 'never' : 'user'}>
        {children}
      </MotionConfig>
    </PrefsContext.Provider>
  );
}

export function usePrefs(): PrefsValue {
  const ctx = useContext(PrefsContext);
  if (!ctx) throw new Error('usePrefs must be used inside <PrefsProvider>');
  return ctx;
}
