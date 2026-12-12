-- Structural security checks: RLS everywhere, no anonymous write grants,
-- hardened functions and buckets.
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

select is(
  (select count(*)::int from pg_tables where schemaname = 'public' and not rowsecurity),
  0,
  'every table in the public schema has Row Level Security enabled'
);

select is(
  (select count(*)::int from pg_tables t
    where t.schemaname = 'public'
      and not exists (select 1 from pg_policies p where p.schemaname = 'public' and p.tablename = t.tablename)),
  0,
  'every public table has at least one explicit policy'
);

select is(
  (select count(*)::int from information_schema.role_table_grants
    where table_schema = 'public' and grantee = 'anon'
      and privilege_type in ('INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER')),
  0,
  'the anon role has no write privileges on any public table'
);

select is(
  (select count(*)::int from information_schema.role_table_grants
    where table_schema = 'public' and grantee = 'anon'
      and table_name in ('admin_users', 'analytics_events', 'media_assets')),
  0,
  'the anon role cannot read admin_users, analytics_events or media_assets'
);

select is(
  (select count(*)::int from information_schema.role_table_grants
    where table_schema = 'public' and grantee = 'authenticated'
      and table_name = 'admin_users' and privilege_type <> 'SELECT'),
  0,
  'no API role can write to admin_users'
);

select is(
  (select count(*)::int
     from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private')
      and p.prosecdef
      and not exists (select 1 from unnest(coalesce(p.proconfig, '{}'::text[])) c where c like 'search_path=%')),
  0,
  'every SECURITY DEFINER function pins its search_path'
);

select ok(has_function_privilege('anon', 'public.track_event(text,text,text,text,text)', 'execute'),
  'anon may record anonymous analytics events');
select ok(not has_function_privilege('anon', 'public.analytics_summary(integer)', 'execute'),
  'anon may not read analytics');
select ok(not has_function_privilege('anon', 'public.reorder_rows(text,uuid[])', 'execute'),
  'anon may not reorder content');

select ok((select public from storage.buckets where id = 'media'), 'media bucket is public-read');
select ok(not (select public from storage.buckets where id = 'private'), 'private bucket is not public');
select is(
  (select count(*)::int from storage.buckets
    where id in ('media', 'private')
      and (file_size_limit is null or allowed_mime_types is null or 'image/svg+xml' = any (allowed_mime_types))),
  0,
  'app buckets enforce a size limit and a MIME allow-list that excludes SVG'
);

select * from finish();
rollback;
