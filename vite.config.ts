import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath, URL } from 'node:url';
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

// The base path lets the same build run on a GitHub user site (`/`) or a
// project site (`/<repo>/`). Set VITE_BASE_PATH in the build environment.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const base = normaliseBase(env.VITE_BASE_PATH ?? '/');
  const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };

  return {
    base,
    plugins: [react(), tailwindcss(), contentSecurityPolicy(env.VITE_SUPABASE_URL ?? '')],
    define: {
      __APP_VERSION__: JSON.stringify(pkg.version),
      __BUILD_COMMIT__: JSON.stringify(gitCommit()),
      __BUILD_TIME__: JSON.stringify(mode === 'test' ? '' : new Date().toISOString()),
    },
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    build: {
      target: 'es2022',
      sourcemap: false,
      chunkSizeWarningLimit: 600,
      rolldownOptions: {
        output: {
          // Long-lived vendor chunks so app updates do not invalidate them.
          advancedChunks: {
            groups: [
              { name: 'vendor-react', test: /node_modules[\\/](react|react-dom|scheduler|react-router)[\\/]/ },
              { name: 'vendor-supabase', test: /node_modules[\\/](@supabase|iceberg-js|tslib)[\\/]/ },
              { name: 'vendor-motion', test: /node_modules[\\/](framer-motion|motion-dom|motion-utils)[\\/]/ },
            ],
          },
        },
      },
    },
    optimizeDeps: {
      exclude: ['onnxruntime-web'],
    },
    test: {
      globals: true,
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      include: ['src/**/*.test.{ts,tsx}'],
      css: false,
    },
  };
});

function gitCommit(): string {
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA.slice(0, 7);
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    return 'dev';
  }
}

function normaliseBase(value: string): string {
  let b = value.trim() || '/';
  if (!b.startsWith('/')) b = `/${b}`;
  if (!b.endsWith('/')) b = `${b}/`;
  return b;
}

/**
 * Production Content-Security-Policy (GitHub Pages cannot send headers, so it
 * is a <meta> tag). Scripts may only come from this origin; 'wasm-unsafe-eval'
 * is required to compile the ONNX Runtime WebAssembly module. Images, model
 * files and embeds may be https URLs the administrator configured; embeds are
 * additionally limited by the allow-list in site settings. Dev builds skip it
 * because Vite's HMR client injects inline scripts.
 */
function contentSecurityPolicy(supabaseUrl: string): Plugin {
  const supabase = URL.canParse(supabaseUrl) ? new URL(supabaseUrl).origin : '';
  const realtime = supabase.replace(/^http/, 'ws');
  const policy = [
    "default-src 'self'",
    "script-src 'self' 'wasm-unsafe-eval'",
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: https: ${supabase}`,
    "font-src 'self' data:",
    `connect-src 'self' https: ${supabase} ${realtime}`,
    "media-src 'self' blob: https:",
    "worker-src 'self' blob:",
    'frame-src https:',
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ]
    .map((d) => d.trim())
    .join('; ');
  return {
    name: 'yaios-csp',
    apply: 'build',
    transformIndexHtml(html) {
      return html.replace('<meta charset="UTF-8" />', `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`);
    },
  };
}
