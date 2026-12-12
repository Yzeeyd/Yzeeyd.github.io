/**
 * Runtime configuration, read from Vite env variables at build time.
 * Only PUBLIC values may live here: everything prefixed VITE_ ends up in the
 * browser bundle. scripts/check-env-safety.mjs fails the build if a secret
 * (service-role / secret key) is ever placed in a VITE_ variable.
 */
const rawUrl = import.meta.env.VITE_SUPABASE_URL?.trim() ?? '';
const rawKey = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();

function ensureTrailingSlash(v: string): string {
  return v.endsWith('/') ? v : `${v}/`;
}

export const env = {
  supabaseUrl: rawUrl.replace(/\/+$/, ''),
  supabaseKey: rawKey,
  siteUrl: ensureTrailingSlash(import.meta.env.VITE_SITE_URL?.trim() || 'http://localhost:5173/'),
  siteName: import.meta.env.VITE_SITE_NAME?.trim() || 'YAZEED AI OS',
  siteDescription: import.meta.env.VITE_SITE_DESCRIPTION?.trim() || '',
  basePath: import.meta.env.BASE_URL,
  version: typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '0.0.0',
  buildCommit: typeof __BUILD_COMMIT__ === 'string' ? __BUILD_COMMIT__ : 'dev',
  buildTime: typeof __BUILD_TIME__ === 'string' ? __BUILD_TIME__ : '',
} as const;

export const isSupabaseConfigured = env.supabaseUrl.length > 0 && env.supabaseKey.length > 0;

/** Resolve a path inside /public against the deployment base path. */
export function assetUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  return `${env.basePath}${path.replace(/^\/+/, '')}`;
}
