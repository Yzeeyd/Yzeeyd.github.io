import { execSync } from 'node:child_process';

/**
 * Reads the local stack's URL and keys from `supabase status` so no key is
 * hard-coded in the repository. In CI the same command runs after
 * `supabase start`. Values can also be provided explicitly via env vars.
 */
export default function setup() {
  if (process.env.SUPABASE_URL && process.env.SUPABASE_PUBLISHABLE_KEY && process.env.SUPABASE_SECRET_KEY) return;
  const raw = execSync('npx supabase status -o json', { env: { ...process.env, DO_NOT_TRACK: '1' }, stdio: ['ignore', 'pipe', 'ignore'] }).toString();
  const s = JSON.parse(raw.slice(raw.indexOf('{'))) as Record<string, string>;
  process.env.SUPABASE_URL ??= s.API_URL;
  process.env.SUPABASE_PUBLISHABLE_KEY ??= s.PUBLISHABLE_KEY ?? s.ANON_KEY;
  process.env.SUPABASE_SECRET_KEY ??= s.SECRET_KEY ?? s.SERVICE_ROLE_KEY;
  if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(process.env.SUPABASE_URL ?? '')) {
    throw new Error('Integration tests must run against a LOCAL Supabase stack: they create and delete data.');
  }
}
