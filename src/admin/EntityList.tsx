import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { Reorder, useDragControls } from 'framer-motion';
import { ArrowDown, ArrowUp, Eye, EyeOff, ExternalLink, GripVertical, Pencil, Plus, Star, Trash2, Wand2 } from 'lucide-react';
import { useI18n, type MessageKey } from '@/i18n';
import { cn } from '@/lib/utils';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Badge, EmptyState, ErrorState, LoadingState } from '@/components/ui/Primitives';
import { SearchInput, Select } from '@/components/ui/Form';
import { useToast } from '@/components/ui/Toast';
import { BUILTIN_DIGIT_DEMO } from '@/features/ai/builtin';
import { AdminPage } from './AdminLayout';
import { getEntity, type EntityDef } from './entities';
import { deleteRow, describeDbError, patchRow, reorderRows, saveRow, useAdminList, useInvalidate, type AnyRow } from './data';
import { effectiveStatus } from './validation';
import NotFound from './NotFound';

const str = (v: unknown) => (typeof v === 'string' ? v : '');

export function rowTitle(entity: EntityDef, row: Record<string, unknown>, locale: 'en' | 'ar'): string {
  const f = entity.titleField;
  return str(row[`${f}_${locale}`]) || str(row[`${f}_en`]) || str(row[`${f}_ar`]) || '—';
}

const STATUS_TONE = { draft: 'neutral', published: 'accent', scheduled: 'info', archived: 'signal' } as const;

export function StatusBadge({ row }: { row: Record<string, unknown> }) {
  const { t } = useI18n();
  const s = effectiveStatus(row);
  return <Badge tone={STATUS_TONE[s]}>{t(`admin.status.${s}` as MessageKey)}</Badge>;
}

export default function EntityListRoute() {
  const { entity: route } = useParams();
  const entity = getEntity(route);
  if (!entity) return <NotFound />;
  return <EntityList key={entity.key} entity={entity} />;
}

function EntityList({ entity }: { entity: EntityDef }) {
  const { t, locale, formatDate } = useI18n();
  const { toast } = useToast();
  const invalidate = useInvalidate();
  const query = useAdminList(entity.table);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  const [order, setOrder] = useState<string[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);

  const rows = useMemo(() => query.data ?? [], [query.data]);
  useEffect(() => setOrder(rows.map((r) => r.id)), [rows]);
  const byId = useMemo(() => new Map(rows.map((r) => [r.id, r])), [rows]);

  const filtering = q.trim() !== '' || status !== 'all';
  const visible = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return order
      .map((id) => byId.get(id))
      .filter((r): r is AnyRow => !!r)
      .filter((r) => status === 'all' || effectiveStatus(r) === status)
      .filter((r) => !needle || [`${entity.titleField}_en`, `${entity.titleField}_ar`, 'slug'].some((k) => str(r[k]).toLowerCase().includes(needle)));
  }, [order, byId, q, status, entity.titleField]);

  const canReorder = entity.sortable && !filtering;

  const persistOrder = async (ids: string[]) => {
    try {
      await reorderRows(entity.table, ids);
      toast(t('admin.orderSaved'), 'success');
      invalidate();
    } catch (e) {
      toast(describeDbError(e, locale), 'error');
      setOrder(rows.map((r) => r.id));
    }
  };

  const move = (id: string, delta: number) => {
    const i = order.indexOf(id);
    const j = i + delta;
    if (i < 0 || j < 0 || j >= order.length) return;
    const next = [...order];
    [next[i], next[j]] = [next[j]!, next[i]!];
    setOrder(next);
    void persistOrder(next);
  };

  const act = async (row: AnyRow, fn: () => Promise<void>, ok: string) => {
    setBusyId(row.id);
    try {
      await fn();
      toast(ok, 'success');
      invalidate();
    } catch (e) {
      toast(describeDbError(e, locale), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const addBuiltin = async () => {
    try {
      await saveRow('ai_demos', { ...BUILTIN_DIGIT_DEMO, sort_order: rows.length });
      toast(t('admin.saved'), 'success');
      invalidate();
    } catch (e) {
      toast(describeDbError(e, locale), 'error');
    }
  };

  const bi = (b: { en: string; ar: string }) => b[locale];

  return (
    <AdminPage
      title={t(entity.nav)}
      subtitle={canReorder ? t('admin.dragToReorder') : undefined}
      actions={
        <>
          {entity.table === 'ai_demos' && !rows.some((r) => r.slug === BUILTIN_DIGIT_DEMO.slug) && (
            <Button icon={<Wand2 className="h-4 w-4" aria-hidden="true" />} onClick={() => void addBuiltin()} title={t('admin.demos.builtinHelp')}>
              {t('admin.demos.builtin')}
            </Button>
          )}
          <ButtonLink to={`/admin/${entity.route}/new`} variant="primary" icon={<Plus className="h-4 w-4" aria-hidden="true" />}>
            {t('admin.new')} · {bi(entity.singular)}
          </ButtonLink>
        </>
      }
    >
      <div className="mb-4 flex flex-wrap gap-3">
        <SearchInput label={t('admin.searchList')} value={q} onChange={(e) => setQ(e.target.value)} className="min-w-56 flex-1" />
        <Select aria-label={t('admin.status')} value={status} onChange={(e) => setStatus(e.target.value)} className="w-44">
          <option value="all">{t('common.all')}</option>
          {(['draft', 'published', 'scheduled', 'archived'] as const).map((s) => (
            <option key={s} value={s}>
              {t(`admin.status.${s}`)}
            </option>
          ))}
        </Select>
      </div>

      {query.isLoading ? (
        <LoadingState />
      ) : query.error ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : visible.length === 0 ? (
        <EmptyState title={t('admin.emptyList')} icon={<entity.icon className="h-7 w-7" aria-hidden="true" />} />
      ) : (
        <Reorder.Group
          as="ul"
          axis="y"
          values={order}
          onReorder={canReorder ? setOrder : () => {}}
          className="flex flex-col gap-2"
          aria-label={t(entity.nav)}
        >
          {visible.map((row, index) => (
            <Row
              key={row.id}
              row={row}
              entity={entity}
              canReorder={canReorder}
              first={index === 0}
              last={index === visible.length - 1}
              busy={busyId === row.id}
              onMove={(d) => move(row.id, d)}
              onDragDone={() => {
                const serverOrder = rows.map((r) => r.id).join();
                if (order.join() !== serverOrder) void persistOrder(order);
              }}
              onToggleFeatured={() => void act(row, () => patchRow(entity.table, row.id, { featured: !row.featured }), t('admin.saved'))}
              onTogglePublish={() =>
                void act(
                  row,
                  () => patchRow(entity.table, row.id, row.status === 'published' ? { status: 'draft' } : { status: 'published' }),
                  row.status === 'published' ? t('admin.status.draft') : t('admin.status.published'),
                )
              }
              onDelete={() => {
                if (window.confirm(t('admin.deleteConfirm', { name: rowTitle(entity, row, locale) }))) void act(row, () => deleteRow(entity.table, row.id), t('admin.deleted'));
              }}
              updated={formatDate(str(row.updated_at))}
            />
          ))}
        </Reorder.Group>
      )}
    </AdminPage>
  );
}

function Row({
  row,
  entity,
  canReorder,
  first,
  last,
  busy,
  onMove,
  onDragDone,
  onToggleFeatured,
  onTogglePublish,
  onDelete,
  updated,
}: {
  row: AnyRow;
  entity: EntityDef;
  canReorder: boolean;
  first: boolean;
  last: boolean;
  busy: boolean;
  onMove: (d: number) => void;
  onDragDone: () => void;
  onToggleFeatured: () => void;
  onTogglePublish: () => void;
  onDelete: () => void;
  updated: string;
}) {
  const { t, locale } = useI18n();
  const controls = useDragControls();
  const title = rowTitle(entity, row, locale);
  const subtitle = entity.subtitle?.(row);
  const publicPath = row.status === 'published' ? entity.publicPath?.(row) : null;
  const published = row.status === 'published';

  return (
    <Reorder.Item
      as="li"
      value={row.id}
      dragListener={false}
      dragControls={controls}
      onDragEnd={onDragDone}
      className={cn('flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface p-3', busy && 'opacity-60')}
    >
      {canReorder && (
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            className="cursor-grab touch-none rounded p-1 text-fg-subtle hover:text-fg active:cursor-grabbing"
            onPointerDown={(e) => controls.start(e)}
            aria-hidden="true"
            tabIndex={-1}
          >
            <GripVertical className="h-4 w-4" />
          </button>
          <div className="flex flex-col">
            <button type="button" className="rounded p-0.5 text-fg-subtle hover:text-fg disabled:opacity-30" aria-label={`${t('admin.moveUp')}: ${title}`} disabled={first} onClick={() => onMove(-1)}>
              <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button type="button" className="rounded p-0.5 text-fg-subtle hover:text-fg disabled:opacity-30" aria-label={`${t('admin.moveDown')}: ${title}`} disabled={last} onClick={() => onMove(1)}>
              <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <Link to={`/admin/${entity.route}/${row.id}`} className="truncate font-medium text-fg hover:text-accent" dir="auto">
            {title}
          </Link>
          <StatusBadge row={row} />
          {row.featured === true && (
            <Badge tone="signal">
              <Star className="h-3 w-3" aria-hidden="true" />
              {t('common.featured')}
            </Badge>
          )}
        </div>
        <p className="mt-0.5 truncate text-xs text-fg-subtle">
          {subtitle ? `${subtitle} · ` : ''}
          {t('admin.updatedAt')} {updated}
          {typeof row.slug === 'string' && <span className="font-mono" dir="ltr">{` · /${row.slug}`}</span>}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-1">
        {entity.featured && (
          <Button size="icon" variant="ghost" aria-pressed={row.featured === true} aria-label={`${row.featured ? t('admin.unfeature') : t('admin.feature')}: ${title}`} onClick={onToggleFeatured} disabled={busy}>
            <Star className={cn('h-4 w-4', row.featured === true && 'fill-signal text-signal')} aria-hidden="true" />
          </Button>
        )}
        <Button size="sm" variant="ghost" icon={published ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />} onClick={onTogglePublish} disabled={busy} aria-label={`${published ? t('admin.unpublish') : t('admin.publish')}: ${title}`}>
          <span className="hidden @3xl:inline">{published ? t('admin.unpublish') : t('admin.publish')}</span>
        </Button>
        {publicPath && (
          <a href={`${import.meta.env.BASE_URL}${publicPath.replace(/^\//, '')}`} target="_blank" rel="noopener noreferrer" className="rounded-lg p-2 text-fg-muted hover:bg-surface-2 hover:text-fg" aria-label={`${t('admin.publicView')}: ${title}`}>
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </a>
        )}
        <ButtonLink to={`/admin/${entity.route}/${row.id}`} size="sm" variant="secondary" icon={<Pencil className="h-4 w-4" aria-hidden="true" />} aria-label={`${t('admin.edit')}: ${title}`}>
          <span className="hidden @3xl:inline">{t('admin.edit')}</span>
        </ButtonLink>
        <Button size="icon" variant="ghost" aria-label={`${t('admin.delete')}: ${title}`} onClick={onDelete} disabled={busy}>
          <Trash2 className="h-4 w-4 text-danger" aria-hidden="true" />
        </Button>
      </div>
    </Reorder.Item>
  );
}
