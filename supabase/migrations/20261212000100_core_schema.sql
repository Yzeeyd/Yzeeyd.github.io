-- =============================================================================
-- YAZEED AI OS — core schema
-- -----------------------------------------------------------------------------
-- Every piece of portfolio content lives here and is fetched at runtime by the
-- public site. Content is bilingual (`*_en` / `*_ar` columns) and follows a
-- draft → published → archived workflow. Security (RLS, grants) is defined in
-- the next migration; nothing in this file is exposed until then.
-- =============================================================================

-- A non-exposed schema for helper functions. It is NOT listed in the API's
-- exposed schemas, so PostgREST never serves it.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- Enumerations
-- -----------------------------------------------------------------------------
create type public.content_status as enum ('draft', 'published', 'archived');
create type public.skill_level as enum ('familiar', 'proficient', 'advanced', 'expert');
create type public.experience_kind as enum (
  'work', 'internship', 'research', 'teaching', 'volunteer', 'leadership', 'other'
);
create type public.roadmap_track as enum ('career', 'learning', 'research', 'project');
create type public.roadmap_progress as enum ('planned', 'in_progress', 'completed');
create type public.media_kind as enum ('image', 'diagram', 'document', 'video', 'link');

-- -----------------------------------------------------------------------------
-- Validation helpers (immutable so they can be used in CHECK constraints)
-- -----------------------------------------------------------------------------
create or replace function private.is_https_url(v text)
returns boolean language sql immutable set search_path = '' as $$
  select v is null or (length(v) <= 2048 and v ~* '^https://[^\s/$.?#][^\s]*$');
$$;

-- An http(s) URL **or** a same-origin absolute path such as /models/x.onnx.
-- Protocol-relative URLs (`//host`) are rejected.
create or replace function private.is_asset_url(v text)
returns boolean language sql immutable set search_path = '' as $$
  select v is null or (length(v) <= 2048 and (v ~* '^https://[^\s/$.?#][^\s]*$' or v ~ '^/[^/\s][^\s]*$'));
$$;

create or replace function private.is_storage_path(v text)
returns boolean language sql immutable set search_path = '' as $$
  select v is null or (
    length(v) between 3 and 512
    and v ~ '^[A-Za-z0-9][A-Za-z0-9/_.\-]*$'
    and position('..' in v) = 0
    and position('//' in v) = 0
  );
$$;

create or replace function private.is_slug(v text)
returns boolean language sql immutable set search_path = '' as $$
  select v ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' and length(v) between 1 and 120;
$$;

create or replace function private.valid_tags(v text[])
returns boolean language sql immutable set search_path = '' as $$
  select coalesce(cardinality(v), 0) <= 40
     and not exists (select 1 from unnest(v) t where length(t) = 0 or length(t) > 60);
$$;

-- host names such as "huggingface.co" (lower-case, no scheme, no wildcard)
create or replace function private.valid_hosts(v text[])
returns boolean language sql immutable set search_path = '' as $$
  select coalesce(cardinality(v), 0) <= 30
     and not exists (
       select 1 from unnest(v) h
       where h !~ '^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$' or length(h) > 253
     );
$$;

-- metrics: [{ "label_en": "...", "label_ar": "...", "value": "...", "note_en": "...", "note_ar": "..." }]
create or replace function private.valid_metrics(m jsonb)
returns boolean language sql immutable set search_path = '' as $$
  select jsonb_typeof(m) = 'array'
     and jsonb_array_length(m) <= 20
     and not exists (
       select 1 from jsonb_array_elements(m) e
       where jsonb_typeof(e) <> 'object'
          or coalesce(length(e ->> 'value'), 0) = 0
          or length(e::text) > 1200
     );
$$;

-- -----------------------------------------------------------------------------
-- Generic triggers
-- -----------------------------------------------------------------------------
create or replace function private.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- When a row is published for the first time, stamp published_at. Setting a
-- future published_at schedules the item: it stays hidden until that moment.
create or replace function private.stamp_published_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.status = 'published' and new.published_at is null then
    new.published_at := now();
  end if;
  return new;
end;
$$;

-- =============================================================================
-- Tables
-- =============================================================================

-- Allow-list of administrator accounts. Rows are managed only with the
-- service role / SQL editor; no API role can write here.
create table public.admin_users (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
comment on table public.admin_users is
  'Allow-list of auth users who may manage content. Managed only via SQL/service role.';

-- ---------------------------------------------------------------- profile ---
create table public.profile (
  id               smallint primary key default 1 check (id = 1),
  full_name_en     text not null default '' check (length(full_name_en) <= 120),
  full_name_ar     text not null default '' check (length(full_name_ar) <= 120),
  headline_en      text not null default '' check (length(headline_en) <= 200),
  headline_ar      text not null default '' check (length(headline_ar) <= 200),
  bio_en           text not null default '' check (length(bio_en) <= 20000),
  bio_ar           text not null default '' check (length(bio_ar) <= 20000),
  location_en      text not null default '' check (length(location_en) <= 120),
  location_ar      text not null default '' check (length(location_ar) <= 120),
  availability_en  text not null default '' check (length(availability_en) <= 300),
  availability_ar  text not null default '' check (length(availability_ar) <= 300),
  open_to_work     boolean not null default false,
  public_email     text check (public_email is null or (length(public_email) <= 254 and public_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$')),
  avatar_path      text check (private.is_storage_path(avatar_path)),
  cv_path_en       text check (private.is_storage_path(cv_path_en)),
  cv_path_ar       text check (private.is_storage_path(cv_path_ar)),
  github_url       text check (private.is_https_url(github_url)),
  linkedin_url     text check (private.is_https_url(linkedin_url)),
  website_url      text check (private.is_https_url(website_url)),
  kaggle_url       text check (private.is_https_url(kaggle_url)),
  huggingface_url  text check (private.is_https_url(huggingface_url)),
  scholar_url      text check (private.is_https_url(scholar_url)),
  updated_at       timestamptz not null default now()
);
comment on table public.profile is 'Singleton (id = 1): professional identity, contact links and CV files.';

-- ----------------------------------------------------------- site settings ---
create table public.site_settings (
  id                        smallint primary key default 1 check (id = 1),
  site_name_en              text not null default 'YAZEED AI OS' check (length(site_name_en) between 1 and 80),
  site_name_ar              text not null default 'نظام يزيد للذكاء الاصطناعي' check (length(site_name_ar) <= 80),
  tagline_en                text not null default '' check (length(tagline_en) <= 200),
  tagline_ar                text not null default '' check (length(tagline_ar) <= 200),
  seo_description_en        text not null default '' check (length(seo_description_en) <= 300),
  seo_description_ar        text not null default '' check (length(seo_description_ar) <= 300),
  recruiter_note_en         text not null default '' check (length(recruiter_note_en) <= 2000),
  recruiter_note_ar         text not null default '' check (length(recruiter_note_ar) <= 2000),
  default_locale            text not null default 'en' check (default_locale in ('en', 'ar')),
  boot_sequence_enabled     boolean not null default true,
  analytics_enabled         boolean not null default true,
  analytics_retention_days  integer not null default 180 check (analytics_retention_days between 7 and 730),
  embed_allowed_hosts       text[] not null default array['huggingface.co', 'hf.space']::text[]
    check (private.valid_hosts(embed_allowed_hosts)),
  updated_at                timestamptz not null default now()
);
comment on table public.site_settings is 'Singleton (id = 1): branding, SEO, analytics and embed policy.';

-- --------------------------------------------------------------- projects ---
create table public.projects (
  id                       uuid primary key default gen_random_uuid(),
  slug                     text not null unique check (private.is_slug(slug)),
  status                   public.content_status not null default 'draft',
  featured                 boolean not null default false,
  sort_order               integer not null default 0,
  title_en                 text not null default '' check (length(title_en) <= 160),
  title_ar                 text not null default '' check (length(title_ar) <= 160),
  summary_en               text not null default '' check (length(summary_en) <= 500),
  summary_ar               text not null default '' check (length(summary_ar) <= 500),
  description_en           text not null default '' check (length(description_en) <= 100000),
  description_ar           text not null default '' check (length(description_ar) <= 100000),
  architecture_en          text not null default '' check (length(architecture_en) <= 50000),
  architecture_ar          text not null default '' check (length(architecture_ar) <= 50000),
  results_en               text not null default '' check (length(results_en) <= 50000),
  results_ar               text not null default '' check (length(results_ar) <= 50000),
  role_en                  text not null default '' check (length(role_en) <= 160),
  role_ar                  text not null default '' check (length(role_ar) <= 160),
  category                 text not null default '' check (length(category) <= 60),
  technologies             text[] not null default '{}' check (private.valid_tags(technologies)),
  tags                     text[] not null default '{}' check (private.valid_tags(tags)),
  github_url               text check (private.is_https_url(github_url)),
  demo_url                 text check (private.is_https_url(demo_url)),
  cover_image_path         text check (private.is_storage_path(cover_image_path)),
  cover_alt_en             text not null default '' check (length(cover_alt_en) <= 300),
  cover_alt_ar             text not null default '' check (length(cover_alt_ar) <= 300),
  architecture_image_path  text check (private.is_storage_path(architecture_image_path)),
  metrics                  jsonb not null default '[]'::jsonb check (private.valid_metrics(metrics)),
  started_on               date,
  completed_on             date,
  published_at             timestamptz,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now(),
  constraint projects_has_title check (length(title_en) > 0 or length(title_ar) > 0),
  constraint projects_dates check (completed_on is null or started_on is null or completed_on >= started_on)
);
comment on column public.projects.metrics is
  'Owner-entered results. Array of {label_en,label_ar,value,note_en,note_ar}. Never auto-generated.';

create table public.project_media (
  id            uuid primary key default gen_random_uuid(),
  project_id    uuid not null references public.projects (id) on delete cascade,
  kind          public.media_kind not null default 'image',
  storage_path  text check (private.is_storage_path(storage_path)),
  external_url  text check (private.is_https_url(external_url)),
  title_en      text not null default '' check (length(title_en) <= 200),
  title_ar      text not null default '' check (length(title_ar) <= 200),
  alt_en        text not null default '' check (length(alt_en) <= 300),
  alt_ar        text not null default '' check (length(alt_ar) <= 300),
  mime_type     text check (mime_type is null or length(mime_type) <= 100),
  size_bytes    bigint check (size_bytes is null or size_bytes >= 0),
  sort_order    integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint project_media_has_target check (storage_path is not null or external_url is not null)
);
create index project_media_project_idx on public.project_media (project_id, sort_order);

-- --------------------------------------------------------- certifications ---
create table public.certifications (
  id                uuid primary key default gen_random_uuid(),
  status            public.content_status not null default 'draft',
  featured          boolean not null default false,
  sort_order        integer not null default 0,
  name_en           text not null default '' check (length(name_en) <= 200),
  name_ar           text not null default '' check (length(name_ar) <= 200),
  issuer_en         text not null default '' check (length(issuer_en) <= 160),
  issuer_ar         text not null default '' check (length(issuer_ar) <= 160),
  description_en    text not null default '' check (length(description_en) <= 4000),
  description_ar    text not null default '' check (length(description_ar) <= 4000),
  issued_on         date,
  expires_on        date,
  credential_id     text check (credential_id is null or length(credential_id) <= 160),
  verification_url  text check (private.is_https_url(verification_url)),
  image_path        text check (private.is_storage_path(image_path)),
  skills            text[] not null default '{}' check (private.valid_tags(skills)),
  published_at      timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint certifications_has_name check (length(name_en) > 0 or length(name_ar) > 0),
  constraint certifications_dates check (expires_on is null or issued_on is null or expires_on >= issued_on)
);

-- ------------------------------------------------------------------ skills ---
create table public.skill_categories (
  id            uuid primary key default gen_random_uuid(),
  status        public.content_status not null default 'draft',
  sort_order    integer not null default 0,
  name_en       text not null default '' check (length(name_en) <= 100),
  name_ar       text not null default '' check (length(name_ar) <= 100),
  published_at  timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint skill_categories_has_name check (length(name_en) > 0 or length(name_ar) > 0)
);

create table public.skills (
  id              uuid primary key default gen_random_uuid(),
  category_id     uuid references public.skill_categories (id) on delete set null,
  status          public.content_status not null default 'draft',
  featured        boolean not null default false,
  sort_order      integer not null default 0,
  name_en         text not null default '' check (length(name_en) <= 100),
  name_ar         text not null default '' check (length(name_ar) <= 100),
  description_en  text not null default '' check (length(description_en) <= 500),
  description_ar  text not null default '' check (length(description_ar) <= 500),
  level           public.skill_level,
  published_at    timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint skills_has_name check (length(name_en) > 0 or length(name_ar) > 0)
);
create index skills_category_idx on public.skills (category_id, sort_order);

-- ------------------------------------------------------------- experience ---
create table public.experiences (
  id               uuid primary key default gen_random_uuid(),
  status           public.content_status not null default 'draft',
  featured         boolean not null default false,
  sort_order       integer not null default 0,
  kind             public.experience_kind not null default 'work',
  organization_en  text not null default '' check (length(organization_en) <= 160),
  organization_ar  text not null default '' check (length(organization_ar) <= 160),
  role_en          text not null default '' check (length(role_en) <= 160),
  role_ar          text not null default '' check (length(role_ar) <= 160),
  location_en      text not null default '' check (length(location_en) <= 120),
  location_ar      text not null default '' check (length(location_ar) <= 120),
  description_en   text not null default '' check (length(description_en) <= 20000),
  description_ar   text not null default '' check (length(description_ar) <= 20000),
  technologies     text[] not null default '{}' check (private.valid_tags(technologies)),
  started_on       date,
  ended_on         date,
  url              text check (private.is_https_url(url)),
  logo_path        text check (private.is_storage_path(logo_path)),
  published_at     timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint experiences_has_role check (length(role_en) > 0 or length(role_ar) > 0),
  constraint experiences_dates check (ended_on is null or started_on is null or ended_on >= started_on)
);

-- -------------------------------------------------------------- education ---
create table public.education (
  id               uuid primary key default gen_random_uuid(),
  status           public.content_status not null default 'draft',
  sort_order       integer not null default 0,
  institution_en   text not null default '' check (length(institution_en) <= 200),
  institution_ar   text not null default '' check (length(institution_ar) <= 200),
  degree_en        text not null default '' check (length(degree_en) <= 200),
  degree_ar        text not null default '' check (length(degree_ar) <= 200),
  field_en         text not null default '' check (length(field_en) <= 200),
  field_ar         text not null default '' check (length(field_ar) <= 200),
  description_en   text not null default '' check (length(description_en) <= 10000),
  description_ar   text not null default '' check (length(description_ar) <= 10000),
  grade            text check (grade is null or length(grade) <= 60),
  started_on       date,
  ended_on         date,
  is_expected      boolean not null default false,
  url              text check (private.is_https_url(url)),
  logo_path        text check (private.is_storage_path(logo_path)),
  published_at     timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint education_has_institution check (length(institution_en) > 0 or length(institution_ar) > 0),
  constraint education_dates check (ended_on is null or started_on is null or ended_on >= started_on)
);
comment on column public.education.is_expected is 'True when ended_on is an expected (future) graduation date.';

-- ---------------------------------------------------------------- roadmap ---
create table public.roadmap_items (
  id              uuid primary key default gen_random_uuid(),
  status          public.content_status not null default 'draft',
  sort_order      integer not null default 0,
  track           public.roadmap_track not null default 'learning',
  progress        public.roadmap_progress not null default 'planned',
  title_en        text not null default '' check (length(title_en) <= 200),
  title_ar        text not null default '' check (length(title_ar) <= 200),
  description_en  text not null default '' check (length(description_en) <= 4000),
  description_ar  text not null default '' check (length(description_ar) <= 4000),
  target_date     date,
  completed_on    date,
  link_url        text check (private.is_https_url(link_url)),
  published_at    timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint roadmap_items_has_title check (length(title_en) > 0 or length(title_ar) > 0)
);

-- ------------------------------------------------------------------ posts ---
create table public.posts (
  id                uuid primary key default gen_random_uuid(),
  slug              text not null unique check (private.is_slug(slug)),
  status            public.content_status not null default 'draft',
  featured          boolean not null default false,
  title_en          text not null default '' check (length(title_en) <= 200),
  title_ar          text not null default '' check (length(title_ar) <= 200),
  excerpt_en        text not null default '' check (length(excerpt_en) <= 600),
  excerpt_ar        text not null default '' check (length(excerpt_ar) <= 600),
  body_en           text not null default '' check (length(body_en) <= 200000),
  body_ar           text not null default '' check (length(body_ar) <= 200000),
  cover_image_path  text check (private.is_storage_path(cover_image_path)),
  cover_alt_en      text not null default '' check (length(cover_alt_en) <= 300),
  cover_alt_ar      text not null default '' check (length(cover_alt_ar) <= 300),
  tags              text[] not null default '{}' check (private.valid_tags(tags)),
  reading_minutes   integer not null default 1 check (reading_minutes between 1 and 600),
  published_at      timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint posts_has_title check (length(title_en) > 0 or length(title_ar) > 0)
);
create index posts_published_idx on public.posts (status, published_at desc);

create or replace function private.compute_reading_minutes()
returns trigger language plpgsql set search_path = '' as $$
declare
  words integer;
begin
  words := greatest(
    coalesce(array_length(regexp_split_to_array(nullif(btrim(new.body_en), ''), '\s+'), 1), 0),
    coalesce(array_length(regexp_split_to_array(nullif(btrim(new.body_ar), ''), '\s+'), 1), 0)
  );
  new.reading_minutes := least(600, greatest(1, ceil(words / 200.0)::integer));
  return new;
end;
$$;

-- --------------------------------------------------------------- AI demos ---
-- `runner` names a front-end module (see src/features/ai/registry.ts). It is
-- free text so new runners can ship without a migration; unknown runners are
-- rendered as "unsupported" by the client.
create table public.ai_demos (
  id              uuid primary key default gen_random_uuid(),
  slug            text not null unique check (private.is_slug(slug)),
  status          public.content_status not null default 'draft',
  featured        boolean not null default false,
  sort_order      integer not null default 0,
  runner          text not null check (runner ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' and length(runner) <= 40),
  title_en        text not null default '' check (length(title_en) <= 160),
  title_ar        text not null default '' check (length(title_ar) <= 160),
  description_en  text not null default '' check (length(description_en) <= 1500),
  description_ar  text not null default '' check (length(description_ar) <= 1500),
  model_card_en   text not null default '' check (length(model_card_en) <= 30000),
  model_card_ar   text not null default '' check (length(model_card_ar) <= 30000),
  model_url       text check (private.is_asset_url(model_url)),
  model_path      text check (private.is_storage_path(model_path)),
  labels          text[] not null default '{}' check (cardinality(labels) <= 2000),
  config          jsonb not null default '{}'::jsonb check (jsonb_typeof(config) = 'object' and length(config::text) <= 10000),
  external_url    text check (private.is_https_url(external_url)),
  embed_url       text check (private.is_https_url(embed_url)),
  project_id      uuid references public.projects (id) on delete set null,
  published_at    timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint ai_demos_has_title check (length(title_en) > 0 or length(title_ar) > 0)
);

-- ---------------------------------------------------------- media library ---
create table public.media_assets (
  id          uuid primary key default gen_random_uuid(),
  bucket      text not null check (bucket in ('media', 'private')),
  path        text not null check (private.is_storage_path(path)),
  file_name   text not null check (length(file_name) between 1 and 255),
  mime_type   text not null check (length(mime_type) <= 100),
  size_bytes  bigint not null check (size_bytes >= 0),
  width       integer check (width is null or width > 0),
  height      integer check (height is null or height > 0),
  alt_en      text not null default '' check (length(alt_en) <= 300),
  alt_ar      text not null default '' check (length(alt_ar) <= 300),
  created_by  uuid default auth.uid() references auth.users (id) on delete set null,
  created_at  timestamptz not null default now(),
  unique (bucket, path)
);

-- -------------------------------------------------------------- analytics ---
-- Privacy-conscious: no IP addresses, user agents, cookies or identifiers.
create table public.analytics_events (
  id             bigint generated always as identity primary key,
  event          text not null check (event in ('pageview', 'cv_download', 'demo_run', 'outbound')),
  path           text not null check (length(path) between 1 and 300),
  referrer_host  text check (referrer_host is null or length(referrer_host) <= 255),
  locale         text check (locale is null or locale in ('en', 'ar')),
  device         text check (device is null or device in ('mobile', 'tablet', 'desktop')),
  created_at     timestamptz not null default now()
);
create index analytics_events_created_idx on public.analytics_events (created_at desc);
comment on table public.analytics_events is
  'Anonymous, cookie-less events. Insert only through public.track_event().';

-- =============================================================================
-- Triggers
-- =============================================================================
do $$
declare
  t text;
begin
  foreach t in array array[
    'profile', 'site_settings', 'projects', 'project_media', 'certifications',
    'skill_categories', 'skills', 'experiences', 'education', 'roadmap_items',
    'posts', 'ai_demos'
  ] loop
    execute format(
      'create trigger %I before update on public.%I for each row execute function private.touch_updated_at()',
      t || '_touch_updated_at', t
    );
  end loop;

  foreach t in array array[
    'projects', 'certifications', 'skill_categories', 'skills', 'experiences',
    'education', 'roadmap_items', 'posts', 'ai_demos'
  ] loop
    execute format(
      'create trigger %I before insert or update of status, published_at on public.%I for each row execute function private.stamp_published_at()',
      t || '_stamp_published_at', t
    );
  end loop;

  -- posts are ordered by published_at (index created above), everything else by sort_order.
  foreach t in array array[
    'projects', 'certifications', 'skill_categories', 'skills', 'experiences',
    'education', 'roadmap_items', 'ai_demos'
  ] loop
    execute format('create index %I on public.%I (status, sort_order)', t || '_status_idx', t);
  end loop;
end;
$$;

create trigger posts_reading_minutes
  before insert or update of body_en, body_ar on public.posts
  for each row execute function private.compute_reading_minutes();

-- =============================================================================
-- Singleton rows
-- =============================================================================
insert into public.site_settings (id) values (1) on conflict (id) do nothing;
insert into public.profile (id, full_name_en, full_name_ar, headline_en, headline_ar, location_en, location_ar)
values (
  1,
  'Yazeed Alanazi', 'يزيد العنزي',
  'Final-year Computer Science student specializing in Artificial Intelligence',
  'طالب علوم حاسب في السنة الأخيرة متخصص في الذكاء الاصطناعي',
  'Saudi Arabia', 'المملكة العربية السعودية'
)
on conflict (id) do nothing;
