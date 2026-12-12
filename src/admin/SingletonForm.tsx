import { useCallback, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Save } from 'lucide-react';
import { useI18n } from '@/i18n';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { ErrorState, LoadingState } from '@/components/ui/Primitives';
import { useToast } from '@/components/ui/Toast';
import { AdminPage, useUnsavedGuard } from './AdminLayout';
import type { EntityDef, SectionDef } from './entities';
import { adminKeys, describeDbError, getSingleton, saveSingleton, useInvalidate } from './data';
import { FieldRenderer, useBi, type Values } from './Fields';
import { normaliseForSave, validateEntity, type Errors } from './validation';

/** Wraps singleton sections in the minimal EntityDef shape the validators expect. */
function asEntity(sections: SectionDef[]): EntityDef {
  return { sections, featured: false } as unknown as EntityDef;
}

export function SingletonPage({
  table,
  title,
  intro,
  sections,
  afterSave,
}: {
  table: 'profile' | 'site_settings';
  title: string;
  intro?: ReactNode;
  sections: SectionDef[];
  afterSave?: (before: Values, after: Values) => Promise<void>;
}) {
  const query = useQuery({ queryKey: adminKeys.singleton(table), queryFn: () => getSingleton<Values>(table) });
  if (query.isLoading) return <LoadingState className="min-h-64" />;
  if (query.error || !query.data) return <ErrorState error={query.error} onRetry={() => void query.refetch()} className="m-6" />;
  return <SingletonForm key={String(query.dataUpdatedAt)} table={table} title={title} intro={intro} sections={sections} initial={query.data} afterSave={afterSave} />;
}

function SingletonForm({ table, title, intro, sections, initial, afterSave }: { table: 'profile' | 'site_settings'; title: string; intro?: ReactNode; sections: SectionDef[]; initial: Values; afterSave?: (before: Values, after: Values) => Promise<void> }) {
  const { t, locale } = useI18n();
  const bi = useBi();
  const { toast } = useToast();
  const invalidate = useInvalidate();
  const [values, setValues] = useState(initial);
  const [baseline, setBaseline] = useState(() => JSON.stringify(initial));
  const [errors, setErrors] = useState<Errors>({});
  const [fieldErrors, setFieldErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const dirty = JSON.stringify(values) !== baseline;
  useUnsavedGuard(dirty);
  const entity = asEntity(sections);

  const setValue = useCallback((col: string, v: unknown) => setValues((x) => ({ ...x, [col]: v })), []);
  const setFieldError = useCallback((col: string, msg: string | null) => {
    setFieldErrors((e) => {
      const next = { ...e };
      if (msg) next[col] = msg;
      else delete next[col];
      return next;
    });
  }, []);

  const save = async () => {
    const found = { ...validateEntity(entity, values, locale), ...fieldErrors };
    setErrors(found);
    if (Object.keys(found).length) {
      toast(t('admin.validation'), 'error');
      return;
    }
    setSaving(true);
    try {
      const payload = normaliseForSave(entity, values);
      delete payload.published_at;
      delete payload.featured;
      delete payload.status;
      const saved = (await saveSingleton(table, payload)) as Values;
      const before = JSON.parse(baseline) as Values;
      setValues(saved);
      setBaseline(JSON.stringify(saved));
      if (afterSave) await afterSave(before, saved);
      invalidate();
      toast(t('admin.saved'), 'success');
    } catch (e) {
      toast(describeDbError(e, locale), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminPage
      title={title}
      subtitle={dirty ? <span className="text-signal">{t('admin.unsaved')}</span> : intro}
      actions={
        <Button variant="primary" loading={saving} icon={<Save className="h-4 w-4" aria-hidden="true" />} onClick={() => void save()}>
          {saving ? t('admin.saving') : t('admin.save')}
        </Button>
      }
    >
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
        className="flex flex-col gap-6"
      >
        {sections.map((section) => (
          <section key={section.title.en} className="rounded-xl border border-line bg-surface p-4 sm:p-5" aria-label={bi(section.title)}>
            <h2 className="label-mono mb-4">{bi(section.title)}</h2>
            <div className="grid gap-5 @3xl:grid-cols-2">
              {section.fields.map((f) => (
                <div key={f.name} className={cn('min-w-0', !f.half && '@3xl:col-span-2')}>
                  <FieldRenderer field={f} values={values} setValue={setValue} errors={{ ...errors, ...fieldErrors }} setError={setFieldError} isNew={false} />
                </div>
              ))}
            </div>
          </section>
        ))}
        <button type="submit" className="sr-only" tabIndex={-1}>
          {t('admin.save')}
        </button>
      </form>
    </AdminPage>
  );
}
