/**
 * Client-side upload validation and storage helpers for the admin.
 *
 * Validation is defence in depth: the Storage API independently enforces the
 * bucket MIME allow-list and 25 MiB limit, and storage RLS policies enforce
 * admin-only writes plus allowed folders and extensions
 * (supabase/migrations/20261212000300_storage_and_rpc.sql).
 */
import type { MessageKey } from '@/i18n';

export type UploadKind = 'image' | 'document' | 'model' | 'data';
export type Bucket = 'media' | 'private';

export const MEDIA_FOLDERS = ['projects', 'posts', 'certifications', 'profile', 'cv', 'models', 'experience', 'education', 'general'] as const;
export const PRIVATE_FOLDERS = ['backups', 'documents', 'drafts'] as const;
export type MediaFolder = (typeof MEDIA_FOLDERS)[number];
export type PrivateFolder = (typeof PRIVATE_FOLDERS)[number];

interface TypeRule {
  mime: string;
  kind: UploadKind;
  /** Returns true when the first bytes match the format. */
  sniff: (b: Uint8Array) => boolean;
}

const startsWith = (b: Uint8Array, sig: number[], offset = 0) => sig.every((v, i) => b[offset + i] === v);
const ascii = (s: string) => Array.from(s, (c) => c.charCodeAt(0));

function looksLikeText(b: Uint8Array): boolean {
  if (b.includes(0)) return false;
  try {
    new TextDecoder('utf-8', { fatal: true }).decode(b.subarray(0, Math.min(b.length, 4096 - 4)));
    return true;
  } catch {
    // A multi-byte character may be cut at the sample boundary; retry shorter.
    try {
      new TextDecoder('utf-8', { fatal: true }).decode(b.subarray(0, Math.max(0, Math.min(b.length, 4096) - 8)));
      return true;
    } catch {
      return false;
    }
  }
}

export const FILE_RULES: Record<string, TypeRule> = {
  png: { mime: 'image/png', kind: 'image', sniff: (b) => startsWith(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) },
  jpg: { mime: 'image/jpeg', kind: 'image', sniff: (b) => startsWith(b, [0xff, 0xd8, 0xff]) },
  jpeg: { mime: 'image/jpeg', kind: 'image', sniff: (b) => startsWith(b, [0xff, 0xd8, 0xff]) },
  gif: { mime: 'image/gif', kind: 'image', sniff: (b) => startsWith(b, ascii('GIF87a')) || startsWith(b, ascii('GIF89a')) },
  webp: { mime: 'image/webp', kind: 'image', sniff: (b) => startsWith(b, ascii('RIFF')) && startsWith(b, ascii('WEBP'), 8) },
  avif: { mime: 'image/avif', kind: 'image', sniff: (b) => startsWith(b, ascii('ftyp'), 4) && (startsWith(b, ascii('avif'), 8) || startsWith(b, ascii('avis'), 8)) },
  pdf: { mime: 'application/pdf', kind: 'document', sniff: (b) => startsWith(b, ascii('%PDF-')) },
  txt: { mime: 'text/plain', kind: 'document', sniff: looksLikeText },
  md: { mime: 'text/markdown', kind: 'document', sniff: looksLikeText },
  json: { mime: 'application/json', kind: 'data', sniff: (b) => looksLikeText(b) && /^\s*[[{]/.test(new TextDecoder().decode(b.subarray(0, 64))) },
  // ONNX files are protobuf ModelProto messages; field 1 (ir_version, varint) comes first.
  onnx: { mime: 'application/octet-stream', kind: 'model', sniff: (b) => b[0] === 0x08 && (b[1] ?? 0) > 0 && (b[1] ?? 0) < 0x20 },
  zip: { mime: 'application/zip', kind: 'data', sniff: (b) => startsWith(b, [0x50, 0x4b, 0x03, 0x04]) },
};

/** Per-kind size limits (bytes). The bucket hard limit is 25 MiB. */
export const SIZE_LIMITS: Record<UploadKind, number> = {
  image: 10 * 1024 * 1024,
  document: 25 * 1024 * 1024,
  model: 25 * 1024 * 1024,
  data: 25 * 1024 * 1024,
};

const BUCKET_EXTENSIONS: Record<Bucket, string[]> = {
  media: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'avif', 'pdf', 'json', 'txt', 'md', 'onnx'],
  private: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'avif', 'pdf', 'json', 'txt', 'md', 'onnx', 'zip'],
};

export function extensionOf(name: string): string {
  const m = /\.([A-Za-z0-9]+)$/.exec(name);
  return m ? m[1]!.toLowerCase() : '';
}

/** `accept` attribute value for a file input. */
export function acceptFor(kinds: UploadKind[], bucket: Bucket = 'media', extensions?: string[]): string {
  return Object.entries(FILE_RULES)
    .filter(([ext, r]) => kinds.includes(r.kind) && BUCKET_EXTENSIONS[bucket].includes(ext) && (!extensions || extensions.includes(ext)))
    .map(([ext, r]) => `.${ext},${r.mime === 'application/octet-stream' ? '' : r.mime}`)
    .join(',')
    .replace(/,,+/g, ',')
    .replace(/,$/, '');
}

export type ValidationResult =
  | { ok: true; ext: string; mime: string; kind: UploadKind }
  | { ok: false; error: MessageKey; vars?: Record<string, string | number> };

/**
 * Validate a file before upload: extension allow-list (per bucket and kind),
 * declared MIME type, size limit and magic-byte sniffing of the content.
 */
export async function validateFile(file: File, kinds: UploadKind[], bucket: Bucket = 'media', extensions?: string[]): Promise<ValidationResult> {
  const ext = extensionOf(file.name);
  const rule = FILE_RULES[ext];
  if (!rule || !kinds.includes(rule.kind) || !BUCKET_EXTENSIONS[bucket].includes(ext) || (extensions && !extensions.includes(ext))) {
    return { ok: false, error: 'admin.fileTypeNotAllowed' };
  }
  // Browsers report '' or a generic type for some formats (e.g. .md, .onnx).
  const declared = file.type;
  const genericOk = declared === '' || declared === 'application/octet-stream' || (rule.kind === 'document' && declared.startsWith('text/'));
  if (declared !== rule.mime && !genericOk) return { ok: false, error: 'admin.fileTypeNotAllowed' };
  const limit = SIZE_LIMITS[rule.kind];
  if (file.size > limit) return { ok: false, error: 'admin.fileTooLarge', vars: { max: `${Math.round(limit / 1024 / 1024)} MB` } };
  if (file.size === 0) return { ok: false, error: 'admin.fileContentMismatch' };
  const head = new Uint8Array(await file.slice(0, 4096).arrayBuffer());
  if (!rule.sniff(head)) return { ok: false, error: 'admin.fileContentMismatch' };
  return { ok: true, ext, mime: rule.mime, kind: rule.kind };
}

/** Unguessable object path: `<folder>/<yyyy>/<uuid>.<ext>`. */
export function makeObjectPath(folder: string, ext: string, now = new Date()): string {
  const id = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
  return `${folder}/${now.getUTCFullYear()}/${id}.${ext}`;
}

/** Display-safe original file name (control characters removed, length capped). */
export function cleanFileName(name: string): string {
  // eslint-disable-next-line no-control-regex
  const cleaned = name.replace(/[\u0000-\u001f\u007f<>"\\]/g, '').trim();
  return (cleaned || 'file').slice(0, 255);
}

export async function imageDimensions(file: File): Promise<{ width: number; height: number } | null> {
  if (!file.type.startsWith('image/') || typeof createImageBitmap !== 'function') return null;
  try {
    const bmp = await createImageBitmap(file);
    const dims = { width: bmp.width, height: bmp.height };
    bmp.close();
    return dims;
  } catch {
    return null;
  }
}
