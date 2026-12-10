-- Ride counts (feature 16): trolleys, brakes and ropes wear with use, and
-- the counts show which activities earn their place. Staff tap +1 per
-- ride (−1 to undo a mistake); gear can be due for a check after a number
-- of rides, from the maker's manual, as well as after a number of days.

-- A tap is an event: made on the phone with its id, stored once, never
-- edited, like a check.
create table public.ride (
  id uuid primary key,
  activity_id uuid not null references public.activity (id),
  delta smallint not null check (delta in (1, -1)),
  at timestamptz not null,
  received_at timestamptz not null default now(),
  recorded_by uuid not null default auth.uid()
    references public.staff (user_id)
);
create index ride_activity_at_idx on public.ride (activity_id, at);
create index ride_recorded_by_idx on public.ride (recorded_by);

revoke all on public.ride from anon, authenticated;
grant select, insert on public.ride to authenticated;
alter table public.ride enable row level security;

create policy ride_read on public.ride
  for select to authenticated using ((select private.is_active_staff()));
create policy ride_insert on public.ride
  for insert to authenticated
  with check (
    recorded_by = (select auth.uid())
    and (select private.has_permission('checks.record'))
    and at <= now() + interval '1 hour'
  );

-- A day's count never goes below zero: an undo needs a ride to undo. Two
-- phones at one activity take turns (a lock per activity). A resend of a
-- tap already stored passes, so `on conflict do nothing` keeps it once.
create function private.ride_allowed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  day date := (new.at at time zone 'Africa/Tunis')::date;
  total integer;
begin
  if exists (select 1 from public.ride r where r.id = new.id) then
    return new;
  end if;
  perform pg_advisory_xact_lock(hashtext('ride:' || new.activity_id::text));
  if new.delta < 0 then
    select coalesce(sum(r.delta), 0) into total
    from public.ride r
    where r.activity_id = new.activity_id
      and (r.at at time zone 'Africa/Tunis')::date = day;
    if total + new.delta < 0 then
      raise exception 'no-ride-to-undo' using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;

create trigger ride_allowed
  before insert on public.ride
  for each row execute function private.ride_allowed();

-- Rides per activity and park day, for the counts screen.
create function public.ride_totals(from_day date, to_day date)
returns table (day date, activity_id uuid, rides bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select (r.at at time zone 'Africa/Tunis')::date, r.activity_id, sum(r.delta)
  from public.ride r
  where (r.at at time zone 'Africa/Tunis')::date between from_day and to_day
  group by 1, 2
  order by 1, 2;
$$;

revoke all on function public.ride_totals(date, date) from public, anon;
grant execute on function public.ride_totals(date, date) to authenticated;

-- ------------------------------------------------------------- wear --

-- From the maker's manual, like the days: the app never suggests one.
alter table public.equipment
  add column check_every_rides integer
    check (check_every_rides is null
      or check_every_rides between 1 and 1000000);

-- For each item with a ride limit and one activity: the rides there since
-- its last passed check (all of them if it never passed one).
create function public.equipment_wear()
returns table (equipment_id uuid, rides_since_check bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select e.id, coalesce((
    select sum(r.delta) from public.ride r
    where r.activity_id = e.activity_id
      and r.at > coalesce((
        select max(c.at) from public.equipment_check c
        where c.equipment_id = e.id and c.passed
      ), '-infinity')
  ), 0)
  from public.equipment e
  where e.check_every_rides is not null and e.activity_id is not null;
$$;

revoke all on function public.equipment_wear() from public, anon;
grant execute on function public.equipment_wear() to authenticated;
