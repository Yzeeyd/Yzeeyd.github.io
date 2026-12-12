import { useId, useRef, useState, type ReactNode } from 'react';
import { FileUp, ImageIcon, Library, Plus, Trash2, X, ArrowUp, ArrowDown, FileText } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useI18n } from '@/i18n';
import { cn, slugify } from '@/lib/utils';
import { acceptFor } from '@/lib/uploads';
import { mediaUrl } from '@/lib/supabase';
import { Button } from '@/components/ui/Button';
import { Input, Select, Textarea, inputClass } from '@/components/ui/Form';
import { Markdown } from '@/components/ui/Markdown';
import { useToast } from '@/components/ui/Toast';
import type { Bi, FieldDef } from './entities';
import { adminKeys, db, check, uploadFile, describeDbError, type AnyRow } from './data';
import { MediaPickerDialog } from './MediaLibrary';
import { isHost } from './validation';
import type { MessageKey } from '@/i18n';

export type Values = Record<string, unknown>;
export type SetValue = (col: string, value: unknown) => void;

const str = (v: unknown) => (typeof v === 'string' ? v : '');

export function useBi() {
  const { locale } = useI18n();
  return (b: Bi | undefined) => (b ? b[locale] || b.en : '');
}

/** Label + control + help/error. Supports bilingual pairs. */
function FieldShell({
  id,
  label,
  help,
  error,
  required,
  children,
  counter,
}: {
  id: string;
  label: ReactNode;
  help?: ReactNode;
  error?: string;
  required?: boolean;
  children: ReactNode;
  counter?: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-sm font-medium text-fg">
          {label}
          {required && (
            <span className="text-danger" aria-hidden="true">
              {' '}
              *
            </span>
          )}
        </label>
        {counter}
      </div>
      {children}
      {error && (
        <p id={`${id}-error`} className="text-xs font-medium text-danger">
          {error}
        </p>
      )}
      {help && (
        <p id={`${id}-help`} className="text-xs text-fg-subtle">
          {help}
        </p>
      )}
    </div>
  );
}

function Counter({ value, max }: { value: string; max?: number }) {
  if (!max) return null;
  const near = value.length > max * 0.9;
  return <span className={cn('font-mono text-[0.68rem]', near ? 'text-danger' : 'text-fg-subtle')}>{`${value.length}/${max}`}</span>;
}

function describedBy(id: string, error?: string, help?: unknown) {
  return [error ? `${id}-error` : '', help ? `${id}-help` : ''].filter(Boolean).join(' ') || undefined;
}

// ------------------------------------------------------------- markdown ---

export function MarkdownInput({ id, value, onChange, lang, max, invalid, describedById }: { id: string; value: string; onChange: (v: string) => void; lang: 'en' | 'ar'; max?: number; invalid?: boolean; describedById?: string }) {
  const { t } = useI18n();
  const [tab, setTab] = useState<'write' | 'preview'>('write');
  const ref = useRef<HTMLTextAreaElement>(null);
  const wrap = (before: string, after = before) => {
    const el = ref.current;
    if (!el) return;
    const { selectionStart: s, selectionEnd: e } = el;
    const next = value.slice(0, s) + before + value.slice(s, e) + after + value.slice(e);
    onChange(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(s + before.length, e + before.length);
    });
  };
  const tools: [string, string, () => void][] = [
    ['B', 'Bold', () => wrap('**')],
    ['I', 'Italic', () => wrap('_')],
    ['H', 'Heading', () => wrap('\n## ', '\n')],
    ['•', 'List', () => wrap('\n- ', '')],
    ['</>', 'Code', () => wrap('`')],
    ['{ }', 'Code block', () => wrap('\n```python\n', '\n```\n')],
    ['🔗', 'Link', () => wrap('[', '](https://)')],
  ];
  return (
    <div className="overflow-hidden rounded-lg border border-line bg-surface focus-within:border-accent">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface-2 px-2 py-1">
        <div role="tablist" aria-label="Markdown" className="flex gap-1">
          {(['write', 'preview'] as const).map((k) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={tab === k}
              onClick={() => setTab(k)}
              className={cn('rounded px-2 py-1 text-xs font-medium', tab === k ? 'bg-surface text-fg shadow-sm' : 'text-fg-muted hover:text-fg')}
            >
              {k === 'write' ? t('admin.write') : t('admin.preview')}
            </button>
          ))}
        </div>
        {tab === 'write' && (
          <div className="flex gap-0.5" dir="ltr">
            {tools.map(([label, title, fn]) => (
              <button key={title} type="button" title={title} aria-label={title} onClick={fn} className="min-w-7 rounded px-1.5 py-1 font-mono text-xs text-fg-muted hover:bg-surface hover:text-fg">
                {label}
              </button>
            ))}
          </div>
        )}
      </div>
      {tab === 'write' ? (
        <textarea
          ref={ref}
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          lang={lang}
          dir={lang === 'ar' ? 'rtl' : 'ltr'}
          maxLength={max}
          aria-invalid={invalid || undefined}
          aria-describedby={describedById}
          rows={10}
          className="block min-h-48 w-full resize-y bg-transparent px-3 py-2 font-mono text-sm leading-6 text-fg focus:outline-none"
        />
      ) : (
        <div className="min-h-48 px-4 py-3">{value.trim() ? <Markdown source={value} lang={lang} /> : <p className="text-sm text-fg-subtle">—</p>}</div>
      )}
    </div>
  );
}

// ----------------------------------------------------------------- tags ---

export function TagsInput({ id, value, onChange, describedById, validate }: { id: string; value: string[]; onChange: (v: string[]) => void; describedById?: string; validate?: (v: string) => boolean }) {
  const { t } = useI18n();
  const [draft, setDraft] = useState('');
  const add = (raw: string) => {
    const parts = raw.split(',').map((x) => x.trim()).filter(Boolean);
    const next = [...value];
    for (const p of parts) if (p.length <= 60 && !next.includes(p) && (!validate || validate(p)) && next.length < 40) next.push(p);
    onChange(next);
    setDraft('');
  };
  return (
    <div className={cn(inputClass, 'flex min-h-10 flex-wrap items-center gap-1.5 py-1.5')}>
      {value.map((tag) => (
        <span key={tag} className="inline-flex items-center gap-1 rounded-md bg-surface-2 px-2 py-0.5 text-xs text-fg">
          {tag}
          <button type="button" onClick={() => onChange(value.filter((x) => x !== tag))} aria-label={t('admin.removeTag', { tag })} className="text-fg-subtle hover:text-danger">
            <X className="h-3 w-3" aria-hidden="true" />
          </button>
        </span>
      ))}
      <input
        id={id}
        value={draft}
        onChange={(e) => (e.target.value.endsWith(',') ? add(e.target.value) : setDraft(e.target.value))}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            if (draft.trim()) add(draft);
          } else if (e.key === 'Backspace' && !draft && value.length) {
            onChange(value.slice(0, -1));
          }
        }}
        onBlur={() => draft.trim() && add(draft)}
        aria-describedby={describedById}
        className="min-w-24 flex-1 bg-transparent text-sm focus:outline-none"
        placeholder={value.length ? '' : t('admin.tagsHelp')}
      />
    </div>
  );
}

// --------------------------------------------------------- image / file ---

export function UploadInput({
  id,
  value,
  onChange,
  folder,
  kinds,
  extensions,
  image,
  describedById,
}: {
  id: string;
  value: string | null;
  onChange: (path: string | null) => void;
  folder: string;
  kinds: FieldDef['kinds'];
  extensions?: string[];
  image: boolean;
  describedById?: string;
}) {
  const { t, locale } = useI18n();
  const { toast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [picker, setPicker] = useState(false);
  const allowed = kinds ?? ['image'];
  const url = value ? mediaUrl(value) : null;

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      const asset = await uploadFile(file, { folder, kinds: allowed, extensions, locale });
      onChange(asset.path);
      toast(t('admin.saved'), 'success');
    } catch (e) {
      toast(describeDbError(e, locale), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-dashed border-line-strong p-3">
      {value ? (
        image && url ? (
          <img src={url} alt="" className="h-20 w-28 rounded-md border border-line object-cover" />
        ) : (
          <span className="inline-flex items-center gap-2 rounded-md bg-surface-2 px-2 py-1 font-mono text-xs text-fg" dir="ltr">
            <FileText className="h-4 w-4" aria-hidden="true" />
            {value.split('/').pop()}
          </span>
        )
      ) : (
        <span className="flex h-20 w-28 items-center justify-center rounded-md bg-surface-2 text-fg-subtle">
          {image ? <ImageIcon className="h-6 w-6" aria-hidden="true" /> : <FileUp className="h-6 w-6" aria-hidden="true" />}
        </span>
      )}
      <div className="flex flex-wrap gap-2">
        <input
          ref={fileRef}
          id={id}
          type="file"
          className="sr-only"
          accept={acceptFor(allowed, 'media', extensions)}
          aria-describedby={describedById}
          onChange={(e) => {
            void onFile(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        <Button size="sm" variant="secondary" loading={busy} icon={<FileUp className="h-4 w-4" aria-hidden="true" />} onClick={() => fileRef.current?.click()}>
          {busy ? t('admin.uploading') : value ? t('admin.replace') : t('admin.upload')}
        </Button>
        <Button size="sm" variant="ghost" icon={<Library className="h-4 w-4" aria-hidden="true" />} onClick={() => setPicker(true)}>
          {t('admin.chooseFromLibrary')}
        </Button>
        {value && (
          <Button size="sm" variant="ghost" icon={<Trash2 className="h-4 w-4" aria-hidden="true" />} onClick={() => onChange(null)}>
            {t('admin.remove')}
          </Button>
        )}
      </div>
      <MediaPickerDialog
        open={picker}
        onClose={() => setPicker(false)}
        filter={(a) => a.bucket === 'media' && (image ? a.mime_type.startsWith('image/') : !extensions || extensions.some((x) => a.path.toLowerCase().endsWith(`.${x}`)))}
        onSelect={(a) => {
          onChange(a.path);
          setPicker(false);
        }}
      />
    </div>
  );
}

// -------------------------------------------------------------- metrics ---

interface MetricRow {
  label_en: string;
  label_ar: string;
  value: string;
  note_en: string;
  note_ar: string;
}

export function MetricsInput({ id, value, onChange }: { id: string; value: unknown; onChange: (v: MetricRow[]) => void }) {
  const { t } = useI18n();
  const rows: MetricRow[] = Array.isArray(value)
    ? (value as Record<string, unknown>[]).map((m) => ({ label_en: str(m.label_en), label_ar: str(m.label_ar), value: str(m.value), note_en: str(m.note_en), note_ar: str(m.note_ar) }))
    : [];
  const set = (i: number, patch: Partial<MetricRow>) => onChange(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const move = (i: number, d: number) => {
    const next = [...rows];
    const [x] = next.splice(i, 1);
    next.splice(i + d, 0, x!);
    onChange(next);
  };
  return (
    <div id={id} className="flex flex-col gap-3">
      <p className="text-xs text-fg-subtle">{t('admin.metrics.help')}</p>
      {rows.map((r, i) => (
        <fieldset key={i} className="grid gap-2 rounded-lg border border-line p-3 @2xl:grid-cols-[1fr_1fr_8rem_auto]">
          <legend className="sr-only">{`#${i + 1}`}</legend>
          <Input aria-label={`${t('admin.metrics.label')} (${t('admin.english')})`} placeholder={`${t('admin.metrics.label')} · EN`} value={r.label_en} onChange={(e) => set(i, { label_en: e.target.value })} maxLength={120} lang="en" dir="ltr" />
          <Input aria-label={`${t('admin.metrics.label')} (${t('admin.arabic')})`} placeholder={`${t('admin.metrics.label')} · AR`} value={r.label_ar} onChange={(e) => set(i, { label_ar: e.target.value })} maxLength={120} lang="ar" dir="rtl" />
          <Input aria-label={t('admin.metrics.value')} placeholder={t('admin.metrics.value')} value={r.value} onChange={(e) => set(i, { value: e.target.value })} maxLength={60} required dir="ltr" />
          <div className="flex items-center gap-1">
            <Button size="icon" variant="ghost" aria-label={t('admin.moveUp')} disabled={i === 0} onClick={() => move(i, -1)}>
              <ArrowUp className="h-4 w-4" aria-hidden="true" />
            </Button>
            <Button size="icon" variant="ghost" aria-label={t('admin.moveDown')} disabled={i === rows.length - 1} onClick={() => move(i, 1)}>
              <ArrowDown className="h-4 w-4" aria-hidden="true" />
            </Button>
            <Button size="icon" variant="ghost" aria-label={t('admin.remove')} onClick={() => onChange(rows.filter((_, j) => j !== i))}>
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
          <Input aria-label={`${t('admin.metrics.note')} (${t('admin.english')})`} placeholder={`${t('admin.metrics.note')} · EN`} value={r.note_en} onChange={(e) => set(i, { note_en: e.target.value })} maxLength={300} lang="en" dir="ltr" className="@2xl:col-span-2" />
          <Input aria-label={`${t('admin.metrics.note')} (${t('admin.arabic')})`} placeholder={`${t('admin.metrics.note')} · AR`} value={r.note_ar} onChange={(e) => set(i, { note_ar: e.target.value })} maxLength={300} lang="ar" dir="rtl" className="@2xl:col-span-2" />
        </fieldset>
      ))}
      {rows.length < 20 && (
        <Button size="sm" variant="secondary" className="self-start" icon={<Plus className="h-4 w-4" aria-hidden="true" />} onClick={() => onChange([...rows, { label_en: '', label_ar: '', value: '', note_en: '', note_ar: '' }])}>
          {t('admin.metrics.add')}
        </Button>
      )}
    </div>
  );
}

// ----------------------------------------------------------------- json ---

export function JsonInput({ id, value, onChange, rows, describedById, onError }: { id: string; value: unknown; onChange: (v: unknown) => void; rows?: number; describedById?: string; onError: (msg: string | null) => void }) {
  const [text, setText] = useState(() => JSON.stringify(value ?? {}, null, 2));
  return (
    <Textarea
      id={id}
      dir="ltr"
      rows={rows ?? 5}
      className="font-mono text-xs"
      value={text}
      aria-describedby={describedById}
      onChange={(e) => {
        setText(e.target.value);
        try {
          const parsed: unknown = JSON.parse(e.target.value || '{}');
          if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) throw new Error('JSON object required');
          onError(null);
          onChange(parsed);
        } catch (err) {
          onError(err instanceof Error ? err.message : 'Invalid JSON');
        }
      }}
    />
  );
}

// ------------------------------------------------------------- relation ---

function RelationSelect({ id, value, onChange, field, describedById }: { id: string; value: string | null; onChange: (v: string | null) => void; field: FieldDef; describedById?: string }) {
  const { locale } = useI18n();
  const rel = field.relation!;
  const { data } = useQuery({
    queryKey: [...adminKeys.list(rel.table), 'options'],
    queryFn: async () => check(await db().from(rel.table).select(`id,${rel.label}_en,${rel.label}_ar`).order(rel.table === 'projects' ? 'sort_order' : 'sort_order').limit(1000)) as unknown as AnyRow[],
  });
  return (
    <Select id={id} value={value ?? ''} onChange={(e) => onChange(e.target.value || null)} aria-describedby={describedById}>
      <option value="">—</option>
      {(data ?? []).map((r) => (
        <option key={r.id} value={r.id}>
          {str(r[`${rel.label}_${locale}`]) || str(r[`${rel.label}_en`]) || str(r[`${rel.label}_ar`])}
        </option>
      ))}
    </Select>
  );
}

// ---------------------------------------------------------------- field ---

/** Renders one configured field (or a bilingual EN/AR pair). */
export function FieldRenderer({ field, values, setValue, errors, setError, isNew }: { field: FieldDef; values: Values; setValue: SetValue; errors: Record<string, string>; setError: (col: string, msg: string | null) => void; isNew: boolean }) {
  const { t } = useI18n();
  const bi = useBi();
  const baseId = useId();
  const label = bi(field.label);
  const help = field.help ? bi(field.help) : undefined;

  if (field.bilingual) {
    const langs: ('en' | 'ar')[] = ['en', 'ar'];
    const wide = field.type === 'markdown';
    return (
      <fieldset className="flex min-w-0 flex-col gap-2">
        <legend className="mb-1 text-sm font-semibold text-fg">
          {label}
          {field.requireOne && (
            <span className="text-danger" aria-hidden="true">
              {' '}
              *
            </span>
          )}
        </legend>
        <div className={cn('grid gap-3', !wide && '@3xl:grid-cols-2')}>
          {langs.map((lang) => {
            const col = `${field.name}_${lang}`;
            const id = `${baseId}-${lang}`;
            const v = str(values[col]);
            const error = errors[col];
            const desc = describedBy(id, error, help && lang === 'en');
            const langLabel = lang === 'en' ? t('admin.english') : t('admin.arabic');
            const common = { id, value: v, lang, dir: lang === 'ar' ? 'rtl' : 'ltr', 'aria-invalid': error ? true : undefined, 'aria-describedby': desc, maxLength: field.max } as const;
            return (
              <FieldShell key={lang} id={id} label={<span className="text-xs font-medium text-fg-muted">{langLabel}</span>} error={error} help={lang === 'en' ? help : undefined} counter={<Counter value={v} max={field.max} />}>
                {field.type === 'markdown' ? (
                  <MarkdownInput id={id} value={v} onChange={(x) => setValue(col, x)} lang={lang} max={field.max} invalid={!!error} describedById={desc} />
                ) : field.type === 'textarea' ? (
                  <Textarea {...common} rows={field.rows ?? 3} onChange={(e) => setValue(col, e.target.value)} />
                ) : (
                  <Input {...common} onChange={(e) => setValue(col, e.target.value)} />
                )}
              </FieldShell>
            );
          })}
        </div>
      </fieldset>
    );
  }

  const col = field.name;
  const id = baseId;
  const error = errors[col];
  const desc = describedBy(id, error, help);
  const value = values[col];

  let control: ReactNode;
  switch (field.type) {
    case 'boolean':
      return (
        <div className="flex flex-col gap-1">
          <label className="flex items-center gap-3 text-sm text-fg">
            <input id={id} type="checkbox" checked={value === true} onChange={(e) => setValue(col, e.target.checked)} className="h-4 w-4 accent-[var(--color-accent)]" aria-describedby={desc} />
            {label}
          </label>
          {help && (
            <p id={`${id}-help`} className="text-xs text-fg-subtle">
              {help}
            </p>
          )}
        </div>
      );
    case 'slug': {
      const source = str(values[field.source ?? 'title_en']);
      control = (
        <div className="flex gap-2">
          <Input id={id} dir="ltr" value={str(value)} maxLength={field.max} onChange={(e) => setValue(col, e.target.value.toLowerCase())} aria-invalid={error ? true : undefined} aria-describedby={desc} className="font-mono" />
          {(isNew || !value) && source && (
            <Button size="md" variant="ghost" onClick={() => setValue(col, slugify(source))}>
              {t('admin.generate')}
            </Button>
          )}
        </div>
      );
      break;
    }
    case 'url':
    case 'assetUrl':
      control = <Input id={id} type="url" inputMode="url" dir="ltr" placeholder="https://" value={str(value)} maxLength={field.max} onChange={(e) => setValue(col, e.target.value)} aria-invalid={error ? true : undefined} aria-describedby={desc} />;
      break;
    case 'date':
      control = <Input id={id} type="date" dir="ltr" value={str(value)} onChange={(e) => setValue(col, e.target.value || null)} aria-invalid={error ? true : undefined} aria-describedby={desc} />;
      break;
    case 'select':
      control = (
        <Select id={id} value={str(value)} onChange={(e) => setValue(col, e.target.value || null)} aria-invalid={error ? true : undefined} aria-describedby={desc}>
          {field.nullable && <option value="">—</option>}
          {(field.options ?? []).map((o) => (
            <option key={o} value={o}>
              {field.optionLabels?.[o] ? bi(field.optionLabels[o]) : field.optionPrefix ? t(`${field.optionPrefix}${o}` as MessageKey) : o}
            </option>
          ))}
        </Select>
      );
      break;
    case 'relation':
      control = <RelationSelect id={id} value={(value as string | null) ?? null} onChange={(v) => setValue(col, v)} field={field} describedById={desc} />;
      break;
    case 'email':
      control = <Input id={id} type="email" dir="ltr" autoComplete="email" value={str(value)} maxLength={254} onChange={(e) => setValue(col, e.target.value)} aria-invalid={error ? true : undefined} aria-describedby={desc} />;
      break;
    case 'number':
      control = <Input id={id} type="number" dir="ltr" inputMode="numeric" min={field.min} max={field.max} value={typeof value === 'number' ? value : str(value)} onChange={(e) => setValue(col, e.target.value === '' ? '' : Number(e.target.value))} aria-invalid={error ? true : undefined} aria-describedby={desc} className="max-w-40" />;
      break;
    case 'hosts':
      control = <TagsInput id={id} value={Array.isArray(value) ? (value as string[]) : []} onChange={(v) => setValue(col, v.map((x) => x.toLowerCase()))} describedById={desc} validate={(h) => isHost(h.toLowerCase())} />;
      break;
    case 'tags':
      control = <TagsInput id={id} value={Array.isArray(value) ? (value as string[]) : []} onChange={(v) => setValue(col, v)} describedById={desc} />;
      break;
    case 'lines':
      control = (
        <Textarea
          id={id}
          dir="ltr"
          rows={field.rows ?? 4}
          value={Array.isArray(value) ? (value as string[]).join('\n') : ''}
          onChange={(e) => setValue(col, e.target.value.split('\n'))}
          aria-describedby={desc}
          className="font-mono text-xs"
        />
      );
      break;
    case 'image':
    case 'file':
      control = <UploadInput id={id} value={(value as string | null) ?? null} onChange={(v) => setValue(col, v)} folder={field.folder ?? 'general'} kinds={field.kinds} extensions={field.extensions} image={field.type === 'image'} describedById={desc} />;
      break;
    case 'metrics':
      control = <MetricsInput id={id} value={value} onChange={(v) => setValue(col, v)} />;
      break;
    case 'json':
      control = <JsonInput id={id} value={value} onChange={(v) => setValue(col, v)} rows={field.rows} describedById={desc} onError={(msg) => setError(col, msg)} />;
      break;
    case 'textarea':
      control = <Textarea id={id} value={str(value)} rows={field.rows ?? 3} maxLength={field.max} onChange={(e) => setValue(col, e.target.value)} aria-describedby={desc} />;
      break;
    default:
      control = <Input id={id} value={str(value)} maxLength={field.max} onChange={(e) => setValue(col, e.target.value)} aria-invalid={error ? true : undefined} aria-describedby={desc} />;
  }

  return (
    <FieldShell id={id} label={label} help={help} error={error} required={field.required} counter={field.type === 'text' ? <Counter value={str(value)} max={field.max} /> : undefined}>
      {control}
    </FieldShell>
  );
}

