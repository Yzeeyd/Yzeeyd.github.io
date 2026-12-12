import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, Circle, FilePlus2, FileUp, FolderPlus } from 'lucide-react';
import { useI18n } from '@/i18n';
import { ButtonLink } from '@/components/ui/Button';
import { ErrorState, LoadingState } from '@/components/ui/Primitives';
import type { Profile } from '@/types/content';
import { AdminPage } from './AdminLayout';
import { ENTITIES, type EntityDef } from './entities';
import { adminKeys, check, db, getSingleton, type AnyRow } from './data';
import { effectiveStatus } from './validation';
import { rowTitle, StatusBadge } from './EntityList';

interface Overview {
  entity: EntityDef;
  rows: AnyRow[];
}

async function fetchOverview(): Promise<Overview[]> {
  return Promise.all(
    ENTITIES.map(async (entity) => {
      const f = entity.titleField;
      const rows = check(await db().from(entity.table).select(`id,status,published_at,updated_at,${f}_en,${f}_ar`).order('updated_at', { ascending: false }).limit(1000)) as unknown as AnyRow[];
      return { entity, rows };
    }),
  );
}

export default function Dashboard() {
  const { t, locale, formatDate } = useI18n();
  const overview = useQuery({ queryKey: [...adminKeys.all, 'overview'], queryFn: fetchOverview });
  const profile = useQuery({ queryKey: adminKeys.singleton('profile'), queryFn: () => getSingleton<Profile>('profile') });

  if (overview.isLoading) return <LoadingState className="min-h-64" />;
  if (overview.error) return <ErrorState error={overview.error} onRetry={() => void overview.refetch()} className="m-6" />;
  const data = overview.data ?? [];
  const recent = data
    .flatMap((o) => o.rows.map((row) => ({ entity: o.entity, row })))
    .sort((a, b) => String(b.row.updated_at).localeCompare(String(a.row.updated_at)))
    .slice(0, 8);
  const p = profile.data;
  const publishedProjects = data.find((o) => o.entity.table === 'projects')?.rows.filter((r) => effectiveStatus(r) === 'published').length ?? 0;
  const checklist = [
    { done: !!(p?.full_name_en || p?.full_name_ar), label: locale === 'ar' ? 'أكمل الملف الشخصي' : 'Complete your profile', to: '/admin/profile' },
    { done: !!(p?.cv_path_en || p?.cv_path_ar), label: locale === 'ar' ? 'ارفع السيرة الذاتية (PDF)' : 'Upload your CV (PDF)', to: '/admin/profile' },
    { done: !!(p?.github_url && p?.linkedin_url), label: locale === 'ar' ? 'أضف روابط GitHub وLinkedIn' : 'Add GitHub and LinkedIn links', to: '/admin/profile' },
    { done: publishedProjects > 0, label: locale === 'ar' ? 'انشر مشروعك الأول' : 'Publish your first project', to: '/admin/projects/new' },
  ];

  return (
    <AdminPage title={t('admin.dashboard')}>
      <div className="flex flex-col gap-6">
        <section aria-labelledby="quick-title" className="flex flex-wrap gap-2">
          <h2 id="quick-title" className="sr-only">
            {t('admin.quickActions')}
          </h2>
          <ButtonLink to="/admin/projects/new" variant="primary" icon={<FolderPlus className="h-4 w-4" aria-hidden="true" />}>
            {t('admin.new')} · {locale === 'ar' ? 'مشروع' : 'Project'}
          </ButtonLink>
          <ButtonLink to="/admin/posts/new" icon={<FilePlus2 className="h-4 w-4" aria-hidden="true" />}>
            {t('admin.new')} · {locale === 'ar' ? 'مقال' : 'Article'}
          </ButtonLink>
          <ButtonLink to="/admin/profile" icon={<FileUp className="h-4 w-4" aria-hidden="true" />}>
            {t('admin.profile.cv')}
          </ButtonLink>
        </section>

        {checklist.some((c) => !c.done) && (
          <section aria-labelledby="setup-title" className="rounded-xl border border-line bg-surface p-4">
            <h2 id="setup-title" className="mb-3 text-sm font-medium">
              {locale === 'ar' ? 'قائمة الإعداد' : 'Setup checklist'}
            </h2>
            <ul className="grid gap-2 @2xl:grid-cols-2">
              {checklist.map((c) => (
                <li key={c.label}>
                  <Link to={c.to} className="flex items-center gap-2 text-sm hover:text-accent">
                    {c.done ? <CheckCircle2 className="h-4 w-4 text-accent" aria-hidden="true" /> : <Circle className="h-4 w-4 text-fg-subtle" aria-hidden="true" />}
                    <span className={c.done ? 'text-fg-muted line-through' : 'text-fg'}>{c.label}</span>
                    <span className="sr-only">{c.done ? t('common.yes') : t('common.no')}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section aria-labelledby="overview-title">
          <h2 id="overview-title" className="label-mono mb-3">
            {t('admin.overview')}
          </h2>
          <ul className="grid gap-3 @2xl:grid-cols-2 @4xl:grid-cols-3">
            {data.map(({ entity, rows }) => {
              const published = rows.filter((r) => effectiveStatus(r) === 'published').length;
              const drafts = rows.filter((r) => r.status === 'draft').length;
              return (
                <li key={entity.key}>
                  <Link to={`/admin/${entity.route}`} className="flex items-center gap-3 rounded-xl border border-line bg-surface p-4 hover:border-accent">
                    <entity.icon className="h-5 w-5 text-accent" aria-hidden="true" />
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium text-fg">{t(entity.nav)}</span>
                      <span className="block text-xs text-fg-muted">
                        {t('admin.counts.published', { n: published })} · {t('admin.counts.drafts', { n: drafts })}
                      </span>
                    </span>
                    <span className="font-mono text-xl text-fg">{rows.length}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>

        {recent.length > 0 && (
          <section aria-labelledby="recent-title" className="rounded-xl border border-line bg-surface p-4">
            <h2 id="recent-title" className="label-mono mb-3">
              {t('admin.recentlyUpdated')}
            </h2>
            <ul className="divide-y divide-line">
              {recent.map(({ entity, row }) => (
                <li key={`${entity.key}:${row.id}`} className="flex flex-wrap items-center gap-2 py-2 text-sm">
                  <entity.icon className="h-4 w-4 text-fg-subtle" aria-hidden="true" />
                  <Link to={`/admin/${entity.route}/${row.id}`} className="min-w-0 flex-1 truncate hover:text-accent" dir="auto">
                    {rowTitle(entity, row, locale)}
                  </Link>
                  <StatusBadge row={row} />
                  <span className="text-xs text-fg-subtle">{formatDate(String(row.updated_at))}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </AdminPage>
  );
}
