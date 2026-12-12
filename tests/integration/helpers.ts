import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';

export const url = () => process.env.SUPABASE_URL!;
const opts = { auth: { persistSession: false, autoRefreshToken: false } };

/** Anonymous visitor (public key only). */
export const anon = (): SupabaseClient => createClient(url(), process.env.SUPABASE_PUBLISHABLE_KEY!, opts);
/** Service role — used ONLY to arrange fixtures, never by the app. */
export const service = (): SupabaseClient => createClient(url(), process.env.SUPABASE_SECRET_KEY!, opts);

export async function createUser(admin: boolean): Promise<{ client: SupabaseClient; id: string; email: string }> {
  const email = `it-${admin ? 'admin' : 'user'}-${randomUUID().slice(0, 8)}@example.test`;
  const password = `It-${randomUUID()}-Aa1`;
  const svc = service();
  const { data, error } = await svc.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  if (admin) {
    const { error: e2 } = await svc.from('admin_users').insert({ user_id: data.user.id });
    if (e2) throw e2;
  }
  const client = anon();
  const { error: e3 } = await client.auth.signInWithPassword({ email, password });
  if (e3) throw e3;
  return { client, id: data.user.id, email };
}

export async function deleteUser(id: string) {
  await service().auth.admin.deleteUser(id);
}

export const PNG = Buffer.from('89504e470d0a1a0a0000000d4948445200000001000000010806000000' + '1f15c4890000000d49444154789c6360000002000154a24f5d0000000049454e44ae426082', 'hex');
