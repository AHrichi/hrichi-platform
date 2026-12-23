-- The calendar (ADR-0051): everything planned, in one call, for what the
-- caller may see; the team's own events; bookings written down by the team
-- with an agreed hour; and moving something to another day.
--
-- Films, camps and bookings stay where they are. The calendar only reads
-- them together and moves them, by the same rights as their own pages.

-- ------------------------------------------------------ the team's own --

create table public.park_event (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 1 and 120),
  kind text not null
    check (kind in ('public', 'private', 'works', 'team', 'other')),
  starts_on date not null,
  -- The last day, itself included.
  ends_on date not null,
  -- Null: all day.
  starts_at time,
  ends_at time,
  place text not null default '' check (length(place) <= 120),
  note text not null default '' check (length(note) <= 1000),
  created_by uuid default auth.uid() references public.staff (user_id),
  created_at timestamptz not null default now(),
  check (ends_on >= starts_on and ends_on - starts_on < 60),
  check (ends_at is null or starts_at is not null),
  check (ends_at is null or ends_on > starts_on or ends_at > starts_at)
);
create index park_event_days_idx on public.park_event (starts_on, ends_on);
create index park_event_created_by_idx on public.park_event (created_by);

-- The whole team sees them; whoever answers bookings plans them. A wrong
-- one is deleted (the audit log keeps it), unlike what visitors booked.
revoke all on public.park_event from anon, authenticated;
grant select, delete on public.park_event to authenticated;
grant insert (title, kind, starts_on, ends_on, starts_at, ends_at, place, note),
  update (title, kind, starts_on, ends_on, starts_at, ends_at, place, note)
  on public.park_event to authenticated;
alter table public.park_event enable row level security;
create policy park_event_read on public.park_event
  for select to authenticated
  using ((select private.is_active_staff()));
create policy park_event_insert on public.park_event
  for insert to authenticated
  with check ((select private.has_permission('bookings.manage')));
create policy park_event_update on public.park_event
  for update to authenticated
  using ((select private.has_permission('bookings.manage')))
  with check ((select private.has_permission('bookings.manage')));
create policy park_event_delete on public.park_event
  for delete to authenticated
  using ((select private.has_permission('bookings.manage')));
create trigger audit after insert or update or delete on public.park_event
  for each row execute function private.audit();

-- ------------------------------------------ bookings the team writes --

-- An agreed hour, and who wrote it down. Someone who calls may not leave a
-- number; on the website one is still asked for.
alter table public.reservation_request
  add column agreed_time time,
  add column source text not null default 'online'
    check (source in ('online', 'team')),
  alter column phone drop not null,
  add constraint reservation_request_phone_online
    check (source = 'team' or phone is not null);
grant update (day, slot, agreed_time, people)
  on public.reservation_request to authenticated;

-- The team knows what it wrote itself: only the website's are news.
drop trigger tell_team on public.reservation_request;
create trigger tell_team after insert on public.reservation_request
  for each row when (new.source = 'online')
  execute function private.tell_new_request();

create function public.add_team_booking(booking jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  made uuid;
begin
  if not (select private.has_permission('bookings.manage')) then
    raise exception 'not-allowed' using errcode = '42501';
  end if;
  if (booking ->> 'day')::date
     < (now() at time zone 'Africa/Tunis')::date then
    raise exception 'past-day' using errcode = '22023';
  end if;
  if exists (
    select 1 from jsonb_array_elements_text(
      coalesce(booking -> 'activities', '[]')) a
    where a !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(a) > 60
  ) then
    raise exception 'bad-activities' using errcode = '22023';
  end if;
  insert into public.reservation_request
    (ref, kind, activities, day, slot, agreed_time, people, name, phone, note,
     lang, source, status, handled_by, handled_at)
  values (
    private.new_reference(),
    booking ->> 'kind',
    array(select jsonb_array_elements_text(
      coalesce(booking -> 'activities', '[]'))),
    (booking ->> 'day')::date,
    coalesce(booking ->> 'slot', 'any'),
    (booking ->> 'at')::time,
    (booking ->> 'people')::integer,
    trim(booking ->> 'name'),
    nullif(booking ->> 'phone', ''),
    trim(coalesce(booking ->> 'note', '')),
    booking ->> 'lang',
    'team', 'confirmed', auth.uid(), now()
  )
  returning id into made;
  return made;
end;
$$;
revoke all on function public.add_team_booking(jsonb) from public, anon;
grant execute on function public.add_team_booking(jsonb) to authenticated;

-- ----------------------------------------------------------- one call --

-- Everything from one day to another, one shape for all: what it is, its
-- first and last day, its hours, how many people. A person gets only the
-- kinds their role opens. At most five months at a time.
create function public.park_calendar(from_day date, to_day date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  bookings boolean := (select private.has_permission('bookings.manage'));
  films boolean := bookings
    or (select private.has_permission('screenings.manage'));
  camps boolean := (select private.has_permission('camps.manage'));
  od jsonb;
  items jsonb := '[]'::jsonb;
begin
  if not (select private.is_active_staff()) then
    raise exception 'not-allowed' using errcode = '42501';
  end if;
  if from_day is null or to_day is null or to_day < from_day
     or to_day - from_day > 155 then
    raise exception 'bad-range' using errcode = '22023';
  end if;

  if films then
    items := items || coalesce((
      select jsonb_agg(jsonb_build_object(
        'type', 'film',
        'id', s.id,
        'title', s.title,
        'from', s.local::date,
        'to', s.local::date,
        'at', to_char(s.local, 'HH24:MI'),
        'until', null,
        'people', private.booked_people(s.id),
        'cancelled', s.cancelled,
        'capacity', s.capacity,
        'licensed', s.licence_ref is not null,
        'published', s.published))
      from (
        select x.*, x.starts_at at time zone 'Africa/Tunis' as local
        from public.screening x
      ) s
      where s.local::date between from_day and to_day), '[]'::jsonb);
  end if;

  if camps then
    items := items || coalesce((
      select jsonb_agg(jsonb_build_object(
        'type', 'camp',
        'id', c.id,
        'title', c.title,
        'from', c.starts_on,
        'to', c.starts_on + c.nights,
        'at', to_char(c.arrive, 'HH24:MI'),
        'until', to_char(c.leave, 'HH24:MI'),
        'people', private.camp_people(c.id),
        'cancelled', c.cancelled,
        'capacity', c.capacity,
        'nights', c.nights,
        'group', c.kind = 'group',
        'published', c.published,
        'toAnswer', (
          select count(*) from public.camp_booking b
          where b.camp_id = c.id and b.status = 'new')))
      from public.camp c
      where c.starts_on <= to_day and c.starts_on + c.nights >= from_day),
      '[]'::jsonb);
  end if;

  if bookings then
    items := items || coalesce((
      select jsonb_agg(jsonb_build_object(
        'type', 'visit',
        'id', r.id,
        'title', r.name,
        'from', r.day,
        'to', r.day,
        'at', to_char(r.agreed_time, 'HH24:MI'),
        'until', null,
        'people', r.people,
        'cancelled', r.status = 'declined',
        'ref', r.ref,
        'kind', r.kind,
        'status', r.status,
        'slot', r.slot,
        'activities', to_jsonb(r.activities),
        'phone', r.phone,
        'note', r.note,
        'staffNote', r.staff_note,
        'lang', r.lang,
        'source', r.source,
        'nights', r.nights,
        'campId', r.camp_id))
      from public.reservation_request r
      -- One that became a camp is on the calendar as that camp.
      where r.day between from_day and to_day and r.camp_id is null),
      '[]'::jsonb);
    od := private.open_day();
    if od is not null
       and (od ->> 'day')::date between from_day and to_day then
      items := items || jsonb_build_array(jsonb_build_object(
        'type', 'openday',
        'id', od ->> 'day',
        'title', coalesce(
          nullif(trim(od #>> '{title,fr}'), ''),
          nullif(trim(od #>> '{title,ar}'), ''),
          nullif(trim(od #>> '{title,en}'), ''), ''),
        'from', od ->> 'day',
        'to', od ->> 'day',
        'at', left(od ->> 'from', 5),
        'until', left(od ->> 'to', 5),
        'people', private.open_day_taken((od ->> 'day')::date),
        'cancelled', false,
        'capacity', (od ->> 'limit')::integer));
    end if;
  end if;

  items := items || coalesce((
    select jsonb_agg(jsonb_build_object(
      'type', 'event',
      'id', e.id,
      'title', e.title,
      'from', e.starts_on,
      'to', e.ends_on,
      'at', to_char(e.starts_at, 'HH24:MI'),
      'until', to_char(e.ends_at, 'HH24:MI'),
      'people', 0,
      'cancelled', false,
      'kind', e.kind,
      'place', e.place,
      'note', e.note))
    from public.park_event e
    where e.starts_on <= to_day and e.ends_on >= from_day), '[]'::jsonb);

  return jsonb_build_object(
    'from', from_day,
    'to', to_day,
    'items', items,
    'week', coalesce((
      select jsonb_agg(jsonb_build_object(
        'weekday', p.weekday,
        'opens', to_char(p.opens, 'HH24:MI'),
        'closes', case when p.closes = '24:00'::time then '24:00'
                       else to_char(p.closes, 'HH24:MI') end
      ) order by p.weekday, p.position)
      from public.opening_period p), '[]'::jsonb),
    'exceptions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'day', x.day,
        'closed', x.closed,
        'opens', to_char(x.opens, 'HH24:MI'),
        'closes', to_char(x.closes, 'HH24:MI'),
        'note', x.note
      ) order by x.day)
      from public.opening_exception x
      where x.day between from_day and to_day), '[]'::jsonb));
end;
$$;
revoke all on function public.park_calendar(date, date) from public, anon;
grant execute on function public.park_calendar(date, date) to authenticated;

-- ------------------------------------------------------------- moving --

-- A film, a camp or an event to another day, and another hour if one is
-- given; its length stays. Not into the past, and not once it has begun:
-- people are already there. A visit is moved by its own columns.
create function public.move_planned(
  item_type text,
  item uuid,
  to_day date,
  to_time time default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  today date := (now() at time zone 'Africa/Tunis')::date;
  film public.screening%rowtype;
  camp public.camp%rowtype;
  event public.park_event%rowtype;
  starts timestamptz;
  length interval;
begin
  if not (select private.has_permission(case item_type
      when 'film' then 'screenings.manage'
      when 'camp' then 'camps.manage'
      else 'bookings.manage' end::public.app_permission)) then
    raise exception 'not-allowed' using errcode = '42501';
  end if;
  if to_day is null or to_day < today then
    raise exception 'past-day' using errcode = '22023';
  end if;

  if item_type = 'film' then
    select * into film from public.screening s where s.id = item for update;
    if not found or film.cancelled then
      raise exception 'not-there' using errcode = 'P0001';
    end if;
    if film.starts_at <= now() then
      raise exception 'has-begun' using errcode = 'P0001';
    end if;
    starts := (to_day + coalesce(to_time,
      (film.starts_at at time zone 'Africa/Tunis')::time))
      at time zone 'Africa/Tunis';
    if starts <= now() then
      raise exception 'past-day' using errcode = '22023';
    end if;
    update public.screening s set starts_at = starts where s.id = item;
    -- Nobody may still be paying once the film has started.
    update public.cinema_booking b set pay_by = starts
    where b.screening_id = item and b.status = 'booked'
      and b.paid_at is null and b.pay_by > starts;
  elsif item_type = 'camp' then
    select * into camp from public.camp c where c.id = item for update;
    if not found or camp.cancelled then
      raise exception 'not-there' using errcode = 'P0001';
    end if;
    if camp.starts_on < today then
      raise exception 'has-begun' using errcode = 'P0001';
    end if;
    update public.camp c set
      starts_on = to_day, arrive = coalesce(to_time, c.arrive)
    where c.id = item;
  elsif item_type = 'event' then
    select * into event from public.park_event e where e.id = item for update;
    if not found then
      raise exception 'not-there' using errcode = 'P0001';
    end if;
    if event.starts_on < today then
      raise exception 'has-begun' using errcode = 'P0001';
    end if;
    -- A later hour takes the end with it, within the day; at the day's
    -- last minute there is no end left to have.
    length := event.ends_at - event.starts_at;
    update public.park_event e set
      starts_on = to_day,
      ends_on = to_day + (event.ends_on - event.starts_on),
      starts_at = case when event.starts_at is null then null
        else coalesce(to_time, event.starts_at) end,
      ends_at = case
        when event.starts_at is null or event.ends_at is null
          or to_time is null then event.ends_at
        when event.ends_on > event.starts_on then event.ends_at
        when (to_time - '00:00'::time) + length < interval '24 hours'
          then to_time + length
        when to_time < '23:59'::time then '23:59'::time end
    where e.id = item;
  else
    raise exception 'bad-type' using errcode = '22023';
  end if;
end;
$$;
revoke all on function public.move_planned(text, uuid, date, time)
  from public, anon;
grant execute on function public.move_planned(text, uuid, date, time)
  to authenticated;

-- -------------------------------------------------------- the visitor --

-- The check page says the hour the team agreed on, once there is one.
create or replace function public.request_status(ref text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select jsonb_build_object(
       'ref', r.ref,
       'kind', r.kind,
       'day', r.day,
       'slot', r.slot,
       'time', to_char(r.agreed_time, 'HH24:MI'),
       'people', r.people,
       'status', r.status)
     from public.reservation_request r
     where r.ref = request_status.ref),
    (select jsonb_build_object(
       'ref', s.ref,
       'kind', 'open-day',
       'day', s.day,
       'slot', 'any',
       'people', s.people,
       'status', case s.status
                   when 'signed' then 'confirmed'
                   when 'came' then 'done'
                   else 'declined' end)
     from public.open_day_signup s
     where s.ref = request_status.ref),
    (select jsonb_build_object(
       'ref', b.ref,
       'kind', 'camp',
       'day', c.starts_on,
       'slot', 'any',
       'people', b.adults + b.children,
       'status', case
                   when b.status = 'cancelled' or c.cancelled then 'declined'
                   when b.status = 'new' then 'new'
                   when c.starts_on + c.nights
                     < (now() at time zone 'Africa/Tunis')::date then 'done'
                   else 'confirmed' end)
     from public.camp_booking b
     join public.camp c on c.id = b.camp_id
     where b.ref = request_status.ref)
  );
$$;
