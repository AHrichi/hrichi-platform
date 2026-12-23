-- Movie nights: a time to pay, and the owner's ticket design (2026-12-24).
--
-- A night may give visitors who book on the website a few hours to pay (at
-- the park, or by transfer to the details the site shows). The team marks a
-- booking paid; one still unpaid when its time runs out is "expired" and
-- its chairs are on sale again. No scheduled job (free plan): the chairs
-- are given back by the next booking or printing for that night, and until
-- then the site already counts them as free. A ticket printed at the park
-- is paid when it is printed.
--
-- The ticket's design lives in the site's content document (`tickets`), so
-- it is drafted and published with the rest: nothing to add here for it.

alter table public.screening
  add column pay_within_hours integer
    check (pay_within_hours is null or pay_within_hours between 1 and 72);

alter table public.cinema_booking
  add column pay_by timestamptz,
  add column paid_at timestamptz,
  drop constraint cinema_booking_status_check,
  add constraint cinema_booking_status_check
    check (status in ('booked', 'cancelled', 'used', 'expired'));

-- The time to pay of a booking made now: the night's hours from now, never
-- after the film starts. Null when the night gives no limit.
create function private.pay_by(show public.screening)
returns timestamptz
language sql
stable
set search_path = ''
as $$
  select case when show.pay_within_hours is null then null
    else least(now() + make_interval(hours => show.pay_within_hours),
               show.starts_at) end;
$$;

-- Booked, not paid, and its time to pay is over.
create function private.lapsed(b public.cinema_booking)
returns boolean
language sql
stable
set search_path = ''
as $$
  select b.status = 'booked' and b.paid_at is null
    and b.pay_by is not null and b.pay_by <= now();
$$;

-- Gives back the chairs of a night's lapsed bookings (the trigger below
-- frees their seats). Called under the night's lock, before booking.
create function private.release_unpaid(screening uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.cinema_booking b set status = 'expired'
  where b.screening_id = release_unpaid.screening and private.lapsed(b);
$$;

-- Cancelled or expired frees the seats, and neither comes back. A ticket
-- used at the gate was paid there, if it wasn't before.
create or replace function private.free_cancelled_seats()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status in ('cancelled', 'expired')
     and old.status not in ('cancelled', 'expired') then
    delete from public.cinema_seat where booking_id = new.id;
  elsif old.status in ('cancelled', 'expired') and new.status <> old.status then
    raise exception 'A cancelled booking stays cancelled' using errcode = '23514';
  end if;
  if new.status = 'used' and new.paid_at is null then
    new.paid_at := now();
  end if;
  return new;
end;
$$;

-- People booked: cancelled, expired and lapsed bookings left out.
create or replace function private.booked_people(screening uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(b.people), 0)::integer from public.cinema_booking b
  where b.screening_id = booked_people.screening
    and b.status not in ('cancelled', 'expired') and not private.lapsed(b);
$$;

-- The seats the site shows as taken: a lapsed booking's are free.
create or replace function public.taken_seats(screening uuid)
returns text[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(t.seat order by t.seat), '{}')
  from public.cinema_seat t
  join public.screening s on s.id = t.screening_id
  join public.cinema_booking b on b.id = t.booking_id
  where t.screening_id = taken_seats.screening and s.published
    and not private.lapsed(b);
$$;

create or replace function public.book_seats(
  screening uuid,
  seats text[],
  name text,
  phone text,
  lang text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  show public.screening%rowtype;
  plan jsonb;
  zone jsonb;
  seat text;
  people integer := 0;
  total integer := 0;
  booking uuid := gen_random_uuid();
  ticket text;
begin
  -- One booking at a time per screening: capacity is counted under a lock.
  select * into show from public.screening s where s.id = screening for update;
  if not found or not private.bookable(show) then
    raise exception 'booking-closed' using errcode = 'P0001';
  end if;
  -- Bookings whose time to pay ran out give their chairs back first.
  perform private.release_unpaid(show.id);
  if seats is null or cardinality(seats) not between 1 and 8 then
    raise exception 'bad-seats' using errcode = '22023';
  end if;
  if (select count(distinct s) from unnest(seats) s) <> cardinality(seats) then
    raise exception 'bad-seats' using errcode = '22023';
  end if;
  if phone !~ '^\+[0-9]{8,15}$' or length(trim(coalesce(name, ''))) not between 1 and 80
     or lang not in ('ar', 'fr', 'en') then
    raise exception 'bad-visitor' using errcode = '22023';
  end if;
  -- A phone may hold 2 bookings per screening and 6 a day: enough for a
  -- family, not for someone emptying the venue.
  if (select count(*) from public.cinema_booking b
      where b.phone = book_seats.phone and b.screening_id = screening
        and b.status not in ('cancelled', 'expired')) >= 2
     or (select count(*) from public.cinema_booking b
         where b.phone = book_seats.phone
           and b.created_at > now() - interval '1 day') >= 6 then
    raise exception 'too-many-bookings' using errcode = 'P0001';
  end if;

  plan := private.seating_of(show);
  foreach seat in array seats loop
    zone := private.seat_zone(plan, seat);
    if zone is null then
      raise exception 'bad-seats' using errcode = '22023';
    end if;
    people := people + coalesce((zone ->> 'seatsPer')::integer, 1);
    if total is not null and jsonb_typeof(zone -> 'priceMillimes') = 'number' then
      total := total + (zone ->> 'priceMillimes')::integer;
    else
      total := null;
    end if;
  end loop;

  if private.booked_people(screening) + people > show.capacity then
    raise exception 'full' using errcode = 'P0001';
  end if;

  loop
    ticket := private.new_code();
    exit when not exists (select 1 from public.cinema_booking b where b.code = ticket);
  end loop;
  insert into public.cinema_booking
    (id, code, screening_id, seats, people, total_millimes, name, phone, lang,
     pay_by)
  values (booking, ticket, screening, seats, people, total, trim(name), phone, lang,
    private.pay_by(show));
  begin
    insert into public.cinema_seat (screening_id, seat, booking_id)
    select screening, s, booking from unnest(seats) s;
  exception when unique_violation then
    raise exception 'seat-taken' using errcode = 'P0001';
  end;
  return jsonb_build_object(
    'code', ticket, 'people', people, 'totalMillimes', total,
    'payBy', private.pay_by(show));
end;
$$;

create or replace function public.print_chair_tickets(screening uuid, seats text[])
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  show public.screening%rowtype;
  plan jsonb;
  zone jsonb;
  chair text;
  wanted text[] := '{}';
  skipped text[] := '{}';
  people integer := 0;
  price integer;
  booking uuid;
  ticket text;
  printed jsonb := '[]'::jsonb;
begin
  if not (select private.has_permission('bookings.manage')) then
    raise exception 'Not allowed to print tickets' using errcode = '42501';
  end if;
  select * into show from public.screening s
  where s.id = print_chair_tickets.screening for update;
  if not found or show.cancelled
     or show.starts_at < now() - interval '3 hours' then
    raise exception 'booking-closed' using errcode = 'P0001';
  end if;
  if seats is null or cardinality(seats) not between 1 and 300
     or (select count(distinct s) from unnest(seats) s) <> cardinality(seats) then
    raise exception 'bad-seats' using errcode = '22023';
  end if;

  perform private.release_unpaid(show.id);
  plan := private.seating_of(show);
  foreach chair in array seats loop
    zone := private.seat_zone(plan, chair);
    if zone is null then
      raise exception 'bad-seats' using errcode = '22023';
    end if;
    if exists (select 1 from public.cinema_seat t
               where t.screening_id = show.id and t.seat = chair) then
      skipped := skipped || chair;
    else
      wanted := wanted || chair;
      people := people + coalesce((zone ->> 'seatsPer')::integer, 1);
    end if;
  end loop;
  if private.booked_people(show.id) + people > show.capacity then
    raise exception 'full' using errcode = 'P0001';
  end if;

  foreach chair in array wanted loop
    zone := private.seat_zone(plan, chair);
    price := case when jsonb_typeof(zone -> 'priceMillimes') = 'number'
                  then (zone ->> 'priceMillimes')::integer end;
    booking := gen_random_uuid();
    loop
      ticket := private.new_code();
      exit when not exists (select 1 from public.cinema_booking b where b.code = ticket);
    end loop;
    insert into public.cinema_booking
      (id, code, screening_id, seats, people, total_millimes, name, phone,
       lang, source, paid_at)
    values (booking, ticket, show.id, array[chair],
      coalesce((zone ->> 'seatsPer')::integer, 1), price, 'Guichet', null,
      'fr', 'printed', now());
    insert into public.cinema_seat (screening_id, seat, booking_id)
    values (show.id, chair, booking);
    printed := printed || jsonb_build_object(
      'seat', chair, 'code', ticket, 'totalMillimes', price);
  end loop;
  return jsonb_build_object('printed', printed, 'skipped', to_jsonb(skipped));
end;
$$;

-- The ticket page: when to pay by, and whether it is paid. A lapsed
-- booking reads "expired" even before its chairs are given back.
create or replace function public.get_ticket(code text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'code', b.code,
    'screeningTitle', s.title,
    'startsAt', s.starts_at,
    'seats', to_jsonb(b.seats),
    'people', b.people,
    'totalMillimes', b.total_millimes,
    'name', b.name,
    'status', case when private.lapsed(b) then 'expired' else b.status end,
    'payBy', b.pay_by,
    'paid', b.paid_at is not null
  )
  from public.cinema_booking b
  join public.screening s on s.id = b.screening_id
  where b.code = get_ticket.code;
$$;

-- The team marks a booking paid, or takes it back. Not a cancelled or
-- expired one, nor one whose time ran out: its chairs may be sold again.
create function public.set_booking_paid(booking uuid, paid boolean)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.cinema_booking%rowtype;
begin
  if not (select private.has_permission('bookings.manage')) then
    raise exception 'Not allowed to mark payments' using errcode = '42501';
  end if;
  select * into b from public.cinema_booking x
  where x.id = set_booking_paid.booking for update;
  if not found then
    raise exception 'not-found' using errcode = 'P0002';
  end if;
  if b.status in ('cancelled', 'expired') or private.lapsed(b) then
    raise exception 'booking-expired' using errcode = 'P0001';
  end if;
  update public.cinema_booking x
  set paid_at = case when paid then coalesce(x.paid_at, now()) end
  where x.id = b.id
  returning x.paid_at into b.paid_at;
  return b.paid_at;
end;
$$;

create or replace function public.public_site()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'version', coalesce(
      (select c.version from public.site_content c where c.id = 'published'), 0),
    'content',
      (select c.body from public.site_content c where c.id = 'published'),
    'openDayTaken', coalesce(
      private.open_day_taken((private.open_day() ->> 'day')::date), 0),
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
      where x.day between (now() at time zone 'Africa/Tunis')::date
        and (now() at time zone 'Africa/Tunis')::date + 90), '[]'::jsonb),
    'prices', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id,
        'activityId', p.activity_id,
        'name', p.name,
        'amountMillimes', p.amount_millimes
      ) order by p.position)
      from public.price p where not p.retired), '[]'::jsonb),
    'screenings', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', s.id,
        'title', s.title,
        'startsAt', s.starts_at,
        'synopsis', s.synopsis,
        'posterUrl', s.poster_url,
        'trailerYoutube', s.trailer_youtube,
        'trailerVideoUrl', s.trailer_video_url,
        'seating', s.seating,
        'capacityLeft', greatest(0, s.capacity - private.booked_people(s.id)),
        'bookable', private.bookable(s),
        'payWithinHours', s.pay_within_hours
      ) order by s.starts_at)
      from public.screening s
      where s.id in (
        select x.id from public.screening x
        where x.published and not x.cancelled
          and x.starts_at > now() - interval '3 hours'
        order by x.starts_at
        limit 20
      )), '[]'::jsonb)
  );
$$;

revoke all on function private.pay_by(public.screening),
  private.lapsed(public.cinema_booking), private.release_unpaid(uuid)
  from public, anon, authenticated;
revoke all on function public.set_booking_paid(uuid, boolean) from public, anon;
grant execute on function public.set_booking_paid(uuid, boolean) to authenticated;
