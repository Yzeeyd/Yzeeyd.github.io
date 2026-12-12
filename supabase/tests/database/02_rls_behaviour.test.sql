-- Behavioural RLS tests: what anonymous visitors, signed-in non-admins and the
-- administrator can actually do.
begin;
create extension if not exists pgtap with schema extensions;
select plan(52);

-- ---------------------------------------------------------------- fixtures --
insert into auth.users (id, email, aud, role)
values
  ('00000000-0000-4000-8000-00000000a001', 'admin@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-4000-8000-00000000b001', 'mallory@test.local', 'authenticated', 'authenticated');
insert into public.admin_users (user_id) values ('00000000-0000-4000-8000-00000000a001');

insert into public.projects (id, slug, title_en, status, published_at, sort_order) values
  ('00000000-0000-4000-8000-0000000000c1', 'rls-pub', 'Published', 'published', now() - interval '1 day', 1),
  ('00000000-0000-4000-8000-0000000000c2', 'rls-draft', 'Draft', 'draft', null, 2),
  ('00000000-0000-4000-8000-0000000000c3', 'rls-scheduled', 'Scheduled', 'published', now() + interval '7 days', 3),
  ('00000000-0000-4000-8000-0000000000c4', 'rls-archived', 'Archived', 'archived', now() - interval '9 days', 4);
insert into public.project_media (project_id, storage_path) values
  ('00000000-0000-4000-8000-0000000000c1', 'projects/pub.png'),
  ('00000000-0000-4000-8000-0000000000c2', 'projects/draft.png');
insert into public.posts (slug, title_en, status, body_en) values
  ('rls-post-pub', 'Hello', 'published', 'one two three'),
  ('rls-post-draft', 'Secret', 'draft', 'unpublished thoughts');

-- ===================================================================== anon --
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);

select results_eq(
  $$select slug from public.projects where slug like 'rls-%' order by slug$$,
  array['rls-pub'],
  'anon sees only published, already-live projects (no drafts, scheduled or archived)'
);
select is(
  (select count(*)::int from public.project_media where storage_path like 'projects/%'),
  1,
  'anon sees media rows only for published projects'
);
select results_eq(
  $$select slug from public.posts where slug like 'rls-%'$$,
  array['rls-post-pub'],
  'anon cannot read draft posts'
);
select throws_ok($$insert into public.projects (slug, title_en) values ('anon-x', 'x')$$, '42501', null,
  'anon cannot insert projects');
select throws_ok($$update public.projects set title_en = 'pwned'$$, '42501', null,
  'anon cannot update projects');
select throws_ok($$delete from public.projects$$, '42501', null,
  'anon cannot delete projects');
select throws_ok($$update public.profile set full_name_en = 'pwned'$$, '42501', null,
  'anon cannot update the profile');
select throws_ok($$update public.site_settings set analytics_enabled = false$$, '42501', null,
  'anon cannot change site settings');
select throws_ok($$select * from public.admin_users$$, '42501', null,
  'anon cannot read the admin allow-list');
select throws_ok($$select * from public.analytics_events$$, '42501', null,
  'anon cannot read analytics');
select throws_ok($$select * from public.media_assets$$, '42501', null,
  'anon cannot read the media library index');
select throws_ok($$insert into public.admin_users (user_id) values ('00000000-0000-4000-8000-00000000b001')$$, '42501', null,
  'anon cannot add administrators');
select lives_ok($$select public.track_event('pageview', '/projects?utm=x#top', 'www.google.com', 'en', 'desktop')$$,
  'anon can record an anonymous page view');
select lives_ok($$select public.track_event('pageview', '/admin/projects', null, 'en', 'desktop')$$,
  'tracking an admin path is silently ignored');
select throws_ok($$select public.track_event('drop table', '/', null, null, null)$$, '22023', null,
  'track_event rejects unknown event names');
select throws_ok($$select public.track_event('pageview', 'javascript:alert(1)', null, null, null)$$, '22023', null,
  'track_event rejects malformed paths');
select throws_ok($$select public.analytics_summary(30)$$, '42501', null,
  'anon cannot call analytics_summary');
select throws_ok($$insert into storage.objects (bucket_id, name) values ('media', 'projects/anon.png')$$, '42501', null,
  'anon cannot upload to the media bucket');

reset role;

select is(
  (select count(*)::int from public.analytics_events where path = '/projects'),
  1,
  'tracked path is stored without its query string or fragment'
);
select is(
  (select count(*)::int from public.analytics_events where path like '/admin%'),
  0,
  'admin paths are never stored'
);

-- ============================================== authenticated non-admin ----
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-00000000b001","role":"authenticated"}', true);

select results_eq(
  $$select slug from public.projects where slug like 'rls-%' order by slug$$,
  array['rls-pub'],
  'a signed-in non-admin sees only published projects'
);
select throws_ok($$insert into public.projects (slug, title_en) values ('mallory-x', 'x')$$, '42501', null,
  'a non-admin cannot insert projects');
select is_empty($$update public.projects set title_en = 'pwned' where slug = 'rls-pub' returning id$$,
  'a non-admin cannot update published projects');
select is_empty($$update public.projects set title_en = 'pwned' where slug = 'rls-draft' returning id$$,
  'a non-admin cannot update draft projects');
select is_empty($$delete from public.projects where slug like 'rls-%' returning id$$,
  'a non-admin cannot delete projects');
select is_empty($$update public.profile set full_name_en = 'pwned' returning id$$,
  'a non-admin cannot update the profile');
select is_empty($$update public.site_settings set analytics_enabled = false returning id$$,
  'a non-admin cannot change site settings');
select is_empty($$select * from public.admin_users$$,
  'a non-admin has no admin_users row');
select throws_ok($$insert into public.admin_users (user_id) values ('00000000-0000-4000-8000-00000000b001')$$, '42501', null,
  'a non-admin cannot promote themself');
select is_empty($$select * from public.analytics_events$$,
  'a non-admin cannot read analytics');
select is(public.am_i_admin(), false, 'am_i_admin() is false for a non-admin');
select throws_ok($$select public.reorder_rows('projects', array['00000000-0000-4000-8000-0000000000c1'::uuid])$$, '42501', null,
  'a non-admin cannot reorder');
select throws_ok($$select public.analytics_summary(30)$$, '42501', null,
  'a non-admin cannot read the analytics summary');
select throws_ok($$insert into storage.objects (bucket_id, name) values ('media', 'projects/mallory.png')$$, '42501', null,
  'a non-admin cannot upload to the media bucket');
select throws_ok($$insert into storage.objects (bucket_id, name) values ('private', 'backups/mallory.json')$$, '42501', null,
  'a non-admin cannot upload to the private bucket');

reset role;

-- ==================================================================== admin --
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-00000000a001","role":"authenticated"}', true);

select is(public.am_i_admin(), true, 'am_i_admin() is true for the administrator');
select results_eq(
  $$select slug from public.projects where slug like 'rls-%' order by slug$$,
  array['rls-archived', 'rls-draft', 'rls-pub', 'rls-scheduled'],
  'the admin sees every project, including drafts'
);
select is(
  (select count(*)::int from public.project_media where storage_path like 'projects/%'),
  2,
  'the admin sees media of draft projects'
);
select lives_ok($$insert into public.projects (slug, title_en) values ('rls-new', 'New')$$,
  'the admin can create projects');
select isnt_empty($$update public.projects set status = 'published' where slug = 'rls-draft' returning id$$,
  'the admin can publish a draft');
select isnt(
  (select published_at from public.projects where slug = 'rls-draft'),
  null,
  'publishing stamps published_at automatically'
);
select isnt_empty($$delete from public.projects where slug = 'rls-new' returning id$$,
  'the admin can delete projects');
select lives_ok(
  $$select public.reorder_rows('projects', array[
      '00000000-0000-4000-8000-0000000000c3',
      '00000000-0000-4000-8000-0000000000c1']::uuid[])$$,
  'the admin can reorder projects'
);
select results_eq(
  $$select slug from public.projects where slug in ('rls-pub', 'rls-scheduled') order by sort_order$$,
  array['rls-scheduled', 'rls-pub'],
  'reorder_rows persists the new order'
);
select throws_ok($$select public.reorder_rows('admin_users', array[]::uuid[])$$, '22023', null,
  'reorder_rows refuses tables outside its allow-list');
select isnt_empty($$update public.profile set headline_en = headline_en returning id$$,
  'the admin can update the profile');
select throws_ok($$insert into public.admin_users (user_id) values ('00000000-0000-4000-8000-00000000b001')$$, '42501', null,
  'even the admin cannot add administrators through the API');
select is(
  (public.analytics_summary(30) ->> 'total_pageviews')::int,
  1,
  'the admin can read the analytics summary'
);
select lives_ok($$insert into storage.objects (bucket_id, name) values ('media', 'projects/admin-upload.png')$$,
  'the admin can upload an allowed file type to an allowed folder');
select throws_ok($$insert into storage.objects (bucket_id, name) values ('media', 'projects/evil.svg')$$, '42501', null,
  'storage policy rejects disallowed extensions such as .svg');
select throws_ok($$insert into storage.objects (bucket_id, name) values ('media', 'random/file.png')$$, '42501', null,
  'storage policy rejects unknown top-level folders');

reset role;

-- ====================================================== analytics toggle ---
update public.site_settings set analytics_enabled = false where id = 1;
set local role anon;
select public.track_event('pageview', '/after-disable', null, null, null);
reset role;
select is(
  (select count(*)::int from public.analytics_events where path = '/after-disable'),
  0,
  'no events are recorded while analytics are disabled'
);

select * from finish();
rollback;
