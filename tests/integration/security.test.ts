import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { anon, createUser, deleteUser, PNG, service, url } from './helpers';

const CONTENT_TABLES = ['projects', 'posts', 'certifications', 'skills', 'skill_categories', 'experiences', 'education', 'roadmap_items', 'ai_demos'] as const;
const tag = randomUUID().slice(0, 8);
const ids = { published: randomUUID(), draft: randomUUID(), scheduled: randomUUID(), archived: randomUUID(), media: randomUUID() };

let user: { client: SupabaseClient; id: string };
let admin: { client: SupabaseClient; id: string };

beforeAll(async () => {
  const svc = service();
  const future = new Date(Date.now() + 7 * 864e5).toISOString();
  const { error } = await svc.from('projects').insert([
    { id: ids.published, slug: `it-pub-${tag}`, title_en: 'Published', status: 'published' },
    { id: ids.draft, slug: `it-draft-${tag}`, title_en: 'Secret draft', status: 'draft' },
    { id: ids.scheduled, slug: `it-sched-${tag}`, title_en: 'Scheduled', status: 'published', published_at: future },
    { id: ids.archived, slug: `it-arch-${tag}`, title_en: 'Archived', status: 'archived' },
  ]);
  if (error) throw error;
  const { error: e2 } = await svc.from('project_media').insert({ id: ids.media, project_id: ids.draft, kind: 'link', external_url: 'https://example.com/secret' });
  if (e2) throw e2;
  user = await createUser(false);
  admin = await createUser(true);
});

afterAll(async () => {
  await service().from('projects').delete().like('slug', `it-%-${tag}`);
  if (user) await deleteUser(user.id);
  if (admin) await deleteUser(admin.id);
});

describe('authentication', () => {
  it('public sign-up is disabled', async () => {
    const { data, error } = await anon().auth.signUp({ email: `intruder-${tag}@example.test`, password: 'Intruder-Passw0rd-123' });
    expect(error).not.toBeNull();
    expect(data.user).toBeNull();
  });
});

describe('anonymous visitors', () => {
  it('see only published, already-live rows', async () => {
    const { data, error } = await anon().from('projects').select('id').like('slug', `it-%-${tag}`);
    expect(error).toBeNull();
    expect(data!.map((r) => r.id)).toEqual([ids.published]);
  });

  it('cannot read media of unpublished projects', async () => {
    const { data } = await anon().from('project_media').select('id').eq('id', ids.media);
    expect(data).toEqual([]);
  });

  it.each(CONTENT_TABLES)('cannot insert, update or delete %s', async (table) => {
    const a = anon();
    const ins = await a.from(table).insert({} as never);
    expect(ins.error?.code).toBe('42501');
    const upd = await a.from(table).update({ status: 'draft' } as never).neq('id', randomUUID()).select('id');
    expect(upd.error?.code === '42501' || (upd.data ?? []).length === 0).toBe(true);
    const del = await a.from(table).delete().neq('id', randomUUID()).select('id');
    expect(del.error?.code === '42501' || (del.data ?? []).length === 0).toBe(true);
  });

  it.each(['admin_users', 'analytics_events', 'media_assets'])('cannot read %s', async (table) => {
    const { data, error } = await anon().from(table).select('*').limit(1);
    expect(error !== null || data!.length === 0).toBe(true);
  });

  it('cannot modify the profile or settings singletons', async () => {
    const { data } = await anon().from('profile').update({ full_name_en: 'Hacked' }).eq('id', 1).select('id');
    expect(data ?? []).toEqual([]);
    const { data: p } = await service().from('profile').select('full_name_en').eq('id', 1).single();
    expect(p!.full_name_en).not.toBe('Hacked');
  });

  it('cannot call admin RPCs', async () => {
    for (const [fn, args] of [
      ['analytics_summary', { p_days: 30 }],
      ['purge_analytics', {}],
      ['reorder_rows', { p_table: 'projects', p_ids: [ids.published] }],
    ] as const) {
      const { error } = await anon().rpc(fn, args);
      expect(error, fn).not.toBeNull();
    }
  });

  it('can record an anonymous page view but cannot read analytics back', async () => {
    const { error } = await anon().rpc('track_event', { p_event: 'pageview', p_path: `/it-${tag}?email=a@b.c`, p_locale: 'en', p_device: 'desktop' });
    expect(error).toBeNull();
    const { data } = await service().from('analytics_events').select('path').eq('path', `/it-${tag}`);
    expect(data).toHaveLength(1); // query string stripped
    await service().from('analytics_events').delete().eq('path', `/it-${tag}`);
  });

  it('cannot upload to storage', async () => {
    const { error } = await anon().storage.from('media').upload(`projects/2026/${randomUUID()}.png`, PNG, { contentType: 'image/png' });
    expect(error).not.toBeNull();
  });
});

describe('signed-in non-admin users', () => {
  it('are treated like visitors: no drafts, no writes', async () => {
    const { data } = await user.client.from('projects').select('id').like('slug', `it-%-${tag}`);
    expect(data!.map((r) => r.id)).toEqual([ids.published]);
    const ins = await user.client.from('projects').insert({ slug: `it-evil-${tag}`, title_en: 'evil' });
    expect(ins.error).not.toBeNull();
    const upd = await user.client.from('projects').update({ title_en: 'pwned' }).eq('id', ids.published).select('id');
    expect(upd.data ?? []).toEqual([]);
  });

  it('cannot make themselves admin', async () => {
    const { error } = await user.client.from('admin_users').insert({ user_id: user.id });
    expect(error).not.toBeNull();
    const { data } = await user.client.rpc('am_i_admin');
    expect(data).toBe(false);
  });

  it('cannot upload files or read the private bucket', async () => {
    const up = await user.client.storage.from('media').upload(`projects/2026/${randomUUID()}.png`, PNG, { contentType: 'image/png' });
    expect(up.error).not.toBeNull();
    const list = await user.client.storage.from('private').list('backups');
    expect(list.data ?? []).toEqual([]);
  });
});

describe('administrator', () => {
  it('is recognised by the database', async () => {
    const { data } = await admin.client.rpc('am_i_admin');
    expect(data).toBe(true);
  });

  it('can read drafts and perform CRUD', async () => {
    const { data } = await admin.client.from('projects').select('id').like('slug', `it-%-${tag}`);
    expect(data).toHaveLength(4);
    const { data: created, error } = await admin.client.from('projects').insert({ slug: `it-new-${tag}`, title_en: 'New' }).select('id').single();
    expect(error).toBeNull();
    const upd = await admin.client.from('projects').update({ status: 'published' }).eq('id', created!.id).select('published_at').single();
    expect(upd.data!.published_at).not.toBeNull(); // stamped by trigger
    const del = await admin.client.from('projects').delete().eq('id', created!.id);
    expect(del.error).toBeNull();
  });

  it('database constraints reject invalid content even from the admin', async () => {
    const bad: Record<string, unknown>[] = [
      { slug: 'Not A Slug', title_en: 'x' },
      { slug: `it-x1-${tag}`, title_en: '' },
      { slug: `it-x2-${tag}`, title_en: 'x', github_url: 'javascript:alert(1)' },
      { slug: `it-x3-${tag}`, title_en: 'x', cover_image_path: '../../etc/passwd' },
      { slug: `it-x4-${tag}`, title_en: 'x', metrics: [{ label_en: 'acc' }] },
    ];
    for (const row of bad) {
      const { error } = await admin.client.from('projects').insert(row);
      expect(error?.code, JSON.stringify(row)).toBe('23514');
    }
  });

  it('can reorder rows via RPC', async () => {
    const { error } = await admin.client.rpc('reorder_rows', { p_table: 'projects', p_ids: [ids.draft, ids.published] });
    expect(error).toBeNull();
    const { error: e2 } = await admin.client.rpc('reorder_rows', { p_table: 'admin_users', p_ids: [] });
    expect(e2).not.toBeNull();
  });

  it('can see analytics summaries', async () => {
    const { data, error } = await admin.client.rpc('analytics_summary', { p_days: 7 });
    expect(error).toBeNull();
    expect(data).toHaveProperty('total_pageviews');
  });
});

describe('storage enforcement (server side)', () => {
  const uploaded: string[] = [];
  afterAll(async () => {
    if (uploaded.length) await service().storage.from('media').remove(uploaded);
  });

  it('admin can upload an allowed image to an allowed folder, and it is publicly readable', async () => {
    const path = `projects/2026/${randomUUID()}.png`;
    const { error } = await admin.client.storage.from('media').upload(path, PNG, { contentType: 'image/png' });
    expect(error).toBeNull();
    uploaded.push(path);
    const res = await fetch(`${url()}/storage/v1/object/public/media/${path}`);
    expect(res.status).toBe(200);
  });

  it('rejects SVG and HTML even for the admin', async () => {
    const svg = await admin.client.storage.from('media').upload(`projects/2026/${randomUUID()}.svg`, Buffer.from('<svg/>'), { contentType: 'image/svg+xml' });
    expect(svg.error).not.toBeNull();
    const html = await admin.client.storage.from('media').upload(`projects/2026/${randomUUID()}.png`, Buffer.from('<html>'), { contentType: 'text/html' });
    expect(html.error).not.toBeNull();
  });

  it('rejects unknown folders and path tricks', async () => {
    for (const p of [`secrets/${randomUUID()}.png`, `${randomUUID()}.png`, `projects/2026/${randomUUID()}.png.html`]) {
      const { error } = await admin.client.storage.from('media').upload(p, PNG, { contentType: 'image/png' });
      expect(error, p).not.toBeNull();
    }
    // Encoded traversal reaches the server un-normalised; the policy must reject it.
    const { data: session } = await admin.client.auth.getSession();
    const res = await fetch(`${url()}/storage/v1/object/media/projects/%2e%2e/secrets/${randomUUID()}.png`, {
      method: 'POST',
      headers: { apikey: process.env.SUPABASE_PUBLISHABLE_KEY!, Authorization: `Bearer ${session.session!.access_token}`, 'Content-Type': 'image/png' },
      body: PNG,
    });
    expect(res.status).toBeGreaterThanOrEqual(400);
  });

  it('rejects files over the 25 MiB limit', async () => {
    const big = Buffer.alloc(26 * 1024 * 1024);
    PNG.copy(big);
    const { error } = await admin.client.storage.from('media').upload(`projects/2026/${randomUUID()}.png`, big, { contentType: 'image/png' });
    expect(error).not.toBeNull();
  });

  it('private files are not public; signed URLs work for the admin only', async () => {
    const path = `documents/${randomUUID()}.pdf`;
    const { error } = await admin.client.storage.from('private').upload(path, Buffer.from('%PDF-1.7\n%test'), { contentType: 'application/pdf' });
    expect(error).toBeNull();
    const pub = await fetch(`${url()}/storage/v1/object/public/private/${path}`);
    expect(pub.status).toBeGreaterThanOrEqual(400);
    const anonDl = await anon().storage.from('private').download(path);
    expect(anonDl.error).not.toBeNull();
    const signed = await admin.client.storage.from('private').createSignedUrl(path, 60);
    expect(signed.error).toBeNull();
    expect((await fetch(signed.data!.signedUrl)).status).toBe(200);
    await service().storage.from('private').remove([path]);
  });
});
