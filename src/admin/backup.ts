/**
 * Backup format and restore logic. Pure functions are unit-tested in
 * backup.test.ts; network calls are isolated in exportAll/restoreBackup.
 */
import { check, db } from './data';

export const BACKUP_FORMAT = 'yazeed-ai-os-backup';
export const BACKUP_VERSION = 1;

/** Restore order respects foreign keys (parents first). */
export const BACKUP_TABLES = [
  'profile',
  'site_settings',
  'skill_categories',
  'skills',
  'projects',
  'project_media',
  'certifications',
  'experiences',
  'education',
  'roadmap_items',
  'posts',
  'ai_demos',
  'media_assets',
] as const;
export type BackupTable = (typeof BACKUP_TABLES)[number];
const SINGLETONS = new Set<BackupTable>(['profile', 'site_settings']);

export interface Backup {
  format: typeof BACKUP_FORMAT;
  version: number;
  exported_at: string;
  tables: Partial<Record<BackupTable, Record<string, unknown>[]>>;
}

export function buildBackup(tables: Backup['tables'], now = new Date()): Backup {
  return { format: BACKUP_FORMAT, version: BACKUP_VERSION, exported_at: now.toISOString(), tables };
}

export type ParseResult = { ok: true; backup: Backup; rows: number } | { ok: false; reason: string };

/** Validate an uploaded backup file's structure before anything is written. */
export function parseBackup(text: string): ParseResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'not JSON' };
  }
  if (typeof data !== 'object' || data === null) return { ok: false, reason: 'not an object' };
  const b = data as Partial<Backup>;
  if (b.format !== BACKUP_FORMAT) return { ok: false, reason: 'wrong format' };
  if (typeof b.version !== 'number' || b.version > BACKUP_VERSION) return { ok: false, reason: 'unsupported version' };
  if (typeof b.tables !== 'object' || b.tables === null) return { ok: false, reason: 'missing tables' };
  let rows = 0;
  for (const [name, list] of Object.entries(b.tables)) {
    if (!(BACKUP_TABLES as readonly string[]).includes(name)) return { ok: false, reason: `unknown table ${name}` };
    if (!Array.isArray(list)) return { ok: false, reason: `${name} is not a list` };
    for (const row of list) {
      if (typeof row !== 'object' || row === null || Array.isArray(row)) return { ok: false, reason: `${name} has an invalid row` };
      const id = (row as Record<string, unknown>).id;
      if (SINGLETONS.has(name as BackupTable) ? id !== 1 : typeof id !== 'string') return { ok: false, reason: `${name} row without a valid id` };
    }
    rows += list.length;
  }
  return { ok: true, backup: b as Backup, rows };
}

/** Columns never written back (computed or tied to the original account). */
export function cleanRow(table: BackupTable, row: Record<string, unknown>): Record<string, unknown> {
  const out = { ...row };
  delete out.updated_at;
  if (table === 'posts') delete out.reading_minutes;
  if (table === 'media_assets') delete out.created_by;
  if (SINGLETONS.has(table)) delete out.id;
  return out;
}

export async function exportAll(): Promise<Backup> {
  const tables: Backup['tables'] = {};
  for (const name of BACKUP_TABLES) {
    tables[name] = check(await db().from(name).select('*').limit(10000)) as Record<string, unknown>[];
  }
  return buildBackup(tables);
}

export async function restoreBackup(backup: Backup, onProgress?: (table: string) => void): Promise<number> {
  let count = 0;
  for (const name of BACKUP_TABLES) {
    const rows = backup.tables[name];
    if (!rows?.length) continue;
    onProgress?.(name);
    if (SINGLETONS.has(name)) {
      check(await db().from(name).update(cleanRow(name, rows[0]!)).eq('id', 1));
      count += 1;
      continue;
    }
    for (let i = 0; i < rows.length; i += 200) {
      const chunk = rows.slice(i, i + 200).map((r) => cleanRow(name, r));
      check(await db().from(name).upsert(chunk, { onConflict: 'id' }));
      count += chunk.length;
    }
  }
  return count;
}
