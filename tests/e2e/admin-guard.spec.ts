import { randomBytes } from 'node:crypto';
import { execSync } from 'node:child_process';
import { expect, test } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';

/**
 * A real, signed-in account that is NOT on the admin allow-list must be stopped
 * by the UI *and* by the database: we reuse the browser session's own access
 * token to try a direct REST write and expect Postgres to refuse it.
 */
function localStack() {
  const raw = execSync('npx supabase status -o json', { env: { ...process.env, DO_NOT_TRACK: '1' }, stdio: ['ignore', 'pipe', 'ignore'] }).toString();
  const s = JSON.parse(raw.slice(raw.indexOf('{'))) as Record<string, string>;
  const url = s.API_URL ?? '';
  if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(url)) throw new Error('admin-guard tests only run against a local stack');
  return { url, publishable: s.PUBLISHABLE_KEY ?? s.ANON_KEY ?? '', secret: s.SECRET_KEY ?? s.SERVICE_ROLE_KEY ?? '' };
}

test('a signed-in non-admin is refused by the dashboard and by the database', async ({ page, request }) => {
  const stack = localStack();
  const service = createClient(stack.url, stack.secret, { auth: { persistSession: false, autoRefreshToken: false } });
  const email = `e2e-nonadmin-${Date.now()}@example.test`;
  const password = randomBytes(18).toString('base64url');
  const { data, error } = await service.auth.admin.createUser({ email, password, email_confirm: true });
  expect(error).toBeNull();
  const userId = data.user!.id;

  try {
    await page.goto('/admin/login');
    await page.getByLabel(/email/i).fill(email);
    await page.getByLabel(/password/i).fill(password);
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page.getByText('This account is not authorised to manage content.')).toBeVisible();
    await expect(page.locator('#admin-nav')).toHaveCount(0);

    // Deep links into the dashboard show the same refusal, never the editor.
    await page.goto('/admin/projects/new');
    await expect(page.getByText('This account is not authorised to manage content.')).toBeVisible();
    await expect(page.getByRole('button', { name: /publish/i })).toHaveCount(0);

    // Bypass the UI entirely: the browser session's JWT must not be able to write.
    const token = await page.evaluate(() => {
      const key = Object.keys(localStorage).find((k) => k === 'yaios.auth' || k.endsWith('-auth-token'));
      return key ? (JSON.parse(localStorage.getItem(key)!) as { access_token: string }).access_token : null;
    });
    expect(token).toBeTruthy();
    const headers = { apikey: stack.publishable, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Prefer: 'return=minimal' };
    const insert = await request.post(`${stack.url}/rest/v1/projects`, { headers, data: { slug: `nonadmin-${Date.now()}`, title_en: 'x', status: 'published' } });
    expect(insert.status()).toBe(403);
    const profile = await request.patch(`${stack.url}/rest/v1/profile?id=eq.1`, { headers: { ...headers, Prefer: 'return=representation' }, data: { full_name_en: 'hacked' } });
    expect(await profile.json()).toEqual([]); // RLS filters the row: nothing updated
    const promote = await request.post(`${stack.url}/rest/v1/admin_users`, { headers, data: { user_id: userId } });
    expect(promote.status()).toBeGreaterThanOrEqual(400);
    const upload = await request.post(`${stack.url}/storage/v1/object/media/projects/2026/nonadmin.png`, {
      headers: { apikey: stack.publishable, Authorization: `Bearer ${token}`, 'Content-Type': 'image/png' },
      data: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    });
    expect(upload.status()).toBeGreaterThanOrEqual(400);
  } finally {
    await service.auth.admin.deleteUser(userId);
  }
});
