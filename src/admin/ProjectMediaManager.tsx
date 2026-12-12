import { useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, FileText, FileUp, Link2, Save, Trash2 } from 'lucide-react';
import { useI18n } from '@/i18n';
import { formatBytes } from '@/lib/utils';
import { acceptFor } from '@/lib/uploads';
import { mediaUrl } from '@/lib/supabase';
import { Button } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Form';
import { LoadingState } from '@/components/ui/Primitives';
import { useToast } from '@/components/ui/Toast';
import type { MediaKind, ProjectMedia } from '@/types/content';
import { adminKeys, check, db, deleteRow, describeDbError, patchRow, reorderRows, uploadFile, useInvalidate } from './data';
import { isHttpsUrl } from './validation';

const KINDS: MediaKind[] = ['image', 'diagram', 'document', 'video', 'link'];
const KIND_LABEL: Record<MediaKind, { en: string; ar: string }> = {
  image: { en: 'Image', ar: 'صورة' },
  diagram: { en: 'Diagram', ar: 'مخطط' },
  document: { en: 'Document', ar: 'مستند' },
  video: { en: 'Video link', ar: 'رابط فيديو' },
  link: { en: 'Link', ar: 'رابط' },
};

export default function ProjectMediaManager({ projectId }: { projectId: string }) {
  const { t, locale } = useI18n();
  const { toast } = useToast();
  const invalidate = useInvalidate();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const query = useQuery({
    queryKey: adminKeys.projectMedia(projectId),
    queryFn: async () => check(await db().from('project_media').select('*').eq('project_id', projectId).order('sort_order')) as ProjectMedia[],
  });
  const items = query.data ?? [];

  const refresh = () => {
    invalidate();
    void query.refetch();
  };

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    let order = items.length;
    for (const file of Array.from(files)) {
      try {
        const asset = await uploadFile(file, { folder: 'projects', kinds: ['image', 'document'], locale });
        const kind: MediaKind = asset.mime_type.startsWith('image/') ? 'image' : 'document';
        check(
          await db()
            .from('project_media')
            .insert({ project_id: projectId, kind, storage_path: asset.path, mime_type: asset.mime_type, size_bytes: asset.size_bytes, title_en: kind === 'document' ? asset.file_name : '', sort_order: order++ }),
        );
      } catch (e) {
        toast(`${file.name}: ${describeDbError(e, locale)}`, 'error');
      }
    }
    setBusy(false);
    refresh();
  };

  const addLink = async () => {
    const url = linkUrl.trim();
    if (!isHttpsUrl(url)) {
      toast(t('admin.invalidUrl'), 'error');
      return;
    }
    try {
      check(await db().from('project_media').insert({ project_id: projectId, kind: 'link', external_url: url, title_en: url, sort_order: items.length }));
      setLinkUrl('');
      refresh();
    } catch (e) {
      toast(describeDbError(e, locale), 'error');
    }
  };

  const move = async (index: number, delta: number) => {
    const ids = items.map((m) => m.id);
    const j = index + delta;
    if (j < 0 || j >= ids.length) return;
    [ids[index], ids[j]] = [ids[j]!, ids[index]!];
    try {
      await reorderRows('project_media', ids);
      refresh();
    } catch (e) {
      toast(describeDbError(e, locale), 'error');
    }
  };

  if (query.isLoading) return <LoadingState />;

  return (
    <div className="flex flex-col gap-4">
      {items.length > 0 && (
        <ul className="flex flex-col gap-3">
          {items.map((m, i) => (
            <MediaRow key={m.id} item={m} first={i === 0} last={i === items.length - 1} onMove={(d) => void move(i, d)} onChanged={refresh} />
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <input ref={fileRef} type="file" multiple className="sr-only" accept={acceptFor(['image', 'document'])} onChange={(e) => void onFiles(e.target.files).then(() => (e.target.value = ''))} aria-label={t('admin.upload')} />
        <Button loading={busy} icon={<FileUp className="h-4 w-4" aria-hidden="true" />} onClick={() => fileRef.current?.click()}>
          {busy ? t('admin.uploading') : t('admin.upload')}
        </Button>
        <div className="flex min-w-64 flex-1 gap-2">
          <Input type="url" dir="ltr" placeholder="https://" value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} aria-label={locale === 'ar' ? 'رابط خارجي' : 'External link'} />
          <Button icon={<Link2 className="h-4 w-4" aria-hidden="true" />} onClick={() => void addLink()} disabled={!linkUrl.trim()}>
            {locale === 'ar' ? 'إضافة رابط' : 'Add link'}
          </Button>
        </div>
      </div>
    </div>
  );
}

function MediaRow({ item, first, last, onMove, onChanged }: { item: ProjectMedia; first: boolean; last: boolean; onMove: (d: number) => void; onChanged: () => void }) {
  const { t, locale } = useI18n();
  const { toast } = useToast();
  const [draft, setDraft] = useState({ kind: item.kind, title_en: item.title_en, title_ar: item.title_ar, alt_en: item.alt_en, alt_ar: item.alt_ar });
  const [busy, setBusy] = useState(false);
  const dirty = draft.kind !== item.kind || draft.title_en !== item.title_en || draft.title_ar !== item.title_ar || draft.alt_en !== item.alt_en || draft.alt_ar !== item.alt_ar;
  const isImage = item.mime_type?.startsWith('image/') && item.storage_path;
  const name = item.title_en || item.title_ar || item.storage_path || item.external_url || '';

  const save = async () => {
    setBusy(true);
    try {
      await patchRow('project_media', item.id, { ...draft, title_en: draft.title_en.slice(0, 200), title_ar: draft.title_ar.slice(0, 200), alt_en: draft.alt_en.slice(0, 300), alt_ar: draft.alt_ar.slice(0, 300) });
      toast(t('admin.saved'), 'success');
      onChanged();
    } catch (e) {
      toast(describeDbError(e, locale), 'error');
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    if (!window.confirm(t('admin.deleteConfirm', { name }))) return;
    try {
      await deleteRow('project_media', item.id);
      onChanged();
    } catch (e) {
      toast(describeDbError(e, locale), 'error');
    }
  };

  return (
    <li className="grid gap-3 rounded-lg border border-line p-3 @3xl:grid-cols-[7rem_1fr_auto]">
      <div className="flex h-20 w-28 items-center justify-center overflow-hidden rounded-md bg-surface-2 text-fg-subtle">
        {isImage ? <img src={mediaUrl(item.storage_path) ?? ''} alt="" className="h-full w-full object-cover" /> : item.external_url ? <Link2 className="h-6 w-6" aria-hidden="true" /> : <FileText className="h-6 w-6" aria-hidden="true" />}
      </div>
      <div className="grid gap-2 @xl:grid-cols-2">
        <Select aria-label={locale === 'ar' ? 'النوع' : 'Kind'} value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value as MediaKind })}>
          {KINDS.map((k) => (
            <option key={k} value={k}>
              {KIND_LABEL[k][locale]}
            </option>
          ))}
        </Select>
        <span className="self-center truncate font-mono text-[0.68rem] text-fg-subtle" dir="ltr">
          {item.external_url ?? item.storage_path}
          {item.size_bytes ? ` · ${formatBytes(item.size_bytes)}` : ''}
        </span>
        <Input aria-label={`Title · ${t('admin.english')}`} placeholder="Title · EN" value={draft.title_en} onChange={(e) => setDraft({ ...draft, title_en: e.target.value })} maxLength={200} dir="ltr" lang="en" />
        <Input aria-label={`Title · ${t('admin.arabic')}`} placeholder="العنوان" value={draft.title_ar} onChange={(e) => setDraft({ ...draft, title_ar: e.target.value })} maxLength={200} dir="rtl" lang="ar" />
        {(draft.kind === 'image' || draft.kind === 'diagram') && (
          <>
            <Input aria-label={`${t('admin.library.altText')} · ${t('admin.english')}`} placeholder="Alt text · EN" value={draft.alt_en} onChange={(e) => setDraft({ ...draft, alt_en: e.target.value })} maxLength={300} dir="ltr" lang="en" />
            <Input aria-label={`${t('admin.library.altText')} · ${t('admin.arabic')}`} placeholder="النص البديل" value={draft.alt_ar} onChange={(e) => setDraft({ ...draft, alt_ar: e.target.value })} maxLength={300} dir="rtl" lang="ar" />
          </>
        )}
      </div>
      <div className="flex items-start gap-1 @3xl:flex-col">
        <Button size="icon" variant="ghost" aria-label={t('admin.moveUp')} disabled={first} onClick={() => onMove(-1)}>
          <ArrowUp className="h-4 w-4" aria-hidden="true" />
        </Button>
        <Button size="icon" variant="ghost" aria-label={t('admin.moveDown')} disabled={last} onClick={() => onMove(1)}>
          <ArrowDown className="h-4 w-4" aria-hidden="true" />
        </Button>
        <Button size="icon" variant={dirty ? 'primary' : 'ghost'} aria-label={t('admin.save')} disabled={!dirty} loading={busy} onClick={() => void save()}>
          {!busy && <Save className="h-4 w-4" aria-hidden="true" />}
        </Button>
        <Button size="icon" variant="ghost" aria-label={t('admin.delete')} onClick={() => void remove()}>
          <Trash2 className="h-4 w-4 text-danger" aria-hidden="true" />
        </Button>
      </div>
    </li>
  );
}
