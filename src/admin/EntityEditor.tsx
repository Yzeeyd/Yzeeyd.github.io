import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ArrowLeft, Archive, Eye, ExternalLink, PencilLine, Save, Send, Trash2, Undo2 } from 'lucide-react';
import { useI18n } from '@/i18n';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { ErrorState, LoadingState } from '@/components/ui/Primitives';
import { useToast } from '@/components/ui/Toast';
import { AdminPage, useConfirmLeave, useUnsavedGuard } from './AdminLayout';
import { getEntity, type EntityDef } from './entities';
import { deleteRow, describeDbError, saveRow, useAdminRow, useInvalidate } from './data';
import { FieldRenderer, useBi, type Values } from './Fields';
import { effectiveStatus, normaliseForSave, validateEntity, type Errors } from './validation';
import { rowTitle, StatusBadge } from './EntityList';
import NotFound from './NotFound';

const ProjectMediaManager = lazy(() => import('./ProjectMediaManager'));
const EntityPreview = lazy(() => import('./EntityPreview'));

const str = (v: unknown) => (typeof v === 'string' ? v : '');

/** ISO timestamp → value for <input type="datetime-local"> in local time. */
export function toLocalInput(iso: unknown): string {
  if (typeof iso !== 'string' || !iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function fromLocalInput(v: string): string | null {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function emptyValues(entity: EntityDef): Values {
  const v: Values = { status: 'draft', published_at: null, ...entity.defaults };
  for (const s of entity.sections)
    for (const f of s.fields) {
      if (f.bilingual) {
        v[`${f.name}_en`] ??= '';
        v[`${f.name}_ar`] ??= '';
      } else if (!(f.name in v)) {
        v[f.name] = f.type === 'tags' || f.type === 'lines' || f.type === 'metrics' ? [] : f.type === 'json' ? {} : f.type === 'boolean' ? false : f.type === 'text' || f.type === 'slug' ? '' : null;
      }
    }
  return v;
}

export default function EntityEditorRoute() {
  const { entity: route, id } = useParams();
  const entity = getEntity(route);
  if (!entity) return <NotFound />;
  const rowId = id === 'new' ? undefined : id;
  return <EntityEditorLoader key={`${entity.key}:${id}`} entity={entity} id={rowId} />;
}

function EntityEditorLoader({ entity, id }: { entity: EntityDef; id?: string }) {
  const query = useAdminRow(entity.table, id);
  if (!id) return <EntityEditor entity={entity} initial={emptyValues(entity)} />;
  if (query.isLoading) return <LoadingState className="min-h-64" />;
  if (query.error) return <ErrorState error={query.error} onRetry={() => void query.refetch()} className="m-6" />;
  if (!query.data) return <NotFound />;
  return <EntityEditor entity={entity} initial={query.data} id={id} />;
}

function EntityEditor({ entity, initial, id }: { entity: EntityDef; initial: Values; id?: string }) {
  const { t, locale, formatDate } = useI18n();
  const bi = useBi();
  const { toast } = useToast();
  const navigate = useNavigate();
  const invalidate = useInvalidate();
  const confirmLeave = useConfirmLeave();
  const [values, setValues] = useState<Values>(initial);
  const [baseline, setBaseline] = useState(() => JSON.stringify(initial));
  const [errors, setErrors] = useState<Errors>({});
  const [fieldErrors, setFieldErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const [mode, setMode] = useState<'edit' | 'preview'>('edit');
  const isNew = !id;
  const dirty = JSON.stringify(values) !== baseline;
  useUnsavedGuard(dirty);
  const formRef = useRef<HTMLFormElement>(null);

  const setValue = useCallback((col: string, value: unknown) => {
    setValues((v) => ({ ...v, [col]: value }));
    setErrors((e) => {
      if (!e[col]) return e;
      const next = { ...e };
      delete next[col];
      return next;
    });
  }, []);
  const setFieldError = useCallback((col: string, msg: string | null) => {
    setFieldErrors((e) => {
      const next = { ...e };
      if (msg) next[col] = msg;
      else delete next[col];
      return next;
    });
  }, []);

  const save = async (patch: Values = {}) => {
    const next = { ...values, ...patch };
    const found = { ...validateEntity(entity, next, locale), ...fieldErrors };
    setErrors(found);
    if (Object.keys(found).length) {
      toast(t('admin.validation'), 'error');
      setMode('edit');
      requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    setSaving(true);
    try {
      const saved = await saveRow(entity.table, normaliseForSave(entity, next), id);
      setValues(saved);
      setBaseline(JSON.stringify(saved));
      invalidate();
      toast(t('admin.saved'), 'success');
      if (isNew) navigate(`/admin/${entity.route}/${saved.id}`, { replace: true });
    } catch (e) {
      toast(describeDbError(e, locale), 'error');
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!id || !window.confirm(t('admin.deleteConfirm', { name: rowTitle(entity, values, locale) }))) return;
    try {
      await deleteRow(entity.table, id);
      setBaseline(JSON.stringify(values));
      invalidate();
      toast(t('admin.deleted'), 'success');
      navigate(`/admin/${entity.route}`);
    } catch (e) {
      toast(describeDbError(e, locale), 'error');
    }
  };

  // Ctrl/Cmd+S saves.
  const saveRef = useRef(save);
  saveRef.current = save;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void saveRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const allErrors = { ...errors, ...fieldErrors };
  const status = effectiveStatus(values);
  const publicPath = !isNew && values.status === 'published' ? entity.publicPath?.(values) : null;
  const title = isNew ? `${t('admin.new')} · ${bi(entity.singular)}` : rowTitle(entity, values, locale);

  const back = (
    <Link
      to={`/admin/${entity.route}`}
      onClick={(e) => {
        if (!confirmLeave()) e.preventDefault();
      }}
      className="mb-3 inline-flex items-center gap-1.5 text-sm text-fg-muted hover:text-fg"
    >
      <ArrowLeft className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
      {t(entity.nav)}
    </Link>
  );

  const sections = useMemo(() => entity.sections, [entity]);

  return (
    <AdminPage
      back={back}
      title={<span dir="auto">{title}</span>}
      subtitle={
        <span className="flex flex-wrap items-center gap-2">
          {!isNew && <StatusBadge row={values} />}
          {dirty && <span className="text-signal">{t('admin.unsaved')}</span>}
          {!isNew && <span className="text-xs text-fg-subtle">{`${t('admin.updatedAt')} ${formatDate(str(values.updated_at))}`}</span>}
        </span>
      }
      actions={
        entity.preview && (
          <div role="tablist" aria-label={t('admin.preview')} className="inline-flex rounded-lg border border-line bg-surface-2 p-0.5">
            <button type="button" role="tab" aria-selected={mode === 'edit'} onClick={() => setMode('edit')} className={cn('inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm', mode === 'edit' ? 'bg-surface text-fg shadow-sm' : 'text-fg-muted')}>
              <PencilLine className="h-4 w-4" aria-hidden="true" />
              {t('admin.edit')}
            </button>
            <button type="button" role="tab" aria-selected={mode === 'preview'} onClick={() => setMode('preview')} className={cn('inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm', mode === 'preview' ? 'bg-surface text-fg shadow-sm' : 'text-fg-muted')}>
              <Eye className="h-4 w-4" aria-hidden="true" />
              {t('admin.preview')}
            </button>
          </div>
        )
      }
    >
      <div className="grid items-start gap-6 @5xl:grid-cols-[minmax(0,1fr)_17rem]">
        <div className="min-w-0">
          {mode === 'preview' && entity.preview ? (
            <Suspense fallback={<LoadingState />}>
              <div className="overflow-hidden rounded-xl border border-line">
                <p role="status" className="border-b border-line bg-signal-soft px-4 py-2 text-xs font-medium text-signal">
                  {t('admin.previewBanner')}
                </p>
                <EntityPreview kind={entity.preview} values={values} id={id} />
              </div>
            </Suspense>
          ) : (
            <form
              ref={formRef}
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
                        <FieldRenderer field={f} values={values} setValue={setValue} errors={allErrors} setError={setFieldError} isNew={isNew} />
                      </div>
                    ))}
                  </div>
                </section>
              ))}
              {entity.table === 'projects' && (
                <section className="rounded-xl border border-line bg-surface p-4 sm:p-5" aria-labelledby="media-manager-title">
                  <h2 id="media-manager-title" className="label-mono mb-1">
                    {t('admin.mediaManager')}
                  </h2>
                  <p className="mb-4 text-xs text-fg-subtle">{t('admin.mediaManagerHelp')}</p>
                  {id ? (
                    <Suspense fallback={<LoadingState />}>
                      <ProjectMediaManager projectId={id} />
                    </Suspense>
                  ) : (
                    <p className="text-sm text-fg-muted">{t('admin.saveFirst')}</p>
                  )}
                </section>
              )}
              <button type="submit" className="sr-only" tabIndex={-1}>
                {t('admin.save')}
              </button>
            </form>
          )}
        </div>

        <aside className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-4 @5xl:sticky @5xl:top-20" aria-label={t('admin.status')}>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="publish-status" className="text-sm font-medium">
              {t('admin.status')}
            </label>
            <select id="publish-status" value={str(values.status)} onChange={(e) => setValue('status', e.target.value)} className="h-10 rounded-lg border border-line bg-surface px-3 text-sm">
              <option value="draft">{t('admin.status.draft')}</option>
              <option value="published">{t('admin.status.published')}</option>
              <option value="archived">{t('admin.status.archived')}</option>
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="publish-at" className="text-sm font-medium">
              {locale === 'ar' ? 'تاريخ النشر' : 'Publication date'}
            </label>
            <input
              id="publish-at"
              type="datetime-local"
              dir="ltr"
              value={toLocalInput(values.published_at)}
              onChange={(e) => setValue('published_at', fromLocalInput(e.target.value))}
              className="h-10 rounded-lg border border-line bg-surface px-3 text-sm"
              aria-describedby="publish-at-help"
            />
            <p id="publish-at-help" className="text-xs text-fg-subtle">
              {locale === 'ar' ? 'اتركه فارغًا للنشر فورًا. التاريخ المستقبلي يجدول النشر.' : 'Leave empty to publish now. A future date schedules publication.'}
            </p>
            {status === 'scheduled' && <p className="text-xs font-medium text-info">{t('admin.status.scheduled')}</p>}
          </div>
          {entity.featured && (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={values.featured === true} onChange={(e) => setValue('featured', e.target.checked)} className="h-4 w-4 accent-[var(--color-accent)]" />
              {t('common.featured')}
            </label>
          )}
          <div className="flex flex-col gap-2 border-t border-line pt-4">
            <Button variant="primary" loading={saving} icon={<Save className="h-4 w-4" aria-hidden="true" />} onClick={() => void save()}>
              {saving ? t('admin.saving') : values.status === 'draft' ? t('admin.saveDraft') : t('admin.save')}
            </Button>
            {values.status !== 'published' ? (
              <Button variant="secondary" disabled={saving} icon={<Send className="h-4 w-4" aria-hidden="true" />} onClick={() => void save({ status: 'published' })}>
                {t('admin.publish')}
              </Button>
            ) : (
              <Button variant="secondary" disabled={saving} icon={<Undo2 className="h-4 w-4" aria-hidden="true" />} onClick={() => void save({ status: 'draft' })}>
                {t('admin.unpublish')}
              </Button>
            )}
            {!isNew && values.status !== 'archived' && (
              <Button variant="ghost" disabled={saving} icon={<Archive className="h-4 w-4" aria-hidden="true" />} onClick={() => void save({ status: 'archived' })}>
                {t('admin.archive')}
              </Button>
            )}
            <p className="text-center text-[0.68rem] text-fg-subtle">Ctrl/⌘ + S</p>
          </div>
          {publicPath && (
            <a href={`${import.meta.env.BASE_URL}${publicPath.replace(/^\//, '')}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm text-accent hover:underline">
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
              {t('admin.publicView')}
            </a>
          )}
          {!isNew && (
            <Button variant="ghost" className="text-danger" icon={<Trash2 className="h-4 w-4" aria-hidden="true" />} onClick={() => void remove()}>
              {t('admin.delete')}
            </Button>
          )}
        </aside>
      </div>
    </AdminPage>
  );
}

