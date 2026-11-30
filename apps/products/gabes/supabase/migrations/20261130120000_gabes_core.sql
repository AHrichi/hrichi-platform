-- Gabes Adventure: roles, staff, activities and the check log (ADR-0034).
--
-- Security lives in the database (review §3.1):
--   * private.has_permission() reads the caller's CURRENT role and active
--     flag from public.staff, never from the JWT, so a demoted or dismissed
--     person loses their rights at their next request, not at token refresh;
--   * it is security definer with an empty search_path, in a schema the API
--     doesn't expose, so policies on the tables it reads can't recurse;
--   * policies call it as (select …), so it runs once per statement.
-- Checks are events: inserted once (the id is made on the phone), never
-- updated or deleted (review §3.2).

-- ----------------------------------------------------------------- types --

create type public.app_permission as enum (
  'checks.record',     -- opening, during-day and closing checks, faults
  'checks.clear',      -- a clearance after a failed check
  'wind.record',       -- gust readings at the tower
  'activities.manage', -- activities, crews and wind limits
  'staff.manage'       -- staff accounts, roles and permissions
);

-- ---------------------------------------------------------------- tables --

create table public.role (
  id text primary key check (id ~ '^[a-z][a-z0-9-]{1,30}$'),
  name jsonb not null check (name ? 'ar' and name ? 'fr' and name ? 'en'),
  -- A locked role can't be deleted or lose a permission, and always keeps
  -- one active member: nobody can lock everyone out (review §3.1).
  locked boolean not null default false
);

create table public.role_permission (
  role_id text not null references public.role (id) on delete cascade,
  permission public.app_permission not null,
  primary key (role_id, permission)
);

create table public.staff (
  user_id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null check (length(trim(full_name)) between 1 and 120),
  role_id text not null references public.role (id),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index staff_role_idx on public.staff (role_id);

create table public.activity (
  id uuid primary key default gen_random_uuid(),
  kind text not null
    check (kind in ('zipline', 'climbing', 'archery', 'mini-golf', 'cinema')),
  name jsonb not null check (name ? 'ar' and name ? 'fr' and name ? 'en'),
  required_crew text[] not null default '{}'
    check (required_crew <@ array['tower-operator', 'landing-operator',
      'rescuer', 'first-aider', 'instructor', 'host']),
  wind_sensitive boolean not null default false,
  -- Set by the venue with its inspector; null keeps a wind-sensitive
  -- activity closed (fail-safe).
  wind_limit_kmh numeric check (wind_limit_kmh is null or wind_limit_kmh > 0),
  created_at timestamptz not null default now()
);

create table public.check_event (
  id uuid primary key, -- made on the phone: a resend is a no-op
  activity_id uuid not null references public.activity (id),
  kind text not null
    check (kind in ('opening', 'during-day', 'clearance', 'closing')),
  passed boolean not null,
  check (kind <> 'clearance' or passed),
  note text check (note is null or length(note) <= 2000),
  at timestamptz not null,                    -- the phone's clock
  received_at timestamptz not null default now(), -- the server's clock
  recorded_by uuid not null default auth.uid()
    references public.staff (user_id)
);
create index check_event_activity_at_idx on public.check_event (activity_id, at);
create index check_event_recorded_by_idx on public.check_event (recorded_by);

-- ------------------------------------------------------------- functions --

create schema if not exists private;
grant usage on schema private to authenticated;

create function private.has_permission(wanted public.app_permission)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.staff s
    join public.role_permission rp on rp.role_id = s.role_id
    where s.user_id = (select auth.uid())
      and s.active
      and rp.permission = wanted
  );
$$;

create function private.is_active_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.staff s
    where s.user_id = (select auth.uid()) and s.active
  );
$$;

revoke all on function private.has_permission(public.app_permission) from public;
revoke all on function private.is_active_staff() from public;
grant execute on function private.has_permission(public.app_permission) to authenticated;
grant execute on function private.is_active_staff() to authenticated;

-- ---------------------------------------------------------------- guards --

-- A locked role keeps its id, its lock and every permission.
create function private.guard_locked_role()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_table_name = 'role' then
    if tg_op = 'DELETE' and old.locked then
      raise exception 'The role % is locked and can''t be deleted', old.id;
    end if;
    if tg_op = 'UPDATE' and old.locked
       and (new.id <> old.id or not new.locked) then
      raise exception 'The role % is locked', old.id;
    end if;
    return coalesce(new, old);
  end if;
  -- role_permission
  if exists (select 1 from public.role r where r.id = old.role_id and r.locked) then
    raise exception 'The role % is locked: its permissions can''t change', old.role_id;
  end if;
  return coalesce(new, old);
end;
$$;

create trigger role_locked before update or delete on public.role
  for each row execute function private.guard_locked_role();
create trigger role_permission_locked before update or delete on public.role_permission
  for each row execute function private.guard_locked_role();

-- A locked role always keeps at least one active member.
create function private.guard_last_locked_member()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.role r where r.id = old.role_id and r.locked) then
    return coalesce(new, old);
  end if;
  if tg_op = 'UPDATE' and new.active and new.role_id = old.role_id then
    return new;
  end if;
  if not exists (
    select 1 from public.staff s
    where s.role_id = old.role_id and s.active and s.user_id <> old.user_id
  ) then
    raise exception 'The last active member of % can''t be removed', old.role_id;
  end if;
  return coalesce(new, old);
end;
$$;

create trigger staff_last_locked_member before update or delete on public.staff
  for each row when (old.active)
  execute function private.guard_last_locked_member();

-- --------------------------------------------------------------- grants --

revoke all on public.role, public.role_permission, public.staff,
  public.activity, public.check_event from anon, authenticated;
grant select, insert, update, delete
  on public.role, public.role_permission, public.staff, public.activity
  to authenticated;
-- The check log is append-only for everyone the API serves.
grant select, insert on public.check_event to authenticated;

-- ------------------------------------------------------------- policies --

alter table public.role enable row level security;
alter table public.role_permission enable row level security;
alter table public.staff enable row level security;
alter table public.activity enable row level security;
alter table public.check_event enable row level security;

create policy role_read on public.role for select to authenticated
  using ((select private.is_active_staff()));
create policy role_write on public.role for all to authenticated
  using ((select private.has_permission('staff.manage')))
  with check ((select private.has_permission('staff.manage')));

create policy role_permission_read on public.role_permission for select to authenticated
  using ((select private.is_active_staff()));
create policy role_permission_write on public.role_permission for all to authenticated
  using ((select private.has_permission('staff.manage')))
  with check ((select private.has_permission('staff.manage')));

-- Everyone on the team sees who is who: the board shows the crew.
create policy staff_read on public.staff for select to authenticated
  using ((select private.is_active_staff()));
create policy staff_write on public.staff for all to authenticated
  using ((select private.has_permission('staff.manage')))
  with check ((select private.has_permission('staff.manage')));

create policy activity_read on public.activity for select to authenticated
  using ((select private.is_active_staff()));
create policy activity_write on public.activity for all to authenticated
  using ((select private.has_permission('activities.manage')))
  with check ((select private.has_permission('activities.manage')));

create policy check_event_read on public.check_event for select to authenticated
  using ((select private.is_active_staff()));
-- Only as yourself, only with the right permission; a clearance needs its own.
create policy check_event_insert on public.check_event for insert to authenticated
  with check (
    recorded_by = (select auth.uid())
    and (select private.has_permission('checks.record'))
    and (kind <> 'clearance' or (select private.has_permission('checks.clear')))
  );

-- ------------------------------------------------------- built-in roles --

insert into public.role (id, name, locked) values
  ('owner', '{"ar": "المالك", "fr": "Propriétaire", "en": "Owner"}', true),
  ('supervisor', '{"ar": "المشرف", "fr": "Superviseur", "en": "Supervisor"}', false),
  ('operator', '{"ar": "المشغّل", "fr": "Opérateur", "en": "Operator"}', false);

insert into public.role_permission (role_id, permission)
select 'owner', p from unnest(enum_range(null::public.app_permission)) as p;

insert into public.role_permission (role_id, permission) values
  ('supervisor', 'checks.record'),
  ('supervisor', 'checks.clear'),
  ('supervisor', 'wind.record'),
  ('operator', 'checks.record'),
  ('operator', 'wind.record');
