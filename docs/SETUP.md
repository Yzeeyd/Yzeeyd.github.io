# Local development

## Prerequisites

- **Node.js 20.19+** (22 LTS recommended) and npm
- **Docker** (Docker Desktop, OrbStack, Colima or Podman) for the local Supabase stack
- Python 3.10+ only if you want to retrain the digit model (see [AI.md](AI.md))

## First run

```bash
npm ci                 # installs dependencies, including the Supabase CLI
npm run db:start       # starts Postgres, Auth, Storage and the API; applies migrations and the seed
npx supabase status    # prints the local URL and keys
```

Create `.env.local` from the template. It already contains the standard local **publishable** key; check that it matches what `supabase status` prints. Local default keys are the same on every machine and are not secret.

```bash
cp .env.example .env.local
```

Create a local administrator:

```bash
SUPABASE_URL=http://127.0.0.1:54321 \
SUPABASE_SECRET_KEY="$(npx supabase status -o json | jq -r '.SECRET_KEY // .SERVICE_ROLE_KEY')" \
ADMIN_EMAIL=admin@example.test \
npm run admin:create          # prompts for a password (12+ characters)
```

Start the app:

```bash
npm run dev            # http://localhost:5173  ·  admin at http://localhost:5173/admin
```

A fresh database has the default profile, default settings and one published demo (the digit recognizer). Everything else is empty until you add it in the admin; the public site shows empty states rather than placeholder content.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Vite dev server with HMR |
| `npm run build` | Env safety check → type-check → production build → 404/SEO/sitemap → secret scan of `dist/` |
| `npm run preview` | Serves `dist/` at http://localhost:4173 |
| `npm run lint` / `npm run typecheck` | ESLint / `tsc -b` |
| `npm test` | Unit tests (Vitest) |
| `npm run db:start` / `db:stop` / `db:reset` | Manage the local stack; `db:reset` re-applies migrations and the seed and **wipes local data** |
| `npm run db:test` | pgTAP database tests |
| `npm run db:types` | Regenerate `src/types/database.ts` from the local schema |
| `npm run test:integration` | RLS and storage security tests over HTTP (creates and deletes its own users and rows) |
| `npm run test:e2e` | Playwright end-to-end and axe accessibility tests (see below) |
| `npm run admin:create` | Create or reset an admin account (needs the secret key) |

### Running the end-to-end tests

```bash
E2E_ADMIN_EMAIL=admin@example.test E2E_ADMIN_PASSWORD='<the password you chose>' npm run test:e2e
```

The tests start Vite on port 5173 (or reuse a running dev server). They create a project, upload an image, publish it, check it from a logged-out browser, and then delete everything they created.

## Changing the schema

1. `npx supabase migration new <short_name>` creates `supabase/migrations/<timestamp>_<short_name>.sql`.
2. Write the SQL. For a new table: **enable RLS**, add explicit policies (public reads of published rows, admin-only writes via `private.is_admin()`) and `grant` only what's needed. The pgTAP hardening test fails if any table lacks RLS or policies.
3. `npm run db:reset && npm run db:test && npm run test:integration`
4. `npm run db:types`, then add the field to `src/admin/entities.ts` and to the public query in `src/data/public.ts`.

## Troubleshooting

- **`supabase start` fails pulling images:** some networks block the default image registry. Set `SUPABASE_INTERNAL_IMAGE_REGISTRY=docker.io` and try again.
- **CLI telemetry:** the Supabase CLI sends anonymous usage data by default. Export `DO_NOT_TRACK=1` to turn it off (CI does this).
- **Port already in use:** stop other Supabase projects (`npx supabase stop --project-id <id>`) or change the ports in `supabase/config.jsonc`.
- **"Configuration required" screen:** `.env.local` is missing or the dev server was started before you created it. Restart `npm run dev`.
- **Admin says "not authorised":** run `npm run admin:create` again with the same email; it re-adds the user to the allow-list.
