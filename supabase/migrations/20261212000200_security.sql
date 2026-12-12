-- =============================================================================
-- YAZEED AI OS — authorization, grants and Row Level Security
-- -----------------------------------------------------------------------------
-- Model:
--   * anon / authenticated  → may READ published content only.
--   * administrators        → authenticated users listed in public.admin_users;
--                             may read and write everything.
--   * service_role          → bypasses RLS (server-side scripts only; never in
--                             the browser).
-- Writes are blocked twice: table GRANTs (anon has no write privilege at all)
-- and RLS policies (authenticated users must also pass private.is_admin()).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Admin check. SECURITY DEFINER so it can read admin_users regardless of the
-- caller's RLS; lives in the non-exposed `private` schema.
-- -----------------------------------------------------------------------------
create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.admin_users au where au.user_id = (select auth.uid())
  );
$$;
revoke all on function private.is_admin() from public;
grant execute on function private.is_admin() to anon, authenticated, service_role;

-- Lock down helper functions in `private`; only what policies need is granted.
revoke all on all functions in schema private from public;
grant execute on function private.is_admin() to anon, authenticated, service_role;
grant execute on function private.is_https_url(text), private.is_asset_url(text),
  private.is_storage_path(text), private.is_slug(text), private.valid_tags(text[]),
  private.valid_metrics(jsonb), private.valid_hosts(text[])
  to anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- Secure-by-default privileges: new objects created later in `public` are NOT
-- automatically exposed to API roles. Each migration must GRANT explicitly.
-- -----------------------------------------------------------------------------
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public revoke execute on functions from public, anon, authenticated;

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Enable RLS on EVERY table in the public schema (also enforced by a test).
-- -----------------------------------------------------------------------------
do $$
declare
  r record;
begin
  for r in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', r.tablename);
  end loop;
end;
$$;

-- -----------------------------------------------------------------------------
-- admin_users: a signed-in user can see only their own row (used by the UI to
-- decide whether to show the dashboard). No write policies → no API writes.
-- -----------------------------------------------------------------------------
grant select on public.admin_users to authenticated;

create policy "admin_users: read own row"
  on public.admin_users for select to authenticated
  using (user_id = (select auth.uid()));

-- -----------------------------------------------------------------------------
-- Singletons: public read, admin update, nobody inserts/deletes via the API.
-- -----------------------------------------------------------------------------
grant select on public.profile, public.site_settings to anon, authenticated;
grant update on public.profile, public.site_settings to authenticated;

create policy "profile: public read" on public.profile
  for select to anon, authenticated using (true);
create policy "profile: admin update" on public.profile
  for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy "site_settings: public read" on public.site_settings
  for select to anon, authenticated using (true);
create policy "site_settings: admin update" on public.site_settings
  for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- -----------------------------------------------------------------------------
-- Content tables with a publication workflow.
-- Public: status = 'published' AND published_at <= now() (supports scheduling).
-- -----------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'projects', 'certifications', 'skill_categories', 'skills', 'experiences',
    'education', 'roadmap_items', 'posts', 'ai_demos'
  ] loop
    execute format('grant select on public.%I to anon, authenticated', t);
    execute format('grant insert, update, delete on public.%I to authenticated', t);

    execute format($p$
      create policy "%1$s: public reads published" on public.%1$I
        for select to anon, authenticated
        using (status = 'published' and published_at is not null and published_at <= now())
    $p$, t);

    execute format($p$
      create policy "%1$s: admin reads all" on public.%1$I
        for select to authenticated
        using ((select private.is_admin()))
    $p$, t);

    execute format($p$
      create policy "%1$s: admin inserts" on public.%1$I
        for insert to authenticated
        with check ((select private.is_admin()))
    $p$, t);

    execute format($p$
      create policy "%1$s: admin updates" on public.%1$I
        for update to authenticated
        using ((select private.is_admin()))
        with check ((select private.is_admin()))
    $p$, t);

    execute format($p$
      create policy "%1$s: admin deletes" on public.%1$I
        for delete to authenticated
        using ((select private.is_admin()))
    $p$, t);
  end loop;
end;
$$;

-- -----------------------------------------------------------------------------
-- project_media: visible publicly only when its parent project is visible.
-- -----------------------------------------------------------------------------
grant select on public.project_media to anon, authenticated;
grant insert, update, delete on public.project_media to authenticated;

create policy "project_media: public reads media of published projects"
  on public.project_media for select to anon, authenticated
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_media.project_id
        and p.status = 'published'
        and p.published_at is not null
        and p.published_at <= now()
    )
  );
create policy "project_media: admin reads all" on public.project_media
  for select to authenticated using ((select private.is_admin()));
create policy "project_media: admin inserts" on public.project_media
  for insert to authenticated with check ((select private.is_admin()));
create policy "project_media: admin updates" on public.project_media
  for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "project_media: admin deletes" on public.project_media
  for delete to authenticated using ((select private.is_admin()));

-- -----------------------------------------------------------------------------
-- media_assets: admin only (the public never needs the library index).
-- -----------------------------------------------------------------------------
grant select, insert, update, delete on public.media_assets to authenticated;

create policy "media_assets: admin all" on public.media_assets
  for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- -----------------------------------------------------------------------------
-- analytics_events: nobody inserts directly (use track_event); admin reads and
-- purges.
-- -----------------------------------------------------------------------------
grant select, delete on public.analytics_events to authenticated;

create policy "analytics_events: admin reads" on public.analytics_events
  for select to authenticated using ((select private.is_admin()));
create policy "analytics_events: admin deletes" on public.analytics_events
  for delete to authenticated using ((select private.is_admin()));
