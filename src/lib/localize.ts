import type { Locale } from '@/i18n';

export interface LocalizedText {
  /** The text to display ('' when neither language has content). */
  value: string;
  /** The language the value is actually written in. */
  lang: Locale;
  /** True when the requested language was empty and the other one is shown. */
  isFallback: boolean;
}

type Bilingual<K extends string> = { [P in `${K}_en` | `${K}_ar`]?: string | null };

/**
 * Pick the field in the visitor's language, falling back to the other
 * language. Components use `lang`/`isFallback` to set the `lang` attribute so
 * screen readers pronounce fallback text correctly.
 */
export function localize<K extends string>(row: Bilingual<K> | null | undefined, field: K, locale: Locale): LocalizedText {
  if (!row) return { value: '', lang: locale, isFallback: false };
  const other: Locale = locale === 'en' ? 'ar' : 'en';
  const primary = (row as Record<string, string | null | undefined>)[`${field}_${locale}`]?.trim() ?? '';
  if (primary) return { value: primary, lang: locale, isFallback: false };
  const secondary = (row as Record<string, string | null | undefined>)[`${field}_${other}`]?.trim() ?? '';
  if (secondary) return { value: secondary, lang: other, isFallback: true };
  return { value: '', lang: locale, isFallback: false };
}

/** Shorthand returning just the string. */
export function l<K extends string>(row: Bilingual<K> | null | undefined, field: K, locale: Locale): string {
  return localize(row, field, locale).value;
}

/** Props to spread on an element that renders localized text. */
export function langProps(text: LocalizedText): { lang?: string; dir?: 'rtl' | 'ltr' } {
  return text.isFallback ? { lang: text.lang, dir: text.lang === 'ar' ? 'rtl' : 'ltr' } : {};
}
