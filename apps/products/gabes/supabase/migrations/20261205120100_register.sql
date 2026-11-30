-- The equipment register (feature 10, EN 15567-2 §4.2 c) and the
-- inspection planner (feature 11, §10). Items and plans are edited;
-- checks and inspections are events, recorded once and never edited.

insert into public.role_permission (role_id, permission) values
  ('owner', 'equipment.manage'),
  ('owner', 'inspections.manage'),
  ('supervisor', 'equipment.manage'),
  ('supervisor', 'inspections.manage');

-- ------------------------------------------------------------ gear --

create table public.equipment (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('harness', 'helmet', 'trolley',
    'lanyard', 'connector', 'rope', 'belay-device', 'bow', 'arrows', 'other')),
  -- The tag on the item, like H-07.
  label text not null unique check (length(trim(label)) between 1 and 24),
  activity_id uuid references public.activity (id),
  -- From the maker's manual; the app never suggests one.
  check_every_days integer not null check (check_every_days between 1 and 366),
  -- The last day it may be used, from the maker's lifetime.
  retire_on date,
  retired boolean not null default false,
  created_at timestamptz not null default now()
);
create index equipment_activity_idx on public.equipment (activity_id);

create table public.equipment_check (
  id uuid primary key, -- made on the phone
  equipment_id uuid not null references public.equipment (id),
  at timestamptz not null,
  passed boolean not null,
  note text check (note is null or length(note) <= 2000),
  received_at timestamptz not null default now(),
  recorded_by uuid not null default auth.uid()
    references public.staff (user_id)
);
create index equipment_check_item_at_idx on public.equipment_check (equipment_id, at);
create index equipment_check_recorded_by_idx on public.equipment_check (recorded_by);

-- ----------------------------------------------------- inspections --

create table public.inspection_plan (
  id uuid primary key default gen_random_uuid(),
  -- Null: the whole park.
  activity_id uuid references public.activity (id),
  kind text not null
    check (kind in ('routine', 'operational', 'periodic', 'arboreal', 'other')),
  title jsonb not null check (
    length(trim(title ->> 'ar')) > 0
    and length(trim(title ->> 'fr')) > 0
    and length(trim(title ->> 'en')) > 0
  ),
  -- From the standard and the inspector; the app never suggests one.
  every_days integer not null check (every_days between 1 and 1096),
  external boolean not null default true,
  blocks_opening boolean not null default true,
  created_at timestamptz not null default now()
);
create index inspection_plan_activity_idx on public.inspection_plan (activity_id);

create table public.inspection_record (
  id uuid primary key, -- made on the phone
  plan_id uuid not null references public.inspection_plan (id),
  done_on date not null,
  inspector text check (inspector is null or length(inspector) <= 120),
  passed boolean not null,
  note text check (note is null or length(note) <= 2000),
  report_ref text check (report_ref is null or length(report_ref) <= 60),
  received_at timestamptz not null default now(),
  recorded_by uuid not null default auth.uid()
    references public.staff (user_id)
);
create index inspection_record_plan_idx on public.inspection_record (plan_id, done_on);
create index inspection_record_recorded_by_idx on public.inspection_record (recorded_by);

-- ---------------------------------------------------------- grants --

revoke all on public.equipment, public.equipment_check,
  public.inspection_plan, public.inspection_record from anon, authenticated;
-- Items and plans are changed, never deleted: their history points at them.
grant select, insert, update on public.equipment, public.inspection_plan
  to authenticated;
-- Checks and inspections are append-only.
grant select, insert on public.equipment_check, public.inspection_record
  to authenticated;

alter table public.equipment enable row level security;
alter table public.equipment_check enable row level security;
alter table public.inspection_plan enable row level security;
alter table public.inspection_record enable row level security;

create policy equipment_read on public.equipment for select to authenticated
  using ((select private.is_active_staff()));
create policy equipment_insert on public.equipment for insert to authenticated
  with check ((select private.has_permission('equipment.manage')));
create policy equipment_update on public.equipment for update to authenticated
  using ((select private.has_permission('equipment.manage')))
  with check ((select private.has_permission('equipment.manage')));

create policy equipment_check_read on public.equipment_check
  for select to authenticated
  using ((select private.is_active_staff()));
-- Anyone who records checks may check gear, as themselves.
create policy equipment_check_insert on public.equipment_check
  for insert to authenticated
  with check (
    recorded_by = (select auth.uid())
    and (select private.has_permission('checks.record'))
  );

create policy inspection_plan_read on public.inspection_plan
  for select to authenticated
  using ((select private.is_active_staff()));
create policy inspection_plan_insert on public.inspection_plan
  for insert to authenticated
  with check ((select private.has_permission('inspections.manage')));
create policy inspection_plan_update on public.inspection_plan
  for update to authenticated
  using ((select private.has_permission('inspections.manage')))
  with check ((select private.has_permission('inspections.manage')));

create policy inspection_record_read on public.inspection_record
  for select to authenticated
  using ((select private.is_active_staff()));
-- As yourself, with the permission, and not dated in the future (a day of
-- slack for time zones).
create policy inspection_record_insert on public.inspection_record
  for insert to authenticated
  with check (
    recorded_by = (select auth.uid())
    and (select private.has_permission('inspections.manage'))
    and done_on <= current_date + 1
  );
