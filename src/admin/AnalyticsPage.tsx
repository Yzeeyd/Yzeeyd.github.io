import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ShieldCheck, Trash2 } from 'lucide-react';
import { useI18n } from '@/i18n';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/Primitives';
import { Segmented } from '@/components/ui/Form';
import { useToast } from '@/components/ui/Toast';
import { getSupabase } from '@/lib/supabase';
import { AdminPage } from './AdminLayout';
import { adminKeys, describeDbError, getSingleton, useInvalidate } from './data';
import type { SiteSettings } from '@/types/content';

interface Summary {
  since: string;
  days: number;
  total_pageviews: number;
  total_events: number;
  daily: { day: string; views: number }[];
  top_paths: { path: string; views: number }[];
  top_referrers: { host: string; views: number }[];
  devices: Record<string, number>;
  locales: Record<string, number>;
  events: Record<string, number>;
}

const RANGES = ['7', '30', '90', '365'] as const;

function StatTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-line bg-surface p-4">
      <p className="text-xs text-fg-muted">{label}</p>
      <p className="mt-1 font-mono text-2xl font-semibold text-fg">{value}</p>
    </div>
  );
}

/** Single-series daily bar chart with per-bar hover/focus tooltip and a table view. */
function DailyChart({ data, label }: { data: Summary['daily']; label: string }) {
  const { formatNumber, formatDate } = useI18n();
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((d) => d.views));
  const W = 720;
  const H = 180;
  const pad = { top: 12, bottom: 22, left: 36, right: 8 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;
  const step = plotW / Math.max(1, data.length);
  const barW = Math.max(2, Math.min(18, step - 2));
  const ticks = [0, Math.ceil(max / 2), max];
  const active = hover != null ? data[hover] : null;

  return (
    <figure className="flex flex-col gap-2">
      <figcaption className="text-sm font-medium text-fg">{label}</figcaption>
      <div className="relative" dir="ltr">
        <svg viewBox={`0 0 ${W} ${H}`} className="h-48 w-full" role="img" aria-label={label} onMouseLeave={() => setHover(null)}>
          {ticks.map((tk) => {
            const y = pad.top + plotH - (tk / max) * plotH;
            return (
              <g key={tk}>
                <line x1={pad.left} x2={W - pad.right} y1={y} y2={y} className="stroke-line" strokeWidth={1} />
                <text x={pad.left - 6} y={y + 3} textAnchor="end" className="fill-fg-subtle text-[10px]">
                  {formatNumber(tk)}
                </text>
              </g>
            );
          })}
          {data.map((d, i) => {
            const h = (d.views / max) * plotH;
            const x = pad.left + i * step + (step - barW) / 2;
            const y = pad.top + plotH - h;
            const r = Math.min(4, barW / 2, h);
            return (
              <g key={d.day} onMouseEnter={() => setHover(i)}>
                {/* Hit target larger than the mark. */}
                <rect x={pad.left + i * step} y={pad.top} width={step} height={plotH} fill="transparent" />
                {h > 0 && (
                  <path
                    d={`M${x},${pad.top + plotH} V${y + r} Q${x},${y} ${x + r},${y} H${x + barW - r} Q${x + barW},${y} ${x + barW},${y + r} V${pad.top + plotH} Z`}
                    className={hover === i ? 'fill-accent' : 'fill-accent/70'}
                  />
                )}
              </g>
            );
          })}
          {[0, Math.floor((data.length - 1) / 2), data.length - 1]
            .filter((i, idx, arr) => data[i] && arr.indexOf(i) === idx)
            .map((i) => (
              <text key={i} x={pad.left + i * step + step / 2} y={H - 6} textAnchor="middle" className="fill-fg-subtle text-[10px]">
                {formatDate(data[i]!.day)}
              </text>
            ))}
        </svg>
        {active && hover != null && (
          <div
            role="status"
            className="pointer-events-none absolute top-0 rounded-md border border-line bg-surface px-2 py-1 text-xs shadow"
            style={{ left: `${((pad.left + hover * step + step / 2) / W) * 100}%`, transform: 'translateX(-50%)' }}
          >
            <span className="text-fg-muted">{formatDate(active.day)}</span> · <span className="font-mono text-fg">{formatNumber(active.views)}</span>
          </div>
        )}
      </div>
      <details className="text-xs text-fg-muted">
        <summary className="cursor-pointer">Table</summary>
        <table className="mt-2 w-full max-w-sm text-start">
          <tbody>
            {data.map((d) => (
              <tr key={d.day} className="border-b border-line">
                <td className="py-0.5">{formatDate(d.day)}</td>
                <td className="py-0.5 text-end font-mono">{formatNumber(d.views)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

/** Ranked list with proportional bars (magnitude, single hue; text stays in text inks). */
function RankedList({ title, rows }: { title: string; rows: { label: string; value: number }[] }) {
  const { t, formatNumber } = useI18n();
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <section className="rounded-xl border border-line bg-surface p-4" aria-label={title}>
      <h2 className="mb-3 text-sm font-medium text-fg">{title}</h2>
      {rows.length === 0 ? (
        <p className="text-xs text-fg-subtle">{t('admin.analytics.none')}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {rows.map((r) => (
            <li key={r.label} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1">
              <span className="truncate font-mono text-xs text-fg" dir="ltr">
                {r.label}
              </span>
              <span className="font-mono text-xs text-fg-muted">{formatNumber(r.value)}</span>
              <span className="col-span-2 h-1.5 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
                <span className="block h-full rounded-full bg-accent/70" style={{ width: `${(r.value / max) * 100}%` }} />
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

const entries = (o: Record<string, number> | null | undefined) =>
  Object.entries(o ?? {})
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value);

export default function AnalyticsPage() {
  const { t, locale, formatNumber } = useI18n();
  const { toast } = useToast();
  const invalidate = useInvalidate();
  const [range, setRange] = useState<(typeof RANGES)[number]>('30');
  const days = Number(range);
  const settings = useQuery({ queryKey: adminKeys.singleton('site_settings'), queryFn: () => getSingleton<SiteSettings>('site_settings') });
  const query = useQuery({
    queryKey: adminKeys.analytics(days),
    queryFn: async () => {
      const { data, error } = await getSupabase().rpc('analytics_summary', { p_days: days });
      if (error) throw new Error(error.message);
      return data as unknown as Summary;
    },
  });
  const purge = useMutation({
    mutationFn: async () => {
      const { data, error } = await getSupabase().rpc('purge_analytics');
      if (error) throw new Error(error.message);
      return data as number;
    },
    onSuccess: (n) => {
      toast(t('admin.analytics.purged', { n }), 'success');
      invalidate();
    },
    onError: (e) => toast(describeDbError(e, locale), 'error'),
  });

  const s = query.data;
  return (
    <AdminPage
      title={t('admin.analytics.title')}
      subtitle={
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="h-4 w-4 text-accent" aria-hidden="true" />
          {t('admin.analytics.privacy')}
        </span>
      }
      actions={
        <Segmented
          label={t('admin.analytics.range')}
          value={range}
          onChange={setRange}
          options={RANGES.map((r) => ({ value: r, label: t('admin.analytics.days', { n: r }) }))}
        />
      }
    >
      {settings.data && !settings.data.analytics_enabled && <p className="mb-4 rounded-lg border border-signal/40 bg-signal-soft px-3 py-2 text-sm text-signal">{t('admin.analytics.disabled')}</p>}
      {query.isLoading ? (
        <LoadingState />
      ) : query.error ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : !s ? (
        <EmptyState title={t('admin.analytics.none')} />
      ) : (
        <div className="flex flex-col gap-4">
          <div className="grid gap-3 @2xl:grid-cols-4">
            <StatTile label={t('admin.analytics.pageviews')} value={formatNumber(s.total_pageviews)} />
            <StatTile label={t('admin.analytics.events')} value={formatNumber(s.total_events)} />
            <StatTile label="CV" value={formatNumber(s.events.cv_download ?? 0)} />
            <StatTile label={t('app.playground')} value={formatNumber(s.events.demo_run ?? 0)} />
          </div>
          <section className="rounded-xl border border-line bg-surface p-4">
            {s.total_pageviews === 0 ? <p className="text-sm text-fg-subtle">{t('admin.analytics.none')}</p> : <DailyChart data={s.daily} label={t('admin.analytics.pageviews')} />}
          </section>
          <div className="grid gap-4 @3xl:grid-cols-2">
            <RankedList title={t('admin.analytics.topPages')} rows={s.top_paths.map((p) => ({ label: p.path, value: p.views }))} />
            <RankedList title={t('admin.analytics.referrers')} rows={s.top_referrers.map((p) => ({ label: p.host, value: p.views }))} />
            <RankedList title={t('admin.analytics.devices')} rows={entries(s.devices)} />
            <RankedList title={t('admin.analytics.locales')} rows={entries(s.locales)} />
          </div>
          <div>
            <Button
              variant="ghost"
              icon={<Trash2 className="h-4 w-4" aria-hidden="true" />}
              loading={purge.isPending}
              onClick={() => {
                if (window.confirm(t('admin.analytics.purge'))) purge.mutate();
              }}
            >
              {t('admin.analytics.purge')}
            </Button>
          </div>
        </div>
      )}
    </AdminPage>
  );
}
