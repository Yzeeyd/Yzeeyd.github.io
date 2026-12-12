import { en } from './en';
import { ar } from './ar';
import { translate, formatDateValue, intlLocale } from './index';

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('i18n dictionaries', () => {
  it('Arabic has exactly the same keys as English', () => {
    expect(Object.keys(ar).sort()).toEqual(Object.keys(en).sort());
  });

  it('no translation is empty', () => {
    for (const [k, v] of Object.entries(ar)) expect(v.trim(), k).not.toBe('');
    for (const [k, v] of Object.entries(en)) expect(v.trim(), k).not.toBe('');
  });

  it('placeholders match between languages', () => {
    for (const key of Object.keys(en) as (keyof typeof en)[]) {
      expect(placeholders(ar[key]), key).toEqual(placeholders(en[key]));
    }
  });

  it('interpolates variables', () => {
    expect(translate('en', 'admin.tooLong', { n: 10 })).toBe('Too long (max 10 characters)');
  });

  it('uses Gregorian calendar with Latin digits for Arabic dates', () => {
    expect(intlLocale('ar')).toBe('ar-u-ca-gregory-nu-latn');
    expect(formatDateValue('ar', '2026-12-12')).toMatch(/2026/);
  });
});
