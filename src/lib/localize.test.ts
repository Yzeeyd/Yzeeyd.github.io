import { localize, langProps } from './localize';

describe('localize', () => {
  const row = { title_en: 'Vision', title_ar: '', summary_en: '', summary_ar: 'ملخص' };
  it('returns the requested language when present', () => {
    expect(localize(row, 'title', 'en')).toEqual({ value: 'Vision', lang: 'en', isFallback: false });
  });
  it('falls back to the other language and marks it', () => {
    const t = localize(row, 'title', 'ar');
    expect(t).toEqual({ value: 'Vision', lang: 'en', isFallback: true });
    expect(langProps(t)).toEqual({ lang: 'en', dir: 'ltr' });
    expect(langProps(localize(row, 'summary', 'en'))).toEqual({ lang: 'ar', dir: 'rtl' });
  });
  it('handles missing rows', () => {
    expect(localize(null, 'title', 'en').value).toBe('');
  });
});
