-- Movie nights (feature 18): the film, when, the venue's capacity, the
-- screening licence; and the door count, in and out, as events.

insert into public.role_permission (role_id, permission) values
  ('owner', 'screenings.manage'),
  ('supervisor', 'screenings.manage');

create table public.screening (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 1 and 200),
  starts_at timestamptz not null,
  -- The venue's own limit; the app suggests none.
  capacity integer not null check (capacity between 1 and 2000),
  -- No licence, no audience: the door count refuses anyone in.
  licence_ref text check (licence_ref is null or length(trim(licence_ref)) between 1 and 120),
  licence_note text check (licence_note is null or length(licence_note) <= 500),
  cancelled boolean not null default false,
  created_at timestamptz not null default now()
);
create index screening_starts_at_idx on public.screening (starts_at);

revoke all on public.screening from anon, authenticated;
grant select, insert, update on public.screening to authenticated;
alter table public.screening enable row level security;

create policy screening_read on public.screening
  for select to authenticated using ((select private.is_active_staff()));
create policy screening_insert on public.screening
  for insert to authenticated
  with check ((select private.has_permission('screenings.manage')));
create policy screening_update on public.screening
  for update to authenticated
  using ((select private.has_permission('screenings.manage')))
  with check ((select private.has_permission('screenings.manage')));

-- In (+1) or out (-1) at the door: made on the phone with its id, sent
-- when it can be, inserted once, never edited.
create table public.door_count (
  id uuid primary key,
  screening_id uuid not null references public.screening (id),
  delta integer not null check (delta in (-1, 1)),
  at timestamptz not null,
  received_at timestamptz not null default now(),
  recorded_by uuid not null default auth.uid()
    references public.staff (user_id)
);
create index door_count_screening_idx on public.door_count (screening_id);
create index door_count_recorded_by_idx on public.door_count (recorded_by);

revoke all on public.door_count from anon, authenticated;
grant select, insert on public.door_count to authenticated;
alter table public.door_count enable row level security;

create policy door_count_read on public.door_count
  for select to authenticated using ((select private.is_active_staff()));
create policy door_count_insert on public.door_count
  for insert to authenticated
  with check (
    recorded_by = (select auth.uid())
    and (select private.has_permission('checks.record'))
  );

-- Every count goes through this, one at a time per screening (the row
-- lock), so two phones at two doors can't take it over capacity.
create function private.door_count_allowed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  show public.screening%rowtype;
  inside integer;
begin
  select * into show from public.screening
  where id = new.screening_id
  for update;
  -- A resend of a count already stored: `on conflict do nothing` keeps it
  -- once, whatever the door says now.
  if exists (select 1 from public.door_count where id = new.id) then
    return new;
  end if;
  if show.cancelled then
    raise exception 'door-closed: cancelled' using errcode = '23514';
  end if;
  if show.licence_ref is null then
    raise exception 'door-closed: no-licence' using errcode = '23514';
  end if;
  if (show.starts_at at time zone 'Africa/Tunis')::date
     <> (now() at time zone 'Africa/Tunis')::date then
    raise exception 'door-closed: not-today' using errcode = '23514';
  end if;
  select coalesce(sum(delta), 0) into inside
  from public.door_count where screening_id = new.screening_id;
  if new.delta = 1 and inside >= show.capacity then
    raise exception 'door-closed: full' using errcode = '23514';
  end if;
  if new.delta = -1 and inside <= 0 then
    raise exception 'door-closed: empty' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger door_count_allowed
  before insert on public.door_count
  for each row execute function private.door_count_allowed();
