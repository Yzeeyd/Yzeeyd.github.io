import { BACKUP_FORMAT, buildBackup, cleanRow, parseBackup } from './backup';

describe('backup format', () => {
  it('round-trips a valid backup', () => {
    const b = buildBackup({ profile: [{ id: 1, full_name_en: 'X' }], projects: [{ id: 'a1', slug: 'p' }] });
    const r = parseBackup(JSON.stringify(b));
    expect(r).toMatchObject({ ok: true, rows: 2 });
  });

  it.each([
    ['not json', '{'],
    ['wrong format', JSON.stringify({ format: 'other', version: 1, tables: {} })],
    ['future version', JSON.stringify({ format: BACKUP_FORMAT, version: 99, tables: {} })],
    ['unknown table', JSON.stringify({ format: BACKUP_FORMAT, version: 1, tables: { admin_users: [] } })],
    ['row without id', JSON.stringify({ format: BACKUP_FORMAT, version: 1, tables: { projects: [{ slug: 'x' }] } })],
    ['singleton with wrong id', JSON.stringify({ format: BACKUP_FORMAT, version: 1, tables: { profile: [{ id: 2 }] } })],
  ])('rejects %s', (_, text) => {
    expect(parseBackup(text).ok).toBe(false);
  });

  it('never restores the admin allow-list or account links', () => {
    expect(parseBackup(JSON.stringify({ format: BACKUP_FORMAT, version: 1, tables: { admin_users: [{ id: 'x' }] } })).ok).toBe(false);
    expect(cleanRow('media_assets', { id: 'm', created_by: 'u', updated_at: 'x' })).toEqual({ id: 'm' });
    expect(cleanRow('profile', { id: 1, full_name_en: 'Y' })).toEqual({ full_name_en: 'Y' });
  });
});
