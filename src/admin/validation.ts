/**
 * Form validation mirroring the database CHECK constraints, so the admin
 * gets friendly messages before the database rejects a write.
 */
import { translate, type Locale } from '@/i18n';
import type { EntityDef, FieldDef } from './entities';

export type Errors = Record<string, string>;

export const isHttpsUrl = (v: string) => v.length <= 2048 && /^https:\/\/[^\s/$.?#][^\s]*$/i.test(v);
export const isAssetUrl = (v: string) => isHttpsUrl(v) || (v.length <= 2048 && /^\/[^/\s][^\s]*$/.test(v));
export const isSlug = (v: string) => v.length >= 1 && v.length <= 120 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v);
export const isEmail = (v: string) => v.length <= 254 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v);
export const isHost = (v: string) => v.length <= 253 && /^(?=.{1,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(v);
export const isStoragePath = (v: string) => v.length >= 3 && v.length <= 512 && /^[A-Za-z0-9][A-Za-z0-9/_.-]*$/.test(v) && !v.includes('..') && !v.includes('//');

const DATE_PAIRS: [string, string][] = [
  ['started_on', 'completed_on'],
  ['started_on', 'ended_on'],
  ['issued_on', 'expires_on'],
];

const str = (v: unknown) => (typeof v === 'string' ? v : '');

function checkField(f: FieldDef, col: string, value: unknown, locale: Locale, errors: Errors) {
  const t = (k: Parameters<typeof translate>[1], vars?: Record<string, string | number>) => translate(locale, k, vars);
  switch (f.type) {
    case 'text':
    case 'textarea':
    case 'markdown': {
      const v = str(value);
      if (f.max && v.length > f.max) errors[col] = t('admin.tooLong', { n: f.max });
      else if (f.required && !v.trim()) errors[col] = t('admin.required');
      break;
    }
    case 'slug': {
      const v = str(value);
      if (!v) errors[col] = t('admin.required');
      else if (!isSlug(v)) errors[col] = t('admin.invalidSlug');
      break;
    }
    case 'url': {
      const v = str(value);
      if (v && !isHttpsUrl(v)) errors[col] = t('admin.invalidUrl');
      else if (f.required && !v) errors[col] = t('admin.required');
      break;
    }
    case 'assetUrl': {
      const v = str(value);
      if (v && !isAssetUrl(v)) errors[col] = t('admin.invalidUrl');
      break;
    }
    case 'image':
    case 'file': {
      const v = str(value);
      if (v && !isStoragePath(v)) errors[col] = t('admin.fileTypeNotAllowed');
      break;
    }
    case 'tags': {
      const v = Array.isArray(value) ? (value as unknown[]) : [];
      if (v.length > 40) errors[col] = t('admin.tooLong', { n: 40 });
      else if (v.some((x) => typeof x !== 'string' || x.length === 0 || x.length > 60)) errors[col] = t('admin.tooLong', { n: 60 });
      break;
    }
    case 'lines': {
      const v = Array.isArray(value) ? value : [];
      if (v.length > 2000) errors[col] = t('admin.tooLong', { n: 2000 });
      break;
    }
    case 'json': {
      if (typeof value !== 'object' || value === null || Array.isArray(value)) errors[col] = 'JSON object required';
      else if (JSON.stringify(value).length > 10000) errors[col] = t('admin.tooLong', { n: 10000 });
      break;
    }
    case 'metrics': {
      const v = Array.isArray(value) ? (value as Record<string, unknown>[]) : [];
      if (v.length > 20) errors[col] = t('admin.tooLong', { n: 20 });
      else if (v.some((m) => !str(m.value).trim())) errors[col] = t('admin.required');
      else if (v.some((m) => JSON.stringify(m).length > 1200)) errors[col] = t('admin.tooLong', { n: 1200 });
      break;
    }
    case 'email': {
      const v = str(value);
      if (v && !isEmail(v)) errors[col] = t('admin.invalidEmail');
      break;
    }
    case 'number': {
      const n = typeof value === 'number' ? value : Number(value);
      if (!Number.isInteger(n) || (f.min !== undefined && n < f.min) || (f.max !== undefined && n > f.max)) errors[col] = `${f.min ?? ''}–${f.max ?? ''}`;
      break;
    }
    case 'hosts': {
      const v = Array.isArray(value) ? (value as unknown[]) : [];
      if (v.length > 30 || v.some((h) => typeof h !== 'string' || !isHost(h))) errors[col] = t('admin.invalidHost');
      break;
    }
    case 'select':
    case 'relation': {
      if (!f.nullable && (value === null || value === undefined || value === '')) errors[col] = t('admin.required');
      if (f.type === 'select' && value && f.options && !f.options.includes(String(value))) errors[col] = t('admin.required');
      break;
    }
    default:
      break;
  }
}

export function validateEntity(entity: EntityDef, values: Record<string, unknown>, locale: Locale): Errors {
  const errors: Errors = {};
  for (const section of entity.sections) {
    for (const f of section.fields) {
      if (f.bilingual) {
        checkField(f, `${f.name}_en`, values[`${f.name}_en`], locale, errors);
        checkField(f, `${f.name}_ar`, values[`${f.name}_ar`], locale, errors);
        if (f.requireOne && !str(values[`${f.name}_en`]).trim() && !str(values[`${f.name}_ar`]).trim()) {
          errors[`${f.name}_en`] = translate(locale, 'admin.requiredOneLanguage');
        }
      } else {
        checkField(f, f.name, values[f.name], locale, errors);
      }
    }
  }
  for (const [a, b] of DATE_PAIRS) {
    const start = str(values[a]);
    const end = str(values[b]);
    if (start && end && end < start) errors[b] = locale === 'ar' ? 'يجب أن يكون بعد تاريخ البدء' : 'Must be on or after the start date';
  }
  return errors;
}

/** Normalise form values before saving: trim text, empty strings → null for nullable columns. */
export function normaliseForSave(entity: EntityDef, values: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = { ...values };
  for (const section of entity.sections) {
    for (const f of section.fields) {
      const cols = f.bilingual ? [`${f.name}_en`, `${f.name}_ar`] : [f.name];
      for (const col of cols) {
        const v = out[col];
        if (f.type === 'hosts') {
          out[col] = Array.isArray(v) ? (v as unknown[]).map((x) => String(x).trim().toLowerCase()).filter(Boolean) : [];
          continue;
        }
        if (['text', 'textarea', 'markdown', 'slug'].includes(f.type)) {
          out[col] = typeof v === 'string' ? (f.type === 'markdown' ? v.replace(/\s+$/, '') : v.trim()) : '';
          // Optional single-language text columns that are nullable in the DB.
          if (!f.bilingual && f.type === 'text' && ['credential_id', 'grade'].includes(col) && out[col] === '') out[col] = null;
        } else if (['url', 'assetUrl', 'image', 'file', 'date', 'select', 'relation', 'email'].includes(f.type)) {
          out[col] = typeof v === 'string' && v.trim() ? v.trim() : v === '' || v === undefined ? null : v;
        } else if (f.type === 'number') {
          out[col] = typeof v === 'number' ? v : Number(v);
        } else if (f.type === 'tags' || f.type === 'lines') {
          out[col] = Array.isArray(v) ? (v as unknown[]).map((x) => String(x).trim()).filter(Boolean) : [];
        } else if (f.type === 'boolean') {
          out[col] = v === true;
        }
      }
    }
  }
  if (entity.featured) out.featured = out.featured === true;
  out.published_at = typeof out.published_at === 'string' && out.published_at ? out.published_at : null;
  return out;
}

/** Status label including "scheduled" for future publication dates. */
export function effectiveStatus(row: Record<string, unknown>, now = Date.now()): 'draft' | 'published' | 'archived' | 'scheduled' {
  const status = row.status === 'published' || row.status === 'archived' ? row.status : 'draft';
  if (status === 'published' && typeof row.published_at === 'string' && Date.parse(row.published_at) > now) return 'scheduled';
  return status;
}
