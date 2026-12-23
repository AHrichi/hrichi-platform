-- The parts of a Supabase database the migrations rely on, for the PGlite
-- tests only (never applied to a real project): the API roles, auth.users,
-- auth.sessions and auth.uid(), and the storage tables with RLS switched on.
--
-- auth.uid() reads the JWT claims the way Supabase's does: PostgREST sets
-- `request.jwt.claims` for each request, the tests set it with set_config.

create role anon nologin noinherit;
create role authenticated nologin noinherit;
create role service_role nologin noinherit bypassrls;

grant usage on schema public to anon, authenticated, service_role;

create schema auth;
grant usage on schema auth to anon, authenticated, service_role;

create table auth.users (
  id uuid primary key,
  email text unique,
  last_sign_in_at timestamptz,
  raw_user_meta_data jsonb
);

-- One row per signed-in device, as GoTrue keeps them; refreshed_at has no
-- time zone there (UTC). Deleting a session ends its refresh tokens.
create table auth.sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  refreshed_at timestamp,
  not_after timestamptz,
  user_agent text,
  ip inet
);
create table auth.refresh_tokens (
  id bigint generated always as identity primary key,
  token text,
  session_id uuid references auth.sessions (id) on delete cascade,
  revoked boolean default false
);

create function auth.uid() returns uuid
language sql
stable
as $$
  select nullif(
    coalesce(
      nullif(current_setting('request.jwt.claim.sub', true), ''),
      nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub'
    ),
    ''
  )::uuid;
$$;
grant execute on function auth.uid() to anon, authenticated, service_role;

create schema storage;
grant usage on schema storage to anon, authenticated, service_role;

create table storage.buckets (
  id text primary key,
  name text not null,
  public boolean default false,
  file_size_limit bigint,
  allowed_mime_types text[]
);

create table storage.objects (
  id uuid primary key default gen_random_uuid(),
  bucket_id text references storage.buckets (id),
  name text not null,
  owner uuid default auth.uid(),
  created_at timestamptz default now(),
  -- Supabase keeps the file's size here, as {"size": …}.
  metadata jsonb
);

grant select, insert, update, delete on storage.objects to authenticated;
grant select on storage.buckets to authenticated;
alter table storage.objects enable row level security;

-- pg_net: Supabase sends these after commit; here they are only written
-- down, so a test can read what would have been sent.
create schema net;
create table net.sent (
  id bigint generated always as identity primary key,
  url text not null,
  headers jsonb,
  body jsonb
);
create function net.http_post(
  url text,
  body jsonb default '{}'::jsonb,
  params jsonb default '{}'::jsonb,
  headers jsonb default '{"Content-Type": "application/json"}'::jsonb,
  timeout_milliseconds integer default 5000
)
returns bigint
language sql
as $$
  insert into net.sent (url, headers, body)
  values (http_post.url, http_post.headers, http_post.body)
  returning id;
$$;
