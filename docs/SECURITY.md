# Security model

YAZEED AI OS is a static single-page app (GitHub Pages) backed by Supabase. The site has no application server, so the browser talks to Supabase directly. **Every security decision is therefore enforced in Postgres and in Supabase Storage policies, never only in React.** The admin UI's guards are a convenience; if you deleted them, nothing would change for an attacker.

## Assets and actors

| Actor | Can do |
| --- | --- |
| Anonymous visitor (`anon` role) | Read **published** content whose publish time has passed; read files in the public `media` bucket by exact URL; call `track_event()` (analytics, if enabled). |
| Signed-in user who is **not** in `admin_users` | Exactly what anon can do, plus read their own `admin_users` row (always empty for them). Public registration is disabled, so such accounts exist only if someone creates them in the dashboard. They are covered anyway. |
| Administrator (a row in `public.admin_users`) | Full CRUD on content tables, both storage buckets, analytics and backups. |
| `service_role` / secret key | Bypasses RLS. Used **only** by `scripts/create-admin.mjs` and the integration tests, from a terminal. It is never in frontend code or in any `VITE_*` variable. |

## Controls

### Authentication
- **Public sign-up is disabled** (`auth.enable_signup = false` in `supabase/config.jsonc`, and you must also disable it in the hosted dashboard; see [DEPLOYMENT.md](DEPLOYMENT.md)). Anonymous sign-ins are disabled. Passwords must be at least 12 characters.
- The admin account is created out of band with `npm run admin:create`, which uses the secret key locally and adds the user to `admin_users`.
- The login page shows one generic error after a fixed delay, so it does not reveal whether an account exists. There is no sign-up or "forgot password" UI.
- Supabase rate-limits sign-in attempts per IP.

### Authorization at the database level
- `public.admin_users` is the allow-list. `private.is_admin()` is a `SECURITY DEFINER` function with `search_path = ''`, in the non-exposed `private` schema, that checks `auth.uid()` against it.
- **RLS is enabled on every table in `public`.** A pgTAP test (`supabase/tests/database/01_schema_hardening.test.sql`) fails if any table lacks RLS, so a new table cannot silently ship without it.
- Default privileges are revoked. `anon` gets `SELECT` only, on content tables. Writes are granted to `authenticated` but every write policy requires `private.is_admin()`.
- Public read policies require `status = 'published' AND published_at <= now()`, so drafts, archived and scheduled items are invisible. `project_media` rows are visible only when their parent project is.
- `admin_users`: a user can read only their own row. No role can insert or update it through the API, so nobody can promote themselves.
- `analytics_events`: there is no public read. Inserts go only through `track_event()`, which validates the event and **strips query strings and fragments** from paths. The function never records `/admin` paths and does not store IP addresses, user agents or any identifier.
- Admin RPCs (`analytics_summary`, `purge_analytics`, `reorder_rows`) re-check `is_admin()` inside the function and are not executable by `anon`. `reorder_rows` only accepts a fixed list of tables.
- `CHECK` constraints reject malformed data whatever the client sends: slugs, `https:` URLs only (no `javascript:`), storage paths without `..` or `//`, tag/host formats, metric shapes, text lengths and date ranges.

### Storage
- Bucket **`media`** is public-read, so published pages can show images and CVs without signed URLs. Only admins can write.
- Bucket **`private`** has no public access at all. Admins read from it with short-lived signed URLs. Backups and private documents go here.
- Both buckets have a **server-side MIME allow-list** and a **25 MiB limit**. SVG and HTML are not allowed because they can carry script.
- Storage policies also check the **object name**: it must sit in a known top-level folder, have an allowed extension, and contain no traversal. This blocks names like `x.png.html`, root-level files and encoded `..`.
- The client also validates extension, declared MIME type, size and **magic bytes** before uploading (`src/lib/uploads.ts`), so a renamed `.exe` is rejected with a clear error. This is for usability; the server checks above are the real boundary.
- **Trade-off, stated plainly:** an image you upload to `media` for a *draft* project can be fetched by anyone who knows its exact URL. URLs contain a random UUID (`projects/2026/3f0c….png`), and anon cannot list the bucket, so they cannot be guessed or enumerated. They are still not secret. Put anything confidential in the `private` bucket. Deleting a file in the media library removes it from storage immediately.

### Content rendering (XSS)
- Markdown (bios, articles, project write-ups) is rendered with `marked` and then sanitised with **DOMPurify**. The tag and attribute lists are explicit; `script`, `style`, `iframe`, `object`, `embed`, `form`, `svg` and `math` are forbidden, as are inline `style` and `srcset`. Only `http(s):`, `mailto:` and relative links survive, and external links get `rel="noopener noreferrer nofollow"`. Unit tests cover common payloads.
- Every other string is rendered as React text, never as HTML.
- AI demo embeds are shown only if their host is on the **embed allow-list** in Site settings, and they render in a sandboxed `<iframe>`. Exact host or subdomain matching rejects look-alikes such as `huggingface.co.evil.com`.
- **Content-Security-Policy** (a `<meta>` tag injected at build time, because GitHub Pages cannot send headers) allows scripts only from the site's own origin, plus `'wasm-unsafe-eval'` for ONNX Runtime. `object-src`, `base-uri` and `form-action` are locked down.

### Secrets and configuration
- The only values in the browser bundle are the Supabase URL and the **publishable** (or legacy anon) key. Both are public by design; RLS is what protects the data.
- `scripts/check-env-safety.mjs` runs before every build. It **fails the build** if any `VITE_*` variable looks like a secret: a secret-key prefix, a JWT whose role is not `anon`, a database URL, or a name containing `SECRET`, `SERVICE_ROLE` or `PASSWORD`.
- `scripts/scan-dist.mjs` runs after every build and scans the emitted files for the same patterns.
- `.env` and `.env.*` files are git-ignored (except `.env.example`). GitHub Actions uses repository **variables** for public values and **secrets** only for the manual migration workflow.

### Search engines and privacy
- `/admin/*` pages carry `noindex, nofollow` and are excluded from the sitemap.
- Analytics set no cookies and are skipped when the visitor sends Do Not Track or Global Privacy Control, has opted out (System app), is a bot, or is an automated browser. Retention is configurable from 7 to 730 days, and the Analytics page has a purge button. To purge automatically, see [ADMIN_GUIDE.md](ADMIN_GUIDE.md#analytics).

## How this is tested

| Layer | Where | What it proves |
| --- | --- | --- |
| Database (pgTAP) | `supabase/tests/database/*.test.sql` | RLS on every table, function `search_path`s, grants, constraints, policy behaviour per role. |
| API integration | `tests/integration/security.test.ts` | Against a real local Supabase. Sign-up is refused. Anon and a signed-in non-admin cannot read drafts, cannot write any table, cannot call admin RPCs, cannot upload, and cannot list private files. Storage rejects SVG, HTML, unknown folders, double extensions, encoded traversal and oversized files. Signed URLs work for admins. |
| Browser E2E | `tests/e2e/admin-guard.spec.ts` | A signed-in non-admin is refused by the dashboard. Then, **using that browser session's own JWT** against the REST and Storage APIs directly (bypassing the UI), writes, self-promotion and uploads are all refused. |
| Browser E2E | `tests/e2e/admin-publish.spec.ts` | Unpublished projects are invisible to anon, become visible on publish, and disappear again on unpublish or delete. Deleted files return 4xx. |
| Unit | `src/lib/markdown.test.ts`, `src/lib/uploads.test.ts`, `src/features/ai/ai.test.ts` | Sanitiser payloads, magic-byte and size validation, the embed host allow-list. |
| Build | `check-env-safety.mjs`, `scan-dist.mjs` | No server credentials can reach the bundle. |

All of these run in CI (`.github/workflows/ci.yml`).

## Operating checklist

- [ ] Sign-ups disabled in the hosted Supabase dashboard (Authentication → Sign In / Providers → "Allow new users to sign up" off).
- [ ] Exactly one row in `admin_users`, for your account.
- [ ] The secret key is stored only in a password manager, not in the repo or in Actions variables.
- [ ] Repository variables contain only `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SITE_URL` and `VITE_BASE_PATH`.
- [ ] Use a strong, unique admin password, and consider enabling MFA on your Supabase *account* (the dashboard login).
- [ ] Download a backup from Admin → Backup after significant edits.

## Reporting

If you find a vulnerability, please open a private security advisory on the GitHub repository rather than a public issue.
