import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { en, type MessageKey } from './en';
import { ar } from './ar';

export type Locale = 'en' | 'ar';
export const LOCALES: Locale[] = ['en', 'ar'];

const dictionaries: Record<Locale, Record<MessageKey, string>> = { en, ar };
const STORAGE_KEY = 'yaios.locale';

export type TFunction = (key: MessageKey, vars?: Record<string, string | number>) => string;

export function translate(locale: Locale, key: MessageKey, vars?: Record<string, string | number>): string {
  const template = dictionaries[locale][key] ?? dictionaries.en[key] ?? key;
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : match,
  );
}

export function isLocale(v: unknown): v is Locale {
  return v === 'en' || v === 'ar';
}

export function dirFor(locale: Locale): 'ltr' | 'rtl' {
  return locale === 'ar' ? 'rtl' : 'ltr';
}

/** Intl locale tag: Gregorian calendar and Latin digits keep dates unambiguous. */
export function intlLocale(locale: Locale): string {
  return locale === 'ar' ? 'ar-u-ca-gregory-nu-latn' : 'en-GB';
}

function detectInitialLocale(): Locale {
  if (typeof window === 'undefined') return 'en';
  try {
    const fromUrl = new URLSearchParams(window.location.search).get('lang');
    if (isLocale(fromUrl)) return fromUrl;
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (isLocale(stored)) return stored;
  } catch {
    /* ignore */
  }
  const htmlLang = document.documentElement.lang;
  if (isLocale(htmlLang) && htmlLang === 'ar') return 'ar';
  return navigator.language?.toLowerCase().startsWith('ar') ? 'ar' : 'en';
}

/**
 * Format an ISO timestamp or a plain `YYYY-MM-DD` date. Plain dates are
 * formatted in UTC so they never shift by a day in other time zones.
 */
export function formatDateValue(tag: string, v: string | Date | null | undefined, style: 'month' | 'day' = 'day'): string {
  if (!v) return '';
  const isPlainDate = typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
  const d = typeof v === 'string' ? new Date(isPlainDate ? `${v}T00:00:00Z` : v) : v;
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat(tag, {
    year: 'numeric',
    month: 'short',
    ...(style === 'day' ? { day: 'numeric' as const } : {}),
    ...(isPlainDate ? { timeZone: 'UTC' } : {}),
  }).format(d);
}

interface I18nValue {
  locale: Locale;
  dir: 'ltr' | 'rtl';
  setLocale: (l: Locale) => void;
  toggleLocale: () => void;
  t: TFunction;
  formatDate: (value: string | Date | null | undefined, style?: 'month' | 'day') => string;
  formatNumber: (n: number) => string;
  /** True when the user explicitly chose a language (vs. detection). */
  explicit: boolean;
}

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({ children, initialLocale }: { children: ReactNode; initialLocale?: Locale }) {
  const [locale, setLocaleState] = useState<Locale>(() => initialLocale ?? detectInitialLocale());
  const [explicit, setExplicit] = useState<boolean>(() => {
    try {
      return isLocale(window.localStorage.getItem(STORAGE_KEY));
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const html = document.documentElement;
    html.lang = locale;
    html.dir = dirFor(locale);
  }, [locale]);

  const setLocale = useCallback((l: Locale) => {
    setLocaleState(l);
    setExplicit(true);
    try {
      window.localStorage.setItem(STORAGE_KEY, l);
    } catch {
      /* ignore */
    }
  }, []);

  const value = useMemo<I18nValue>(() => {
    const tag = intlLocale(locale);
    const numFmt = new Intl.NumberFormat(tag);
    return {
      locale,
      dir: dirFor(locale),
      setLocale,
      toggleLocale: () => setLocale(locale === 'en' ? 'ar' : 'en'),
      t: (key, vars) => translate(locale, key, vars),
      formatDate: (v, style = 'day') => formatDateValue(tag, v, style),
      formatNumber: (n) => numFmt.format(n),
      explicit,
    };
  }, [locale, setLocale, explicit]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside <I18nProvider>');
  return ctx;
}

export function useT(): TFunction {
  return useI18n().t;
}

export type { MessageKey };
