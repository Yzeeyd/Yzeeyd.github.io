# Database schema

The source of truth is `supabase/migrations/`:

| Migration | Contents |
| --- | --- |
| `20261212000100_core_schema.sql` | Enums, validation helpers in the `private` schema, all tables, `updated_at` / `published_at` / reading-time triggers, and the default profile and settings rows |
| `20261212000200_security.sql` | `private.is_admin()`, revoked default privileges, **RLS on every table** and all table policies |
| `20261212000300_storage_and_rpc.sql` | Storage buckets and policies, plus the RPCs `track_event`, `analytics_summary`, `purge_analytics`, `reorder_rows` and `am_i_admin` |

Regenerate the TypeScript types after any schema change with `npm run db:types`, which writes `src/types/database.ts`. Never edit a migration that has already been applied; add a new one.

## Conventions

- **Bilingual columns:** `<field>_en` and `<field>_ar`. Text columns are `not null default ''`, so "empty" is always `''`, never `null`. A `<table>_has_<field>` constraint requires at least one language for the main title or name.
- **Publishable tables** share `status` (`draft | published | archived`), `published_at`, `sort_order`, often `featured`, plus `created_at` and `updated_at`.
  - A trigger stamps `published_at = now()` the first time a row is published without a date.
  - The public may read a row only when `status = 'published' and published_at <= now()`. A future `published_at` therefore means **scheduled**.
- **Files** are stored as **storage paths** (`projects/2026/<uuid>.png`), not URLs, so the frontend can build public URLs (for `media`) or signed URLs (for `private`). Paths are validated by `private.is_storage_path`: safe characters only, no `..`, no `//`.
- **URLs** must be `https://` (`private.is_https_url`). Asset URLs (`model_url`) may also be a site-relative path such as `/models/...` (`private.is_asset_url`).
- **Dates:** `date` columns for human dates and `timestamptz` for events. Constraints keep end dates on or after start dates.

## Tables

### Singletons
| Table | Purpose | Notable columns |
| --- | --- | --- |
| `profile` (id = 1) | Your identity | names, headline, bio (Markdown), location, availability, `open_to_work`, `public_email`, `avatar_path`, `cv_path_en`, `cv_path_ar`, `github_url`, `linkedin_url`, `website_url`, `kaggle_url`, `huggingface_url`, `scholar_url` |
| `site_settings` (id = 1) | Site configuration | site name and tagline, SEO description, recruiter note, `default_locale`, `boot_sequence_enabled`, `analytics_enabled`, `analytics_retention_days` (7–730), `embed_allowed_hosts` |

The first migration inserts both rows with neutral defaults. The profile name defaults to *Yazeed Alanazi / يزيد العنزي*; change it in **Admin → Profile & CV**.

### Content
| Table | Key columns |
| --- | --- |
| `projects` | `slug` (unique), title, summary, description, architecture, results (Markdown), role, `category`, `technologies[]`, `tags[]`, `github_url`, `demo_url`, `cover_image_path`, cover alt, `architecture_image_path`, `metrics` (jsonb), `started_on`, `completed_on` |
| `project_media` | `project_id` → projects (cascade), `kind` (`image, diagram, document, video, link`), `storage_path` **or** `external_url`, title, alt, `mime_type`, `size_bytes`, `sort_order`. Public only when the parent project is public. |
| `posts` | `slug`, title, excerpt, body (Markdown), cover, `tags[]`, `reading_minutes` (trigger: words ÷ 200) |
| `certifications` | name, issuer, description, `issued_on`, `expires_on`, `credential_id`, `verification_url`, `image_path`, `skills[]` |
| `skill_categories` | name |
| `skills` | `category_id` → skill_categories (set null), name, description, `level` (`familiar, proficient, advanced, expert`) |
| `experiences` | `kind` (`work, internship, research, teaching, volunteer, leadership, other`), organisation, role, location, description, `technologies[]`, `started_on`, `ended_on` (null = current), `url`, `logo_path` |
| `education` | institution, degree, field, description, `grade`, `started_on`, `ended_on`, `is_expected`, `url`, `logo_path` |
| `roadmap_items` | `track` (`career, learning, research, project`), `progress` (`planned, in_progress, completed`), title, description, `target_date`, `completed_on`, `link_url` |
| `ai_demos` | `slug`, `runner` (see [AI.md](AI.md)), title, description, `model_card` (Markdown), `model_path` **or** `model_url`, `labels[]`, `config` (jsonb), `external_url`, `embed_url`, `project_id` → projects (set null) |

`metrics` is an array of `{label_en, label_ar, value, note_en, note_ar}`. `private.valid_metrics` requires a non-empty `value` and at least one label. These are values **you** enter; nothing generates them.

### Administration
| Table | Purpose | Access |
| --- | --- | --- |
| `admin_users` | Allow-list of `auth.users` ids that may manage content | A user may read only their own row. Writes only via SQL or the service role (`scripts/create-admin.mjs`). |
| `media_assets` | Index of uploaded files: `bucket`, `path`, `file_name`, `mime_type`, `size_bytes`, `width`, `height`, alt EN/AR, `created_by` | Admins only |
| `analytics_events` | `event` (`pageview, cv_download, demo_run, outbound`), `path`, `referrer_host`, `locale`, `device`, `created_at` | Insert only via `track_event()`. Admins may read and delete. |

## Functions

| Function | Who can call | What it does |
| --- | --- | --- |
| `private.is_admin()` | used inside policies | `exists (select 1 from admin_users where user_id = auth.uid())`. `SECURITY DEFINER`, `search_path = ''`. |
| `public.am_i_admin()` | authenticated | Lets the UI decide which screen to show. **Not** a security boundary; the policies are. |
| `public.track_event(event, path, referrer_host, locale, device)` | anon, authenticated | Records an anonymous event when analytics are enabled. Strips query strings and fragments, validates every field, ignores `/admin`. |
| `public.analytics_summary(days)` | admin | Totals, a daily series and top pages, referrers, devices and locales for the last 1–730 days (the UI offers 7, 30, 90 and 365). |
| `public.purge_analytics()` | admin | Deletes events older than `analytics_retention_days`. |
| `public.reorder_rows(table, ids[])` | admin | Sets `sort_order` from array position. Only accepts the orderable content tables. |

## Storage

| Bucket | Public | Folders | Extensions |
| --- | --- | --- | --- |
| `media` | read by exact URL (anon cannot list) | `projects, posts, certifications, profile, cv, models, experience, education, general` | png, jpg, jpeg, webp, gif, avif, pdf, json, txt, md, onnx |
| `private` | no | `backups, documents, drafts` | the above plus zip |

Both buckets enforce a MIME allow-list (no SVG or HTML) and a 25 MiB limit server-side. The client additionally caps images at 10 MiB and checks magic bytes.

## Tests

- `supabase/tests/database/01_schema_hardening.test.sql`: RLS enabled and at least one policy on every table; `anon` has no write privileges and cannot read `admin_users`, `analytics_events` or `media_assets`; no API role can write `admin_users`; `search_path` is pinned on every `SECURITY DEFINER` function; RPC execute grants; bucket privacy, size limits and the no-SVG MIME list.
- `supabase/tests/database/02_rls_behaviour.test.sql`: behaviour as anon, as a signed-in non-admin and as an admin.
- `tests/integration/security.test.ts`: the same guarantees over the real HTTP APIs, including Storage.

Run them with `npm run db:test` and `npm run test:integration` (local stack required, see [SETUP.md](SETUP.md)).

## Example: an ad-hoc query in the SQL editor

```sql
-- What is publicly visible right now?
select slug, title_en, published_at
from public.projects
where status = 'published' and published_at <= now()
order by featured desc, sort_order, published_at desc;
```
