#!/usr/bin/env node
/**
 * Post-build step for static hosting (GitHub Pages):
 *
 *  1. dist/404.html — SPA fallback. GitHub Pages serves it for unknown paths,
 *     the app boots and the client router renders the right page, so new
 *     content published in the CMS works immediately without a rebuild.
 *  2. dist/<route>/index.html — copies for every static route (and, when the
 *     database is reachable at build time, every published project/post) so
 *     those URLs return HTTP 200 with route-specific <title>/description/OG
 *     tags for crawlers and link previews.
 *  3. dist/sitemap.xml and the Sitemap line in robots.txt.
 *
 * Content is still fetched live by the app; these files only improve SEO.
 * A scheduled workflow rebuilds periodically to refresh them.
 */
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');

function loadEnv() {
  const mode = process.env.MODE || 'production';
  const out = {};
  for (const f of ['.env', '.env.local', `.env.${mode}`, `.env.${mode}.local`]) {
    const p = join(root, f);
    if (!existsSync(p)) continue;
    for (const line of readFileSync(p, 'utf8').split(/\r?\n/)) {
      const m = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/.exec(line);
      if (m) out[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
    }
  }
  return { ...out, ...process.env };
}

const env = loadEnv();
const siteUrl = (env.VITE_SITE_URL || 'http://localhost:5173/').replace(/\/?$/, '/');
const siteName = env.VITE_SITE_NAME || 'YAZEED AI OS';
const supabaseUrl = (env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
const supabaseKey = env.VITE_SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_ANON_KEY || '';

const STATIC_ROUTES = [
  ['about', 'About'],
  ['projects', 'Projects'],
  ['playground', 'AI Playground'],
  ['vision', 'Computer Vision Lab'],
  ['certifications', 'Certifications'],
  ['skills', 'Skills'],
  ['experience', 'Experience'],
  ['education', 'Education'],
  ['roadmap', 'Roadmap'],
  ['blog', 'Blog'],
  ['terminal', 'Terminal'],
  ['contact', 'Contact'],
  ['system', 'System'],
  ['recruiter', 'Recruiter view'],
];

const escapeAttr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escapeXml = escapeAttr;
const clip = (s, n = 200) => {
  const t = String(s ?? '').replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
};

async function fetchPublished(table, columns) {
  if (!supabaseUrl || !supabaseKey) return [];
  const now = new Date().toISOString();
  const url = `${supabaseUrl}/rest/v1/${table}?select=${columns}&status=eq.published&published_at=lte.${encodeURIComponent(now)}&order=published_at.desc&limit=1000`;
  const headers = { apikey: supabaseKey, Accept: 'application/json' };
  if (supabaseKey.split('.').length === 3) headers.Authorization = `Bearer ${supabaseKey}`;
  try {
    const res = await fetch(url, { headers, signal: AbortSignal.timeout(10_000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (e) {
    console.warn(`[postbuild] could not fetch ${table} (${e.message}); dynamic routes rely on the 404.html fallback`);
    return [];
  }
}

function withMeta(html, { title, description, path, image, type = 'website' }) {
  const url = `${siteUrl}${path}`;
  const fullTitle = title ? `${title} · ${siteName}` : siteName;
  let out = html
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeAttr(fullTitle)}</title>`)
    .replace(/(<link rel="canonical" href=")[^"]*(")/, `$1${escapeAttr(url)}$2`)
    .replace(/(<meta property="og:title" content=")[^"]*(")/, `$1${escapeAttr(fullTitle)}$2`)
    .replace(/(<meta property="og:url" content=")[^"]*(")/, `$1${escapeAttr(url)}$2`)
    .replace(/(<meta property="og:type" content=")[^"]*(")/, `$1${type}$2`);
  if (description) {
    out = out
      .replace(/(<meta name="description" content=")[^"]*(")/, `$1${escapeAttr(description)}$2`)
      .replace(/(<meta property="og:description" content=")[^"]*(")/, `$1${escapeAttr(description)}$2`);
  }
  if (image) out = out.replace(/(<meta property="og:image" content=")[^"]*(")/, `$1${escapeAttr(image)}$2`);
  return out;
}

function write(path, html) {
  const file = join(dist, path, 'index.html');
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, html);
}

function mediaUrl(path) {
  if (!path) return undefined;
  if (/^https:\/\//.test(path)) return path;
  return supabaseUrl ? `${supabaseUrl}/storage/v1/object/public/media/${path.split('/').map(encodeURIComponent).join('/')}` : undefined;
}

const indexPath = join(dist, 'index.html');
if (!existsSync(indexPath)) {
  console.error('[postbuild] dist/index.html not found — run vite build first');
  process.exit(1);
}
const index = readFileSync(indexPath, 'utf8');

// 1. SPA fallback (noindex: it is served with HTTP 404 for unknown paths).
writeFileSync(join(dist, '404.html'), index.replace('</head>', '    <meta name="robots" content="noindex" />\n  </head>'));

// 2. Static routes (+ the admin entry point, never indexed).
for (const [path, title] of STATIC_ROUTES) write(path, withMeta(index, { title, path }));
write('admin', withMeta(index, { title: 'Admin', path: 'admin' }).replace('</head>', '    <meta name="robots" content="noindex, nofollow" />\n  </head>'));

const [projects, posts] = await Promise.all([
  fetchPublished('projects', 'slug,title_en,summary_en,cover_image_path,updated_at'),
  fetchPublished('posts', 'slug,title_en,excerpt_en,cover_image_path,updated_at'),
]);
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
for (const p of projects) {
  if (!SLUG.test(p.slug)) continue;
  write(`projects/${p.slug}`, withMeta(index, { title: p.title_en, description: clip(p.summary_en), path: `projects/${p.slug}`, image: mediaUrl(p.cover_image_path), type: 'article' }));
}
for (const p of posts) {
  if (!SLUG.test(p.slug)) continue;
  write(`blog/${p.slug}`, withMeta(index, { title: p.title_en, description: clip(p.excerpt_en), path: `blog/${p.slug}`, image: mediaUrl(p.cover_image_path), type: 'article' }));
}

// 3. Sitemap + robots.
const today = new Date().toISOString().slice(0, 10);
const entries = [
  { loc: siteUrl, lastmod: today },
  ...STATIC_ROUTES.filter(([p]) => p !== 'system').map(([p]) => ({ loc: `${siteUrl}${p}`, lastmod: today })),
  ...projects.filter((p) => SLUG.test(p.slug)).map((p) => ({ loc: `${siteUrl}projects/${p.slug}`, lastmod: String(p.updated_at).slice(0, 10) })),
  ...posts.filter((p) => SLUG.test(p.slug)).map((p) => ({ loc: `${siteUrl}blog/${p.slug}`, lastmod: String(p.updated_at).slice(0, 10) })),
];
const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.map((e) => `  <url><loc>${escapeXml(e.loc)}</loc><lastmod>${e.lastmod}</lastmod></url>`).join('\n')}
</urlset>
`;
writeFileSync(join(dist, 'sitemap.xml'), xml);
const robotsPath = join(dist, 'robots.txt');
const robots = existsSync(robotsPath) ? readFileSync(robotsPath, 'utf8') : 'User-agent: *\nAllow: /\n';
if (!/^Sitemap:/m.test(robots)) writeFileSync(robotsPath, `${robots.trimEnd()}\nSitemap: ${siteUrl}sitemap.xml\n`);

console.log(`[postbuild] 404.html, ${STATIC_ROUTES.length} static routes, ${projects.length} projects, ${posts.length} posts, sitemap with ${entries.length} URLs`);
