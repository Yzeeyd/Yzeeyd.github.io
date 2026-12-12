# Architecture

## Overview

```
┌──────────────────────── Browser ────────────────────────┐
│  React 19 SPA (Vite build, served by GitHub Pages)       │
│                                                          │
│  OsShell ─ desktop (≥1024 px): windows, dock, palette    │
│          └ mobile  (<1024 px): launcher + full pages      │
│  Apps: about · projects · playground · vision · certs ·  │
│        career · roadmap · blog · terminal · contact ·    │
│        system · recruiter (standalone) · admin (lazy)     │
│                                                          │
│  TanStack Query ── supabase-js (publishable key) ────────┼──▶ Supabase
│  ONNX Runtime Web (wasm) ── models from /models or media │     Postgres + RLS
│  Canvas CV pipeline (pure TS, no server)                 │     Auth (email/pw)
└──────────────────────────────────────────────────────────┘     Storage (media, private)
```

There is no application server. The browser reads published content directly from Supabase with the public publishable key, and **Row Level Security decides what each request may see or change** (see [SECURITY.md](SECURITY.md)). The admin dashboard is part of the same SPA. It is lazy-loaded at `/admin`, and its writes succeed only for users on the `admin_users` allow-list.

## Routing on static hosting

GitHub Pages can only serve files, so routing works like this:

1. **Clean URLs with `BrowserRouter`.** Every path is a real URL (`/projects/my-project`), not a `#/` hash.
2. **`404.html` fallback.** `scripts/postbuild.mjs` copies the built `index.html` to `dist/404.html`. Any path without a file is served that page; the app boots with the real URL and the router renders the right view. This is why **newly published content works instantly with no rebuild.** The fallback is marked `noindex` so search engines never index the 404 response itself.
3. **Pre-rendered entry files for SEO.** Postbuild also writes `dist/<route>/index.html` for each static route, and for each published project and post (fetched at build time with the publishable key). Each has its own `<title>`, description, canonical and Open Graph tags. These return HTTP 200 and give crawlers and link previews real metadata. They are an optimisation only; content is always fetched live.
4. **`sitemap.xml`** plus a `Sitemap:` line in `robots.txt`. `/admin` is excluded and gets `noindex, nofollow`.
5. **Base path.** `VITE_BASE_PATH` (`/` for a user site, `/<repo>/` for a project site) feeds Vite's `base` and the router's `basename`.

A nightly scheduled deploy refreshes the pre-rendered files and sitemap.

## Source layout

```
src/
  app/            App root: providers, top-level routes, config-missing screen
  os/             The OS shell: OsShell, Window, windowStore (reducer), Dock, TopBar,
                  CommandPalette (Ctrl/⌘+K), BootScreen, DesktopWidgets, NeuralBackground,
                  apps.ts (the app registry: id, route prefixes, icon, window size)
  apps/           One folder per app (about, projects, playground, vision, career, …)
  features/
    ai/           Runner registry, ONNX session cache, digit preprocessing, image
                  preprocessing, runners/ (DigitRecognizer, ImageClassifier, External, Embed)
    vision/       cv.ts: grayscale, Gaussian blur, Sobel, Canny, Otsu, sharpen, histogram
  admin/          CMS: auth, guarded layout, entity config (entities.ts) → generic list,
                  editor and preview; media library, profile, settings, analytics, backup
  data/public.ts  Every public query (published rows only) as TanStack Query hooks
  lib/            supabase client, env, markdown + sanitiser, uploads validation,
                  analytics, SEO meta, localisation helpers, preferences
  i18n/           en.ts and ar.ts UI dictionaries (parity enforced by tests), provider
  components/     UI primitives (Button, Dialog, Form, Toast, Content, Markdown, …)
supabase/         config, migrations, seed (built-in demo only), pgTAP tests
scripts/          env safety check, postbuild (404/SEO/sitemap), dist secret scan, create-admin
tests/            integration (RLS/storage over HTTP) and e2e (Playwright + axe)
ml/digits/        Reproducible training script for the starter digit model
public/models/    The starter ONNX model and its generated model card
```

### The OS shell
- `apps.ts` is the registry. Each app declares its route prefixes. The URL is the source of truth: opening an app navigates, and navigating focuses or opens the matching window.
- `windowStore.ts` is a pure reducer (open, focus, minimise, maximise, move, resize, close) with unit tests.
- On small screens, the same app components render as full pages with a back button. There is no separate mobile code path per app.
- Every app also works standalone at its URL, for deep links, crawlers and screen readers.

### Data flow
- Public reads go through `src/data/public.ts`. They select explicit columns, use stable query keys, and handle errors and empty states in every app.
- Admin CRUD goes through `src/admin/data.ts`, using the same client and therefore the same RLS. After a successful write it invalidates the `admin` and `public` query caches, so an open public tab updates on its next refetch.
- **No portfolio content is hard-coded in components.** UI strings live in `i18n/`. Content comes from the database: profile, projects, certificates, skills, experience, education, roadmap, posts, demos and settings. The default profile and settings rows are seeded by the first migration so a fresh install renders.

### Admin CMS
`entities.ts` describes each content type once: fields, types, bilingual flags, limits mirroring the DB constraints, upload folders and allowed file kinds. `EntityList`, `EntityEditor`, `EntityPreview` and `validation.ts` are generic over that config, so adding a field is a migration plus a single config line. Previews render with the **same components the public site uses**.

### AI and computer vision
See [AI.md](AI.md). In short: ONNX Runtime Web (wasm backend, lazy-loaded) runs models in the browser, and the CV lab is plain TypeScript on canvas pixel buffers. Nothing is sent to a server, and nothing is simulated.

## Performance

- Route-level and app-level code splitting; the admin, Markdown/highlight.js and ONNX Runtime load only when needed.
- Long-lived vendor chunks (`vendor-react`, `vendor-supabase`, `vendor-motion`) survive app updates in the browser cache.
- The initial public load is about 260 KB gzipped (JS + CSS). The ONNX Runtime wasm (about 15 MB, about 3.8 MB gzipped, then cached) loads only when a demo runs.
- Fonts are self-hosted (`@fontsource`), with no third-party requests.
- The animated background pauses when the tab is hidden and is disabled under `prefers-reduced-motion`.

## Testing

| Suite | Command | Needs |
| --- | --- | --- |
| Unit (Vitest + Testing Library) | `npm test` | nothing |
| Database (pgTAP) | `npm run db:test` | local Supabase |
| Security integration | `npm run test:integration` | local Supabase |
| E2E + accessibility (Playwright + axe) | `npm run test:e2e` | local Supabase, an admin account (`E2E_ADMIN_EMAIL` / `E2E_ADMIN_PASSWORD`) |

CI (`.github/workflows/ci.yml`) runs all of them on every push and pull request.
