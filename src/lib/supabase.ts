import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database';
import { env, isSupabaseConfigured } from './env';

export type TypedSupabaseClient = SupabaseClient<Database>;

export class ConfigError extends Error {
  constructor() {
    super('Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.');
    this.name = 'ConfigError';
  }
}

let client: TypedSupabaseClient | null = null;

/** The single browser client. Uses the public key only; RLS enforces access. */
export function getSupabase(): TypedSupabaseClient {
  if (!isSupabaseConfigured) throw new ConfigError();
  if (!client) {
    client = createClient<Database>(env.supabaseUrl, env.supabaseKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
        flowType: 'pkce',
        storageKey: 'yaios.auth',
      },
      global: { headers: { 'x-client-info': 'yazeed-ai-os' } },
    });
  }
  return client;
}

export const MEDIA_BUCKET = 'media';
export const PRIVATE_BUCKET = 'private';

/** Public URL for an object in the public `media` bucket (no network call). */
export function mediaUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  return getSupabase().storage.from(MEDIA_BUCKET).getPublicUrl(path).data.publicUrl;
}
