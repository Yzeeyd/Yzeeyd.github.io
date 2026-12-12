# Deployment: Supabase + GitHub Pages

You do this once. Afterwards, everything you publish in the admin dashboard appears on the live site immediately, with no rebuild or redeploy. Deployments are only needed for **code** changes.

```
GitHub Pages (static files)  ──HTTPS──▶  Supabase (Postgres + Auth + Storage)
   React app, built by Actions            content, admin login, images, CVs, models
```

Allow about 30 minutes. You need a GitHub account (you have one) and a free Supabase account.

---

## 1. Create the Supabase project

1. Sign in at <https://supabase.com/dashboard> and click **New project**.
2. Pick a name (for example `yazeed-ai-os`), generate a strong **database password**, store it in your password manager, and choose the region closest to your visitors.
3. When the project is ready, open **Project Settings → API keys** (called **API** in some dashboard versions) and note:
   - **Project URL**, e.g. `https://abcdefghijkl.supabase.co`
   - **Publishable key** (`sb_publishable_…`). On older projects, use the **anon** key instead.
   - **Secret key** (`sb_secret_…`) or the legacy **service_role** key. **Never put this in GitHub variables, `.env` files that start with `VITE_`, or any frontend code.** You only use it once, in step 4, from your own terminal.
   - The **project ref** is the `abcdefghijkl` part of the URL.

## 2. Apply the database schema

The schema, Row Level Security policies, storage buckets and functions live in `supabase/migrations/`. Choose one option.

**Option A: from your computer (recommended the first time)**

```bash
npm ci
npx supabase login                       # opens a browser to authorise the CLI
npx supabase link --project-ref <ref>    # asks for the database password
npx supabase db push --dry-run           # review what will be applied
npx supabase db push
```

**Option B: from GitHub Actions**

1. In the repo, open **Settings → Environments → New environment** and name it `production`.
2. Add secrets `SUPABASE_ACCESS_TOKEN` (create one at <https://supabase.com/dashboard/account/tokens>) and `SUPABASE_DB_PASSWORD`, and a variable `SUPABASE_PROJECT_REF`.
3. Go to **Actions → Apply database migrations → Run workflow**. It runs as a dry run by default. Run it again with "dry run" unticked to apply.

**Option C: in the browser only (nothing to install)**

1. In the Supabase dashboard, open **SQL Editor → New query**.
2. On GitHub, open `supabase/migrations/20261212000100_core_schema.sql`, click **Copy raw file**, paste it into the editor and click **Run**. If asked to confirm a destructive operation, confirm.
3. Repeat for `20261212000200_security.sql`, then `20261212000300_storage_and_rpc.sql`, **in that order**, each in a new query.

If you later switch to the CLI, first mark these as applied: `npx supabase migration repair --status applied 20261212000100 20261212000200 20261212000300`.

Check that it worked: in **Table Editor** you should see `projects`, `posts`, `profile` and the other tables, each marked **RLS enabled**. Under **Storage** you should see the buckets `media` (public) and `private`.

> `db push` does not run `supabase/seed.sql`. That's intentional: the hosted database starts empty. The one built-in demo (the handwritten-digit recognizer) can be added from **Admin → AI demos → Add built-in digit recognizer**.

## 3. Lock down authentication

In the Supabase dashboard:

1. **Authentication → Sign In / Providers**:
   - Turn **off** "Allow new users to sign up". This is required. The database refuses non-admins anyway, but nobody should be able to create accounts.
   - Leave **Email** enabled (it's how you sign in). Turn off anonymous sign-ins and every other provider.
   - Set the minimum password length to **12** or more.
2. **Authentication → URL Configuration**:
   - **Site URL**: `https://yzeeyd.github.io` (or your custom domain).
   - **Redirect URLs**: add `https://yzeeyd.github.io/**`.

## 4. Create your administrator account

Run this from your computer with the **secret** key from step 1. It stays in your terminal and is never committed.

```bash
SUPABASE_URL=https://<ref>.supabase.co \
SUPABASE_SECRET_KEY=<secret key> \
ADMIN_EMAIL=<your email> \
npm run admin:create
```

You will be asked for a password; typing is hidden. The script creates a confirmed user and adds it to `public.admin_users`, the allow-list the database checks. Running it again for the same email resets the password.

**No terminal? Do it in the dashboard instead:**

1. **Authentication → Users → Add user → Create new user.** Enter your email and a strong password (12+ characters), tick **Auto Confirm User**, and create it.
2. **SQL Editor → New query**, replace the email and run:
   ```sql
   insert into public.admin_users (user_id)
   select id from auth.users where email = 'you@example.com';

   select count(*) as admins from public.admin_users;  -- should be 1
   ```

If you used the script, clear the key from your shell history if your shell records it, for example by running `history -d` on that line or starting the command with a space when `HISTCONTROL=ignorespace` is set.

## 5. Configure GitHub Pages

1. Repository **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. Repository **Settings → Secrets and variables → Actions → Variables** tab. These are **variables, not secrets**, because they are public:

   | Variable | Value |
   | --- | --- |
   | `VITE_SUPABASE_URL` | `https://<ref>.supabase.co` |
   | `VITE_SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_…` (or the anon key) |
   | `VITE_SITE_URL` | `https://yzeeyd.github.io/` (with a trailing slash) |
   | `VITE_BASE_PATH` | `/` |

   The build **fails on purpose** if any `VITE_*` value looks like a secret key, so a mistake here cannot leak your secret key.
3. Merge the work into `main`. The **Deploy to GitHub Pages** workflow builds, tests and publishes the site. You can also start it from **Actions → Deploy to GitHub Pages → Run workflow**.

## 6. Verify end to end

1. Open `https://yzeeyd.github.io/admin/login` and sign in.
2. The dashboard shows a **setup checklist**. Fill in **Profile** (name, headline, links, CV), then create your first project.
3. In **Projects → New**, add a title, slug and summary, upload a cover image, and click **Publish**.
4. Open `https://yzeeyd.github.io/projects` in a private window. The project is there; no deploy was needed.

## Updating later

- **Code changes:** push or merge to `main`, and the site redeploys.
- **Schema changes:** add a new file to `supabase/migrations/` (never edit an applied one), then run Option A or B from step 2.
- **SEO extras:** each build also writes per-project and per-article HTML with meta tags, plus `sitemap.xml`, from published content. A nightly scheduled run keeps these fresh. Click **Run workflow** if you want a new article to appear in the sitemap immediately. The page itself is live as soon as you publish.

## Using a project site or custom domain

- **Project site** (`https://<user>.github.io/<repo>/`): set `VITE_BASE_PATH=/<repo>/` and `VITE_SITE_URL=https://<user>.github.io/<repo>/`.
- **Custom domain**: set it under **Settings → Pages → Custom domain**, enable **Enforce HTTPS**, then update `VITE_SITE_URL` and the Supabase **Site URL** and **Redirect URLs**.

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| The site shows "Configuration required" | `VITE_SUPABASE_URL` or `VITE_SUPABASE_PUBLISHABLE_KEY` was missing at build time. Add the variables and re-run the deploy workflow. |
| Signing in works but the dashboard says "not authorised" | Your user is not in `admin_users`. Re-run step 4 with the same email. |
| Saving fails with "permission denied" | Same as above, or your session expired. Sign out and back in. |
| Upload rejected | Check the file type and size. Allowed: PNG, JPEG, WebP, GIF, AVIF (≤10 MiB); PDF, TXT, MD, JSON, ONNX (≤25 MiB). SVG is deliberately not allowed. |
| The desktop status shows "Content database unreachable" | Free Supabase projects can be paused after a period of inactivity. Resume the project from the Supabase dashboard. |
| A refreshed deep link shows the GitHub 404 page | Check that `404.html` exists in the deployed artifact (the build creates it) and that `VITE_BASE_PATH` matches the URL. |
