/**
 * Admin data access. All writes go through the same public API key as the
 * public site; Row Level Security (private.is_admin()) is what authorises
 * them. Nothing here is trusted for security — it only drives the UI.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { getSupabase, MEDIA_BUCKET, PRIVATE_BUCKET } from '@/lib/supabase';
import { cleanFileName, imageDimensions, makeObjectPath, validateFile, type Bucket, type UploadKind } from '@/lib/uploads';
import { translate, type Locale } from '@/i18n';
import type { MediaAsset } from '@/types/content';

export type ContentTable =
  | 'projects'
  | 'posts'
  | 'certifications'
  | 'skills'
  | 'skill_categories'
  | 'experiences'
  | 'education'
  | 'roadmap_items'
  | 'ai_demos';

export type AnyRow = Record<string, unknown> & { id: string };

/** Untyped client view for generic table access (types are enforced per entity config). */
export function db(): SupabaseClient {
  return getSupabase() as unknown as SupabaseClient;
}

export class AdminError extends Error {
  code?: string;
  details?: string;
  constructor(message: string, code?: string, details?: string) {
    super(message);
    this.name = 'AdminError';
    this.code = code;
    this.details = details;
  }
}

export function check<T>(res: { data: T; error: { message: string; code?: string; details?: string } | null }): T {
  if (res.error) throw new AdminError(res.error.message, res.error.code, res.error.details);
  return res.data;
}

export const adminKeys = {
  all: ['admin'] as const,
  list: (table: string) => ['admin', 'list', table] as const,
  row: (table: string, id: string) => ['admin', 'row', table, id] as const,
  singleton: (table: 'profile' | 'site_settings') => ['admin', 'singleton', table] as const,
  media: ['admin', 'media'] as const,
  projectMedia: (projectId: string) => ['admin', 'project_media', projectId] as const,
  analytics: (days: number) => ['admin', 'analytics', days] as const,
};

/** Refresh admin views and the public site's cached data after a write. */
export function invalidateContent(qc: QueryClient) {
  void qc.invalidateQueries({ queryKey: adminKeys.all });
  void qc.invalidateQueries({ queryKey: ['public'] });
}

const ORDER: Record<ContentTable, { column: string; ascending: boolean }[]> = {
  projects: [{ column: 'sort_order', ascending: true }, { column: 'created_at', ascending: false }],
  posts: [{ column: 'published_at', ascending: false }, { column: 'created_at', ascending: false }],
  certifications: [{ column: 'sort_order', ascending: true }, { column: 'issued_on', ascending: false }],
  skills: [{ column: 'sort_order', ascending: true }],
  skill_categories: [{ column: 'sort_order', ascending: true }],
  experiences: [{ column: 'sort_order', ascending: true }, { column: 'started_on', ascending: false }],
  education: [{ column: 'sort_order', ascending: true }, { column: 'started_on', ascending: false }],
  roadmap_items: [{ column: 'sort_order', ascending: true }],
  ai_demos: [{ column: 'sort_order', ascending: true }],
};

export async function listRows(table: ContentTable): Promise<AnyRow[]> {
  let q = db().from(table).select('*');
  for (const o of ORDER[table]) q = q.order(o.column, { ascending: o.ascending, nullsFirst: false });
  return check(await q.limit(1000)) as AnyRow[];
}

export async function getRow(table: ContentTable, id: string): Promise<AnyRow | null> {
  return check(await db().from(table).select('*').eq('id', id).maybeSingle()) as AnyRow | null;
}

export async function saveRow(table: ContentTable, values: Record<string, unknown>, id?: string): Promise<AnyRow> {
  const payload = { ...values };
  for (const k of ['id', 'created_at', 'updated_at', 'reading_minutes']) delete payload[k];
  if (id) return check(await db().from(table).update(payload).eq('id', id).select('*').single()) as AnyRow;
  return check(await db().from(table).insert(payload).select('*').single()) as AnyRow;
}

export async function patchRow(table: ContentTable | 'project_media' | 'media_assets', id: string, values: Record<string, unknown>) {
  check(await db().from(table).update(values).eq('id', id));
}

export async function deleteRow(table: ContentTable | 'project_media' | 'media_assets', id: string) {
  check(await db().from(table).delete().eq('id', id));
}

export async function reorderRows(table: ContentTable | 'project_media', ids: string[]) {
  check(await db().rpc('reorder_rows', { p_table: table, p_ids: ids }));
}

export function useAdminList(table: ContentTable) {
  return useQuery({ queryKey: adminKeys.list(table), queryFn: () => listRows(table) });
}

export function useAdminRow(table: ContentTable, id: string | undefined) {
  return useQuery({ queryKey: adminKeys.row(table, id ?? 'new'), queryFn: () => getRow(table, id!), enabled: !!id });
}

export async function getSingleton<T>(table: 'profile' | 'site_settings'): Promise<T> {
  return check(await db().from(table).select('*').eq('id', 1).single()) as T;
}

export async function saveSingleton(table: 'profile' | 'site_settings', values: Record<string, unknown>) {
  const payload = { ...values };
  delete payload.id;
  delete payload.updated_at;
  return check(await db().from(table).update(payload).eq('id', 1).select('*').single());
}

// --------------------------------------------------------------- storage ---

export interface UploadOptions {
  bucket?: Bucket;
  folder: string;
  kinds: UploadKind[];
  extensions?: string[];
  alt?: { en?: string; ar?: string };
  locale: Locale;
}

/**
 * Validate, upload and record a file in the media library. Returns the
 * created media_assets row. Throws AdminError with a localised message.
 */
export async function uploadFile(file: File, opts: UploadOptions): Promise<MediaAsset> {
  const bucket = opts.bucket ?? 'media';
  const v = await validateFile(file, opts.kinds, bucket, opts.extensions);
  if (!v.ok) throw new AdminError(translate(opts.locale, v.error, v.vars));
  const path = makeObjectPath(opts.folder, v.ext);
  const sb = getSupabase();
  const { error } = await sb.storage.from(bucket === 'media' ? MEDIA_BUCKET : PRIVATE_BUCKET).upload(path, file, {
    contentType: v.mime,
    cacheControl: '31536000',
    upsert: false,
  });
  if (error) throw new AdminError(translate(opts.locale, 'admin.uploadFailed', { msg: error.message }));
  const dims = await imageDimensions(file);
  try {
    return check(
      await db()
        .from('media_assets')
        .insert({
          bucket,
          path,
          file_name: cleanFileName(file.name),
          mime_type: v.mime,
          size_bytes: file.size,
          width: dims?.width ?? null,
          height: dims?.height ?? null,
          alt_en: opts.alt?.en ?? '',
          alt_ar: opts.alt?.ar ?? '',
        })
        .select('*')
        .single(),
    ) as MediaAsset;
  } catch (e) {
    // Keep storage and library consistent.
    await sb.storage.from(bucket).remove([path]);
    throw e;
  }
}

/** Remove a file from storage and the media library. */
export async function removeFile(bucket: Bucket, path: string) {
  const sb = getSupabase();
  const { error } = await sb.storage.from(bucket).remove([path]);
  if (error) throw new AdminError(error.message);
  check(await db().from('media_assets').delete().eq('bucket', bucket).eq('path', path));
}

export async function signedUrl(path: string, seconds = 300): Promise<string> {
  const { data, error } = await getSupabase().storage.from(PRIVATE_BUCKET).createSignedUrl(path, seconds);
  if (error) throw new AdminError(error.message);
  return data.signedUrl;
}

export function useMediaAssets() {
  return useQuery({
    queryKey: adminKeys.media,
    queryFn: async () => check(await db().from('media_assets').select('*').order('created_at', { ascending: false }).limit(1000)) as MediaAsset[],
  });
}

export function useInvalidate() {
  const qc = useQueryClient();
  return () => invalidateContent(qc);
}

/** Map a PostgREST error to a human message. */
export function describeDbError(e: unknown, locale: Locale): string {
  if (e instanceof AdminError) {
    if (e.code === '23505') return locale === 'ar' ? 'هذه القيمة مستخدمة بالفعل (مثلًا المعرّف المختصر).' : 'That value is already used (for example the slug).';
    if (e.code === '42501') return translate(locale, 'admin.notAuthorized');
    if (e.code === '23514') return locale === 'ar' ? `قيمة غير صالحة: ${e.message}` : `A value is not valid: ${e.message}`;
    if (e.code === 'PGRST301' || /JWT expired/i.test(e.message)) return translate(locale, 'admin.sessionExpired');
    return e.message;
  }
  return e instanceof Error ? e.message : String(e);
}
