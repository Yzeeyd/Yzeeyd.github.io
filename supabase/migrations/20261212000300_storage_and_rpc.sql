-- =============================================================================
-- YAZEED AI OS — storage buckets, storage policies and RPC functions
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Buckets. MIME types and size limits are enforced server-side by the Storage
-- API, in addition to the client-side checks in src/lib/uploads.ts.
--
--   media   : public-read assets used by published pages (images, CV PDFs,
--             model files). Paths are random UUIDs and the bucket cannot be
--             listed by the public (no SELECT policy for anon).
--   private : admin-only files (backups, private documents). Never public.
-- SVG is deliberately NOT allowed (it can carry script).
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'media', 'media', true, 26214400, -- 25 MiB
    array[
      'image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif',
      'application/pdf', 'application/json', 'text/plain', 'text/markdown',
      'application/octet-stream'
    ]
  ),
  (
    'private', 'private', false, 26214400,
    array[
      'image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif',
      'application/pdf', 'application/json', 'text/plain', 'text/markdown',
      'application/octet-stream', 'application/zip'
    ]
  )
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Allowed top-level folders and file extensions (defence in depth: the Storage
-- API checks the declared MIME type, these policies check the object name).
create or replace function private.is_allowed_object_name(p_bucket text, p_name text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select
    private.is_storage_path(p_name)
    and split_part(p_name, '/', 1) = any (
      case p_bucket
        when 'media' then array['projects', 'posts', 'certifications', 'profile', 'cv', 'models', 'experience', 'education', 'general']
        when 'private' then array['backups', 'documents', 'drafts']
        else array[]::text[]
      end
    )
    and lower(substring(p_name from '\.([A-Za-z0-9]+)$')) = any (
      case p_bucket
        when 'media' then array['png', 'jpg', 'jpeg', 'webp', 'gif', 'avif', 'pdf', 'json', 'txt', 'md', 'onnx']
        when 'private' then array['png', 'jpg', 'jpeg', 'webp', 'gif', 'avif', 'pdf', 'json', 'txt', 'md', 'onnx', 'zip']
        else array[]::text[]
      end
    );
$$;
revoke all on function private.is_allowed_object_name(text, text) from public;
grant execute on function private.is_allowed_object_name(text, text) to authenticated, service_role;

-- Admin-only management of both buckets. Public reads of the `media` bucket go
-- through the public CDN endpoint, which does not need (or use) these policies.
create policy "storage: admin reads app buckets"
  on storage.objects for select to authenticated
  using (bucket_id in ('media', 'private') and (select private.is_admin()));

create policy "storage: admin uploads to app buckets"
  on storage.objects for insert to authenticated
  with check (
    bucket_id in ('media', 'private')
    and (select private.is_admin())
    and private.is_allowed_object_name(bucket_id, name)
  );

create policy "storage: admin updates app buckets"
  on storage.objects for update to authenticated
  using (bucket_id in ('media', 'private') and (select private.is_admin()))
  with check (
    bucket_id in ('media', 'private')
    and (select private.is_admin())
    and private.is_allowed_object_name(bucket_id, name)
  );

create policy "storage: admin deletes from app buckets"
  on storage.objects for delete to authenticated
  using (bucket_id in ('media', 'private') and (select private.is_admin()));

-- -----------------------------------------------------------------------------
-- RPC: anonymous analytics. Validates and minimises input; records nothing
-- when analytics are disabled in site settings.
-- -----------------------------------------------------------------------------
create or replace function public.track_event(
  p_event text,
  p_path text,
  p_referrer_host text default null,
  p_locale text default null,
  p_device text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_enabled boolean;
  v_path text;
  v_ref text;
begin
  select s.analytics_enabled into v_enabled from public.site_settings s where s.id = 1;
  if not coalesce(v_enabled, false) then
    return;
  end if;

  if p_event is null or p_event not in ('pageview', 'cv_download', 'demo_run', 'outbound') then
    raise exception 'invalid event' using errcode = '22023';
  end if;

  -- keep only the path: drop query string / fragment, enforce leading slash
  v_path := left(regexp_replace(coalesce(p_path, '/'), '[?#].*$', ''), 300);
  if v_path !~ '^/[A-Za-z0-9/_.~%\-]*$' then
    raise exception 'invalid path' using errcode = '22023';
  end if;
  if v_path like '/admin%' then
    return; -- the dashboard is never tracked
  end if;

  v_ref := lower(left(btrim(coalesce(p_referrer_host, '')), 255));
  if v_ref !~ '^[a-z0-9.\-]+$' then
    v_ref := null;
  end if;

  insert into public.analytics_events (event, path, referrer_host, locale, device)
  values (
    p_event,
    v_path,
    v_ref,
    case when p_locale in ('en', 'ar') then p_locale end,
    case when p_device in ('mobile', 'tablet', 'desktop') then p_device end
  );
end;
$$;
revoke all on function public.track_event(text, text, text, text, text) from public;
grant execute on function public.track_event(text, text, text, text, text) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- RPC: analytics summary for the dashboard (admin only).
-- -----------------------------------------------------------------------------
create or replace function public.analytics_summary(p_days integer default 30)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_days integer := least(greatest(coalesce(p_days, 30), 1), 730);
  v_since timestamptz := date_trunc('day', now()) - make_interval(days => v_days - 1);
  v_result jsonb;
begin
  if not (select private.is_admin()) then
    raise exception 'not authorized' using errcode = '42501';
  end if;

  with ev as (
    select * from public.analytics_events where created_at >= v_since
  ),
  days as (
    select generate_series(v_since, date_trunc('day', now()), interval '1 day')::date as day
  )
  select jsonb_build_object(
    'since', v_since,
    'days', v_days,
    'total_pageviews', (select count(*) from ev where event = 'pageview'),
    'total_events', (select count(*) from ev),
    'daily', (
      select coalesce(jsonb_agg(jsonb_build_object('day', d.day, 'views', coalesce(c.n, 0)) order by d.day), '[]'::jsonb)
      from days d
      left join (
        select created_at::date as day, count(*) as n from ev where event = 'pageview' group by 1
      ) c on c.day = d.day
    ),
    'top_paths', (
      select coalesce(jsonb_agg(jsonb_build_object('path', path, 'views', n) order by n desc), '[]'::jsonb)
      from (select path, count(*) as n from ev where event = 'pageview' group by path order by n desc limit 10) x
    ),
    'top_referrers', (
      select coalesce(jsonb_agg(jsonb_build_object('host', referrer_host, 'views', n) order by n desc), '[]'::jsonb)
      from (select referrer_host, count(*) as n from ev where referrer_host is not null group by referrer_host order by n desc limit 10) x
    ),
    'devices', (
      select coalesce(jsonb_object_agg(coalesce(device, 'unknown'), n), '{}'::jsonb)
      from (select device, count(*) as n from ev where event = 'pageview' group by device) x
    ),
    'locales', (
      select coalesce(jsonb_object_agg(coalesce(locale, 'unknown'), n), '{}'::jsonb)
      from (select locale, count(*) as n from ev where event = 'pageview' group by locale) x
    ),
    'events', (
      select coalesce(jsonb_object_agg(event, n), '{}'::jsonb)
      from (select event, count(*) as n from ev group by event) x
    )
  ) into v_result;

  return v_result;
end;
$$;
revoke all on function public.analytics_summary(integer) from public;
grant execute on function public.analytics_summary(integer) to authenticated;

-- -----------------------------------------------------------------------------
-- RPC: delete analytics older than the configured retention (admin only).
-- -----------------------------------------------------------------------------
create or replace function public.purge_analytics()
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_days integer;
  v_deleted integer;
begin
  if not (select private.is_admin()) then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  select analytics_retention_days into v_days from public.site_settings where id = 1;
  delete from public.analytics_events
   where created_at < now() - make_interval(days => coalesce(v_days, 180));
  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;
revoke all on function public.purge_analytics() from public;
grant execute on function public.purge_analytics() to authenticated;

-- -----------------------------------------------------------------------------
-- RPC: persist a new display order (admin only). SECURITY INVOKER, so the
-- per-table RLS update policies apply as well.
-- -----------------------------------------------------------------------------
create or replace function public.reorder_rows(p_table text, p_ids uuid[])
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if not (select private.is_admin()) then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  if p_table is null or p_table not in (
    'projects', 'project_media', 'certifications', 'skill_categories', 'skills',
    'experiences', 'education', 'roadmap_items', 'ai_demos'
  ) then
    raise exception 'table % cannot be reordered', p_table using errcode = '22023';
  end if;
  if coalesce(cardinality(p_ids), 0) > 1000 then
    raise exception 'too many ids' using errcode = '22023';
  end if;

  execute format(
    'update public.%I as t set sort_order = x.ord::integer
       from unnest($1) with ordinality as x(id, ord)
      where t.id = x.id',
    p_table
  ) using p_ids;
end;
$$;
revoke all on function public.reorder_rows(text, uuid[]) from public;
grant execute on function public.reorder_rows(text, uuid[]) to authenticated;

-- -----------------------------------------------------------------------------
-- RPC: is the current user an administrator? (convenience for the UI)
-- -----------------------------------------------------------------------------
create or replace function public.am_i_admin()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select (select private.is_admin());
$$;
revoke all on function public.am_i_admin() from public;
grant execute on function public.am_i_admin() to authenticated;
