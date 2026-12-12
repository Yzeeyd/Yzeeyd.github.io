# AGENTS.md: working on this repository

Guidance for anyone, human or AI, changing this code. Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/SECURITY.md](docs/SECURITY.md) first.

## Non-negotiable rules

1. **Never hard-code portfolio content** (names, projects, metrics, certificates, dates, bios) in components. Content lives in Supabase and is edited in `/admin`. UI strings go in `src/i18n/en.ts` **and** `src/i18n/ar.ts`.
2. **Never fabricate** achievements, certifications, metrics, testimonials or AI output. Empty data gets an empty state. A demo without a real model shows "requires a trained model".
3. **Security lives in the database.** Frontend guards are UX only. Every new table needs RLS enabled, explicit policies (public reads limited to `status = 'published' and published_at <= now()`, writes only via `(select private.is_admin())`) and minimal grants. Keep pgTAP and integration tests passing.
4. **No secrets in the frontend.** Only `VITE_SUPABASE_URL` and the publishable or anon key may be `VITE_*`. The secret or service-role key is for `scripts/create-admin.mjs` and local tests only. The build enforces this (`scripts/check-env-safety.mjs`, `scripts/scan-dist.mjs`); don't weaken those checks.
5. **Render user content safely.** Markdown goes only through `renderMarkdown` / `<Markdown>` (DOMPurify). Never use `dangerouslySetInnerHTML` with anything else. Uploads go through `validateFile` (`src/lib/uploads.ts`) and must also be allowed by the storage policies.
6. **Never edit an applied migration.** Add a new file in `supabase/migrations/`.
7. **Accessibility and RTL are features.** Use logical CSS (`ms-`, `pe-`, `start-`), accessible names on icon buttons, `dir="ltr"` islands for code, URLs and paths, and keep axe passing.

## Commands

```bash
npm run lint && npm run typecheck && npm test     # fast checks, no services needed
npm run db:start                                  # local Supabase (Docker)
npm run db:test && npm run test:integration       # database and security
E2E_ADMIN_EMAIL=… E2E_ADMIN_PASSWORD=… npm run test:e2e
npm run build                                     # full production build and checks
```

Before committing, run at least lint, typecheck, unit tests and build. If you touch SQL, storage or auth, also run the database and integration suites. If you touch UI, also run E2E and accessibility.

## Where things go

| Change | Files |
| --- | --- |
| New content field | migration → `npm run db:types` → `src/admin/entities.ts` (one field line) → `src/data/public.ts` select list → the app component |
| New content type | migration (table + RLS + grants + `reorder_rows` allow-list if orderable) → entity in `entities.ts` → `BACKUP_TABLES` in `src/admin/backup.ts` → public query and app |
| New public app | component in `src/apps/<name>/`, register in `src/os/apps.ts`, add the route to `STATIC_ROUTES` in `scripts/postbuild.mjs`, add i18n keys, add an E2E and axe check |
| New AI demo type | runner in `src/features/ai/runners/`, register in `src/features/ai/registry.ts` (no migration needed), document it in `docs/AI.md` |
| New UI string | both `en.ts` and `ar.ts`; the parity test fails otherwise |

## Conventions

- TypeScript strict; no `any` without a comment explaining why. Import from `@/…`.
- Data fetching uses TanStack Query hooks in `src/data/public.ts` (public) or `src/admin/data.ts` (admin). Every view handles loading, error and empty states.
- Components are small and focused; anything above about 300 lines should be split.
- Styling uses Tailwind utilities with design tokens (`bg-surface`, `text-fg-muted`), not raw hex values. The one deliberate exception is the Terminal, which uses a fixed always-dark palette in both themes. New colours must meet 4.5:1 (see [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md)).
- Animations go through Framer Motion and must respect `usePrefs().reducedMotion`.
- Routes must work as deep links on GitHub Pages: no hash routing, and keep `404.html` generation intact.
- Commits are small and descriptive, one milestone per commit.

## Gotchas

- `react-router` v7 is used in declarative mode (`BrowserRouter`), so data-router APIs like `useBlocker` are unavailable. The admin uses its own unsaved-changes guard.
- ONNX Runtime's wasm is emitted by Vite from `onnxruntime-web/wasm`. Don't add `wasmPaths` or copy scripts.
- Local Supabase in restricted networks may need `SUPABASE_INTERNAL_IMAGE_REGISTRY=docker.io`; set `DO_NOT_TRACK=1` to disable CLI telemetry.
- The pgTAP hardening test fails if any public table lacks RLS or a policy. That is intentional.
