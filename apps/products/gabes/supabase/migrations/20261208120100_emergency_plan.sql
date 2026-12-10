-- The safety and emergency plan and the rescue drill log (feature 14,
-- EN 15567-2 §11). The owner writes the plan (activities.manage, the admin
-- panel's permission); supervisors and the owner log drills.

insert into public.role_permission (role_id, permission) values
  ('owner', 'drills.record'),
  ('supervisor', 'drills.record');

-- A text in all three languages, each filled and at most `max` long.
create function private.is_localized(text_value jsonb, max integer)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select jsonb_typeof(text_value) = 'object'
    and coalesce(length(trim(text_value ->> 'ar')) between 1 and max, false)
    and coalesce(length(trim(text_value ->> 'fr')) between 1 and max, false)
    and coalesce(length(trim(text_value ->> 'en')) between 1 and max, false)
$$;

-- ------------------------------------------------------------ plan --

create table public.emergency_section (
  position integer primary key check (position between 0 and 29),
  title jsonb not null check (private.is_localized(title, 120)),
  body jsonb not null check (private.is_localized(body, 4000)),
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid() references public.staff (user_id)
);

create table public.emergency_contact (
  position integer primary key check (position between 0 and 19),
  name jsonb not null check (private.is_localized(name, 120)),
  phone text not null check (phone ~ '^\+?[0-9][0-9 ]{1,22}[0-9]$'),
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid() references public.staff (user_id)
);

revoke all on public.emergency_section, public.emergency_contact
  from anon, authenticated;
grant select, insert, delete on public.emergency_section, public.emergency_contact
  to authenticated;
alter table public.emergency_section enable row level security;
alter table public.emergency_contact enable row level security;

create policy emergency_section_read on public.emergency_section
  for select to authenticated using ((select private.is_active_staff()));
create policy emergency_section_write on public.emergency_section
  for all to authenticated
  using ((select private.has_permission('activities.manage')))
  with check ((select private.has_permission('activities.manage')));
create policy emergency_contact_read on public.emergency_contact
  for select to authenticated using ((select private.is_active_staff()));
create policy emergency_contact_write on public.emergency_contact
  for all to authenticated
  using ((select private.has_permission('activities.manage')))
  with check ((select private.has_permission('activities.manage')));

-- Replaces the whole plan in one transaction, so nobody reads half of it.
-- Runs as the caller: RLS decides who may.
create function public.save_emergency_plan(sections jsonb, contacts jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if jsonb_typeof(sections) <> 'array' or jsonb_typeof(contacts) <> 'array' then
    raise exception 'sections and contacts must be arrays';
  end if;
  if not (select private.has_permission('activities.manage')) then
    raise exception 'Not allowed to change the emergency plan'
      using errcode = '42501';
  end if;
  delete from public.emergency_section where true;
  delete from public.emergency_contact where true;
  insert into public.emergency_section (position, title, body)
  select (s.ordinality - 1)::integer, s.value -> 'title', s.value -> 'body'
  from jsonb_array_elements(sections) with ordinality as s;
  insert into public.emergency_contact (position, name, phone)
  select (c.ordinality - 1)::integer, c.value -> 'name', c.value ->> 'phone'
  from jsonb_array_elements(contacts) with ordinality as c;
end;
$$;

revoke all on function public.save_emergency_plan(jsonb, jsonb) from public, anon;
grant execute on function public.save_emergency_plan(jsonb, jsonb) to authenticated;

-- ---------------------------------------------------------- drills --

-- A drill is an event: made in the app with its id, inserted once, never
-- edited.
create table public.drill (
  id uuid primary key,
  done_on date not null,
  activity_id uuid references public.activity (id),
  scenario text not null check (length(trim(scenario)) between 1 and 500),
  participants uuid[] not null check (cardinality(participants) between 1 and 50),
  minutes integer check (minutes between 1 and 600),
  notes text check (notes is null or length(notes) <= 2000),
  received_at timestamptz not null default now(),
  recorded_by uuid not null default auth.uid()
    references public.staff (user_id)
);
create index drill_done_on_idx on public.drill (done_on);
create index drill_activity_idx on public.drill (activity_id);
create index drill_recorded_by_idx on public.drill (recorded_by);

revoke all on public.drill from anon, authenticated;
grant select, insert on public.drill to authenticated;
alter table public.drill enable row level security;

create policy drill_read on public.drill
  for select to authenticated using ((select private.is_active_staff()));
create policy drill_insert on public.drill
  for insert to authenticated
  with check (
    recorded_by = (select auth.uid())
    and (select private.has_permission('drills.record'))
    and done_on <= (now() at time zone 'Africa/Tunis')::date
  );

-- Everyone who took part is someone on the team (an array can't have a
-- foreign key).
create function private.drill_participants_are_staff()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from unnest(new.participants) as p
    where not exists (select 1 from public.staff s where s.user_id = p)
  ) then
    raise exception 'unknown-participant' using errcode = '23503';
  end if;
  return new;
end;
$$;

create trigger drill_participants_are_staff
  before insert on public.drill
  for each row execute function private.drill_participants_are_staff();
