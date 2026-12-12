import { useMemo, useRef, useState } from 'react';
import { Copy, Download, FileText, FileUp, Lock, Trash2 } from 'lucide-react';
import { useI18n } from '@/i18n';
import { formatBytes } from '@/lib/utils';
import { acceptFor, MEDIA_FOLDERS, PRIVATE_FOLDERS, type Bucket, type UploadKind } from '@/lib/uploads';
import { mediaUrl } from '@/lib/supabase';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { EmptyState, LoadingState, ErrorState, Badge } from '@/components/ui/Primitives';
import { Field, Input, SearchInput, Segmented, Select } from '@/components/ui/Form';
import { useToast } from '@/components/ui/Toast';
import type { MediaAsset } from '@/types/content';
import { describeDbError, patchRow, removeFile, signedUrl, uploadFile, useInvalidate, useMediaAssets } from './data';
import { AdminPage } from './AdminLayout';

const ALL_KINDS: UploadKind[] = ['image', 'document', 'model', 'data'];

function Thumb({ asset }: { asset: MediaAsset }) {
  if (asset.bucket === 'media' && asset.mime_type.startsWith('image/')) {
    return <img src={mediaUrl(asset.path) ?? ''} alt={asset.alt_en || ''} loading="lazy" className="h-full w-full object-cover" />;
  }
  return (
    <span className="flex h-full w-full flex-col items-center justify-center gap-1 text-fg-subtle">
      {asset.bucket === 'private' ? <Lock className="h-6 w-6" aria-hidden="true" /> : <FileText className="h-6 w-6" aria-hidden="true" />}
      <span className="font-mono text-[0.65rem] uppercase">{asset.path.split('.').pop()}</span>
    </span>
  );
}

function AssetGrid({ assets, onPick, selectable }: { assets: MediaAsset[]; onPick: (a: MediaAsset) => void; selectable?: boolean }) {
  const { t } = useI18n();
  return (
    <ul className="grid grid-cols-2 gap-3 @xl:grid-cols-3 @3xl:grid-cols-4 @5xl:grid-cols-6">
      {assets.map((a) => (
        <li key={a.id}>
          <button type="button" onClick={() => onPick(a)} className="group flex w-full flex-col overflow-hidden rounded-lg border border-line bg-surface text-start hover:border-accent">
            <span className="aspect-[4/3] w-full overflow-hidden bg-surface-2">
              <Thumb asset={a} />
            </span>
            <span className="flex flex-col gap-0.5 p-2">
              <span className="truncate text-xs font-medium text-fg" dir="auto">
                {a.file_name}
              </span>
              <span className="font-mono text-[0.65rem] text-fg-subtle">
                {formatBytes(a.size_bytes)}
                {a.width ? ` · ${a.width}×${a.height}` : ''}
              </span>
              {selectable && <span className="text-xs text-accent opacity-0 group-hover:opacity-100">{t('admin.library.select')}</span>}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Dialog to choose an existing asset (used by image/file fields). */
export function MediaPickerDialog({ open, onClose, onSelect, filter }: { open: boolean; onClose: () => void; onSelect: (a: MediaAsset) => void; filter?: (a: MediaAsset) => boolean }) {
  const { t } = useI18n();
  const query = useMediaAssets();
  const [q, setQ] = useState('');
  const assets = useMemo(
    () => (query.data ?? []).filter((a) => (!filter || filter(a)) && (!q || a.file_name.toLowerCase().includes(q.toLowerCase()))),
    [query.data, filter, q],
  );
  return (
    <Dialog open={open} onClose={onClose} title={t('admin.chooseFromLibrary')} className="max-w-4xl">
      <div className="@container flex flex-col gap-3">
        <SearchInput label={t('admin.searchList')} value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="max-h-[60vh] overflow-y-auto">
          {query.isLoading ? <LoadingState /> : assets.length === 0 ? <EmptyState title={t('admin.library.empty')} /> : <AssetGrid assets={assets} onPick={onSelect} selectable />}
        </div>
      </div>
    </Dialog>
  );
}

export default function MediaLibraryPage() {
  const { t, locale, formatDate } = useI18n();
  const { toast } = useToast();
  const invalidate = useInvalidate();
  const query = useMediaAssets();
  const [bucket, setBucket] = useState<Bucket>('media');
  const [folder, setFolder] = useState<string>('general');
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<MediaAsset | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const folders = bucket === 'media' ? MEDIA_FOLDERS : PRIVATE_FOLDERS;
  const assets = (query.data ?? []).filter((a) => a.bucket === bucket && (!q || a.file_name.toLowerCase().includes(q.toLowerCase()) || a.path.includes(q)));

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    let ok = 0;
    for (const file of Array.from(files)) {
      try {
        await uploadFile(file, { bucket, folder, kinds: ALL_KINDS, locale });
        ok++;
      } catch (e) {
        toast(`${file.name}: ${describeDbError(e, locale)}`, 'error');
      }
    }
    setBusy(false);
    if (ok) toast(t('admin.saved'), 'success');
    invalidate();
  };

  return (
    <AdminPage
      title={t('admin.nav.media')}
      actions={
        <>
          <input ref={fileRef} type="file" multiple className="sr-only" accept={acceptFor(ALL_KINDS, bucket)} onChange={(e) => void onFiles(e.target.files).then(() => (e.target.value = ''))} aria-label={t('admin.upload')} />
          <Button variant="primary" loading={busy} icon={<FileUp className="h-4 w-4" aria-hidden="true" />} onClick={() => fileRef.current?.click()}>
            {busy ? t('admin.uploading') : t('admin.upload')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end gap-3">
          <Segmented
            label={t('admin.nav.media')}
            value={bucket}
            onChange={(b) => {
              setBucket(b);
              setFolder(b === 'media' ? 'general' : 'documents');
            }}
            options={[
              { value: 'media', label: t('admin.library.bucket.media') },
              { value: 'private', label: t('admin.library.bucket.private') },
            ]}
          />
          <Field label={locale === 'ar' ? 'مجلد الرفع' : 'Upload folder'} className="w-48">
            {({ id }) => (
              <Select id={id} value={folder} onChange={(e) => setFolder(e.target.value)}>
                {folders.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <SearchInput label={t('admin.searchList')} value={q} onChange={(e) => setQ(e.target.value)} className="min-w-56 flex-1" />
        </div>
        <p className="text-xs text-fg-subtle">{bucket === 'media' ? t('admin.library.publicHelp') : t('admin.library.privateHelp')}</p>
        {query.isLoading ? <LoadingState /> : query.error ? <ErrorState error={query.error} onRetry={() => void query.refetch()} /> : assets.length === 0 ? <EmptyState title={t('admin.library.empty')} /> : <AssetGrid assets={assets} onPick={setSelected} />}
      </div>

      {selected && (
        <AssetDialog
          asset={selected}
          onClose={() => setSelected(null)}
          onChanged={() => {
            invalidate();
            setSelected(null);
          }}
          formatDate={formatDate}
        />
      )}
    </AdminPage>
  );
}

function AssetDialog({ asset, onClose, onChanged, formatDate }: { asset: MediaAsset; onClose: () => void; onChanged: () => void; formatDate: (v: string) => string }) {
  const { t, locale } = useI18n();
  const { toast } = useToast();
  const [altEn, setAltEn] = useState(asset.alt_en);
  const [altAr, setAltAr] = useState(asset.alt_ar);
  const [busy, setBusy] = useState(false);
  const publicUrl = asset.bucket === 'media' ? mediaUrl(asset.path) : null;

  const copy = async (text: string) => {
    await navigator.clipboard.writeText(text);
    toast(t('common.copied'), 'success');
  };
  const open = async () => {
    try {
      const url = publicUrl ?? (await signedUrl(asset.path));
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (e) {
      toast(describeDbError(e, locale), 'error');
    }
  };
  const save = async () => {
    setBusy(true);
    try {
      await patchRow('media_assets', asset.id, { alt_en: altEn.trim().slice(0, 300), alt_ar: altAr.trim().slice(0, 300) });
      toast(t('admin.saved'), 'success');
      onChanged();
    } catch (e) {
      toast(describeDbError(e, locale), 'error');
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    if (!window.confirm(t('admin.deleteConfirm', { name: asset.file_name }))) return;
    setBusy(true);
    try {
      await removeFile(asset.bucket as Bucket, asset.path);
      toast(t('admin.deleted'), 'success');
      onChanged();
    } catch (e) {
      toast(describeDbError(e, locale), 'error');
      setBusy(false);
    }
  };

  return (
    <Dialog open onClose={onClose} title={asset.file_name} className="max-w-2xl">
      <div className="flex flex-col gap-4">
        {publicUrl && asset.mime_type.startsWith('image/') && <img src={publicUrl} alt={altEn} className="max-h-72 w-full rounded-lg border border-line bg-surface-2 object-contain" />}
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="text-fg-subtle">Path</dt>
          <dd className="truncate font-mono text-xs" dir="ltr">
            {asset.bucket}/{asset.path}
          </dd>
          <dt className="text-fg-subtle">Type</dt>
          <dd>
            {asset.mime_type} · {formatBytes(asset.size_bytes)}
          </dd>
          <dt className="text-fg-subtle">{t('admin.updatedAt')}</dt>
          <dd>{formatDate(asset.created_at)}</dd>
          <dt className="text-fg-subtle">Bucket</dt>
          <dd>{asset.bucket === 'private' ? <Badge tone="signal">{t('admin.library.bucket.private')}</Badge> : <Badge tone="accent">{t('admin.library.bucket.media')}</Badge>}</dd>
        </dl>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={`${t('admin.library.altText')} · ${t('admin.english')}`}>{({ id }) => <Input id={id} value={altEn} onChange={(e) => setAltEn(e.target.value)} maxLength={300} dir="ltr" lang="en" />}</Field>
          <Field label={`${t('admin.library.altText')} · ${t('admin.arabic')}`}>{({ id }) => <Input id={id} value={altAr} onChange={(e) => setAltAr(e.target.value)} maxLength={300} dir="rtl" lang="ar" />}</Field>
        </div>
        <div className="flex flex-wrap justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            {publicUrl && (
              <Button size="sm" icon={<Copy className="h-4 w-4" aria-hidden="true" />} onClick={() => void copy(publicUrl)}>
                {t('admin.copyUrl')}
              </Button>
            )}
            <Button size="sm" icon={<Copy className="h-4 w-4" aria-hidden="true" />} onClick={() => void copy(asset.path)}>
              {locale === 'ar' ? 'نسخ المسار' : 'Copy path'}
            </Button>
            <Button size="sm" icon={<Download className="h-4 w-4" aria-hidden="true" />} onClick={() => void open()}>
              {t('common.open')}
            </Button>
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="danger" icon={<Trash2 className="h-4 w-4" aria-hidden="true" />} onClick={() => void remove()} disabled={busy}>
              {t('admin.delete')}
            </Button>
            <Button size="sm" variant="primary" onClick={() => void save()} loading={busy}>
              {t('admin.save')}
            </Button>
          </div>
        </div>
      </div>
    </Dialog>
  );
}
