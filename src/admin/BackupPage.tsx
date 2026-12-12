import { useRef, useState } from 'react';
import { DatabaseBackup, Download, Upload } from 'lucide-react';
import { useI18n } from '@/i18n';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { AdminPage } from './AdminLayout';
import { describeDbError, uploadFile, useInvalidate } from './data';
import { exportAll, parseBackup, restoreBackup } from './backup';

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function BackupPage() {
  const { t, locale } = useI18n();
  const { toast } = useToast();
  const invalidate = useInvalidate();
  const [toStorage, setToStorage] = useState(true);
  const [busy, setBusy] = useState<'export' | 'import' | null>(null);
  const [progress, setProgress] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const onExport = async () => {
    setBusy('export');
    try {
      const backup = await exportAll();
      const json = JSON.stringify(backup, null, 2);
      const name = `yazeed-ai-os-backup-${backup.exported_at.replace(/[:.]/g, '-')}.json`;
      download(name, json);
      if (toStorage) {
        const asset = await uploadFile(new File([json], name, { type: 'application/json' }), { bucket: 'private', folder: 'backups', kinds: ['data'], locale });
        toast(t('admin.backup.savedToStorage', { path: asset.path }), 'success');
        invalidate();
      } else {
        toast(t('admin.saved'), 'success');
      }
    } catch (e) {
      toast(describeDbError(e, locale), 'error');
    } finally {
      setBusy(null);
    }
  };

  const onImport = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 25 * 1024 * 1024) {
      toast(t('admin.fileTooLarge', { max: '25 MB' }), 'error');
      return;
    }
    const parsed = parseBackup(await file.text());
    if (!parsed.ok) {
      toast(`${t('admin.backup.invalid')} (${parsed.reason})`, 'error');
      return;
    }
    if (!window.confirm(t('admin.backup.importConfirm', { n: parsed.rows }))) return;
    setBusy('import');
    try {
      const n = await restoreBackup(parsed.backup, setProgress);
      invalidate();
      toast(t('admin.backup.imported', { n }), 'success');
    } catch (e) {
      toast(describeDbError(e, locale), 'error');
    } finally {
      setBusy(null);
      setProgress('');
    }
  };

  return (
    <AdminPage title={t('admin.backup.title')} subtitle={t('admin.backup.intro')}>
      <div className="grid gap-4 @3xl:grid-cols-2">
        <section className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-5">
          <DatabaseBackup className="h-6 w-6 text-accent" aria-hidden="true" />
          <h2 className="font-medium">{t('admin.backup.export')}</h2>
          <label className="flex items-center gap-2 text-sm text-fg-muted">
            <input type="checkbox" checked={toStorage} onChange={(e) => setToStorage(e.target.checked)} className="h-4 w-4 accent-[var(--color-accent)]" />
            {t('admin.backup.saveToStorage')}
          </label>
          <Button variant="primary" className="self-start" loading={busy === 'export'} icon={<Download className="h-4 w-4" aria-hidden="true" />} onClick={() => void onExport()}>
            {busy === 'export' ? t('admin.backup.exporting') : t('admin.backup.export')}
          </Button>
        </section>
        <section className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-5">
          <Upload className="h-6 w-6 text-signal" aria-hidden="true" />
          <h2 className="font-medium">{t('admin.backup.import')}</h2>
          <p className="text-sm text-fg-muted">{t('admin.backup.importHelp')}</p>
          <input ref={fileRef} type="file" accept=".json,application/json" className="sr-only" aria-label={t('admin.backup.import')} onChange={(e) => void onImport(e.target.files?.[0]).then(() => (e.target.value = ''))} />
          <Button className="self-start" loading={busy === 'import'} icon={<Upload className="h-4 w-4" aria-hidden="true" />} onClick={() => fileRef.current?.click()}>
            {t('admin.backup.import')}
          </Button>
          {progress && (
            <p role="status" className="font-mono text-xs text-fg-subtle">
              {progress}…
            </p>
          )}
        </section>
      </div>
    </AdminPage>
  );
}
