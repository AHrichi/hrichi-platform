-- The public website (ADR-0041, features 25, 26, 27, 33): what it shows,
-- the photos it shows, movie seats booked online and visitors' requests.
--
-- The anonymous key still reaches no table. Visitors go through four
-- functions only, each checking what it is given:
--   public_site()                 the published content, hours, prices and
--                                 coming movie nights; no personal data
--   taken_seats(screening)        which seats are gone, nothing about who
--   book_seats(...)               seats, one row per seat so two people
--                                 can never get the same one
--   request_reservation(payload)  a request the team answers
--   get_ticket(code)              one booking, for whoever has its code

insert into public.role_permission (role_id, permission) values
  ('owner', 'site.manage'),
  ('owner', 'bookings.manage'),
  ('supervisor', 'bookings.manage');

-- --------------------------------------------------------- content --

-- One document, edited as a draft and published whole. `version` goes up
-- at each publish: the site compares it with the one it was built with.
create table public.site_content (
  id text primary key check (id in ('draft', 'published')),
  body jsonb not null check (
    jsonb_typeof(body) = 'object' and pg_column_size(body) <= 262144
  ),
  version integer not null default 0 check (version >= 0),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.staff (user_id)
);

revoke all on public.site_content from anon, authenticated;
grant select on public.site_content to authenticated;
alter table public.site_content enable row level security;
create policy site_content_read on public.site_content
  for select to authenticated
  using ((select private.has_permission('site.manage')));

-- Who published what, when: the documents are too big for the audit log.
create table public.site_publish_log (
  version integer primary key,
  published_at timestamptz not null default now(),
  published_by uuid references public.staff (user_id)
);
create index site_publish_log_by_idx on public.site_publish_log (published_by);
revoke all on public.site_publish_log from anon, authenticated;
grant select on public.site_publish_log to authenticated;
alter table public.site_publish_log enable row level security;
create policy site_publish_log_read on public.site_publish_log
  for select to authenticated
  using ((select private.has_permission('site.manage')));

create function public.save_site_draft(body jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select private.has_permission('site.manage')) then
    raise exception 'Not allowed to change the website' using errcode = '42501';
  end if;
  insert into public.site_content as c (id, body, updated_at, updated_by)
  values ('draft', body, now(), auth.uid())
  on conflict (id) do update set
    body = excluded.body,
    updated_at = excluded.updated_at,
    updated_by = excluded.updated_by;
end;
$$;

-- Saves the draft and makes it what visitors see. Returns the new version.
create function public.publish_site(body jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  next_version integer;
begin
  if not (select private.has_permission('site.manage')) then
    raise exception 'Not allowed to publish the website' using errcode = '42501';
  end if;
  perform public.save_site_draft(body);
  select coalesce(max(version), 0) + 1 into next_version
  from public.site_publish_log;
  insert into public.site_content as c (id, body, version, updated_at, updated_by)
  values ('published', body, next_version, now(), auth.uid())
  on conflict (id) do update set
    body = excluded.body,
    version = excluded.version,
    updated_at = excluded.updated_at,
    updated_by = excluded.updated_by;
  insert into public.site_publish_log (version, published_by)
  values (next_version, auth.uid());
  return next_version;
end;
$$;

revoke all on function public.save_site_draft(jsonb), public.publish_site(jsonb)
  from public, anon;
grant execute on function public.save_site_draft(jsonb), public.publish_site(jsonb)
  to authenticated;

-- ---------------------------------------------------------- photos --

-- Public: anyone may see what the site shows. No SVG: a file opened on
-- its own could run a script from the storage's address.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'site-media', 'site-media', true, 5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
on conflict (id) do nothing;

create policy site_media_upload on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'site-media'
    and (select private.has_permission('site.manage'))
  );
create policy site_media_read on storage.objects
  for select to authenticated
  using (
    bucket_id = 'site-media'
    and (select private.has_permission('site.manage'))
  );
create policy site_media_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'site-media'
    and (select private.has_permission('site.manage'))
  );

-- ------------------------------------------------ movie nights, public --

-- What the public sees of a screening. Unpublished ones stay the team's.
alter table public.screening
  add column published boolean not null default false,
  add column poster_url text check (
    poster_url is null
    or (poster_url ~ '^https://' and length(poster_url) <= 500)
  ),
  add column synopsis jsonb check (
    synopsis is null
    or (jsonb_typeof(synopsis) = 'object' and pg_column_size(synopsis) <= 6000)
  ),
  -- Its own seating plan; null: the site's default (content.cinema).
  add column seating jsonb check (
    seating is null
    or (jsonb_typeof(seating) = 'object' and pg_column_size(seating) <= 16000)
  );

-- A booking: seats for one screening, under a name and a phone number.
-- The code is the ticket: read out at the gate or shown as a QR code.
create table public.cinema_booking (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-HJKMNP-Z2-9]{8}$'),
  screening_id uuid not null references public.screening (id),
  seats text[] not null check (cardinality(seats) between 1 and 8),
  people integer not null check (people between 1 and 32),
  -- Null when a zone has no price yet: paid at the gate.
  total_millimes integer check (
    total_millimes is null or total_millimes between 0 and 10000000
  ),
  name text not null check (length(trim(name)) between 1 and 80),
  phone text not null check (phone ~ '^\+[0-9]{8,15}$'),
  lang text not null check (lang in ('ar', 'fr', 'en')),
  status text not null default 'booked'
    check (status in ('booked', 'cancelled', 'used')),
  staff_note text check (staff_note is null or length(staff_note) <= 500),
  created_at timestamptz not null default now()
);
create index cinema_booking_screening_idx on public.cinema_booking (screening_id);
create index cinema_booking_phone_idx on public.cinema_booking (phone);

-- One row per seat taken: the primary key is what stops a seat being sold
-- twice, whatever two phones do at the same moment.
create table public.cinema_seat (
  screening_id uuid not null references public.screening (id),
  seat text not null,
  booking_id uuid not null references public.cinema_booking (id)
    on delete cascade,
  primary key (screening_id, seat)
);
create index cinema_seat_booking_idx on public.cinema_seat (booking_id);

revoke all on public.cinema_booking, public.cinema_seat from anon, authenticated;
grant select on public.cinema_booking, public.cinema_seat to authenticated;
grant update (status, staff_note) on public.cinema_booking to authenticated;
alter table public.cinema_booking enable row level security;
alter table public.cinema_seat enable row level security;
create policy cinema_booking_read on public.cinema_booking
  for select to authenticated
  using ((select private.has_permission('bookings.manage')));
create policy cinema_booking_update on public.cinema_booking
  for update to authenticated
  using ((select private.has_permission('bookings.manage')))
  with check ((select private.has_permission('bookings.manage')));
create policy cinema_seat_read on public.cinema_seat
  for select to authenticated
  using ((select private.has_permission('bookings.manage')));

-- A cancelled booking frees its seats.
create function private.free_cancelled_seats()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'cancelled' and old.status <> 'cancelled' then
    delete from public.cinema_seat where booking_id = new.id;
  elsif old.status = 'cancelled' and new.status <> 'cancelled' then
    raise exception 'A cancelled booking stays cancelled' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger free_cancelled_seats
  before update of status on public.cinema_booking
  for each row execute function private.free_cancelled_seats();

create trigger audit after update on public.cinema_booking
  for each row execute function private.audit();

-- ------------------------------------------------------------ helpers --

-- 8 characters from the ticket alphabet (no 0/O, 1/I/L), from the random
-- bytes of a v4 uuid.
create function private.new_code()
returns text
language sql
volatile
set search_path = ''
as $$
  select string_agg(
    substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789',
      get_byte(b, i) % 31 + 1, 1), '' order by i)
  from (select uuid_send(gen_random_uuid()) as b) r,
       generate_series(0, 7) as i;
$$;

-- The plan a screening is booked on: its own, or the published site's.
create function private.seating_of(show public.screening)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    show.seating,
    (select c.body -> 'cinema' from public.site_content c where c.id = 'published'),
    '{"zones": []}'::jsonb
  );
$$;

-- The zone a seat is in, or null if the plan has no such seat. One
-- spelling only ("deck:A1", never "deck:A01"), as the site writes them.
-- Seats are numbered across the whole row, all blocks together: a zone
-- with `blocks` [5, 5] has seats 1 to 10 in each row (`perRow` is the
-- plan before blocks).
create function private.seat_zone(plan jsonb, seat text)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
declare
  m text[];
  zone jsonb;
  row_index integer;
  n integer;
  per_row integer;
begin
  m := regexp_match(seat, '^([a-z][a-z0-9-]{0,15}):([A-HJKLM])([1-9][0-9]?)$');
  if m is null then
    return null;
  end if;
  select z into zone from jsonb_array_elements(plan -> 'zones') z
  where z ->> 'id' = m[1];
  if zone is null then
    return null;
  end if;
  row_index := strpos('ABCDEFGHJKLM', m[2]) - 1;
  n := m[3]::integer;
  if jsonb_typeof(zone -> 'blocks') = 'array' then
    select sum((b #>> '{}')::integer) into per_row
    from jsonb_array_elements(zone -> 'blocks') b;
  else
    per_row := (zone ->> 'perRow')::integer;
  end if;
  if per_row is null or row_index >= (zone ->> 'rows')::integer
    or n > per_row then
    return null;
  end if;
  return zone;
end;
$$;

-- People booked for a screening, cancelled bookings left out.
create function private.booked_people(screening uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(b.people), 0)::integer from public.cinema_booking b
  where b.screening_id = booked_people.screening and b.status <> 'cancelled';
$$;

-- Booking is open: published, licensed, not cancelled, not started.
create function private.bookable(show public.screening)
returns boolean
language sql
stable
set search_path = ''
as $$
  select show.published and not show.cancelled
    and show.licence_ref is not null and show.starts_at > now();
$$;

-- ----------------------------------------------------- the visitors' --

create function public.public_site()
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
        'seating', s.seating,
        'capacityLeft', greatest(0, s.capacity - private.booked_people(s.id)),
        'bookable', private.bookable(s)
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

create function public.taken_seats(screening uuid)
returns text[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(t.seat order by t.seat), '{}')
  from public.cinema_seat t
  join public.screening s on s.id = t.screening_id
  where t.screening_id = taken_seats.screening and s.published;
$$;

create function public.book_seats(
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
        and b.status <> 'cancelled') >= 2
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
    (id, code, screening_id, seats, people, total_millimes, name, phone, lang)
  values (booking, ticket, screening, seats, people, total, trim(name), phone, lang);
  begin
    insert into public.cinema_seat (screening_id, seat, booking_id)
    select screening, s, booking from unnest(seats) s;
  exception when unique_violation then
    raise exception 'seat-taken' using errcode = 'P0001';
  end;
  return jsonb_build_object(
    'code', ticket, 'people', people, 'totalMillimes', total);
end;
$$;

create function public.get_ticket(code text)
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
    'status', b.status
  )
  from public.cinema_booking b
  join public.screening s on s.id = b.screening_id
  where b.code = get_ticket.code;
$$;

-- ------------------------------------------------ visitors' requests --

create table public.reservation_request (
  id uuid primary key default gen_random_uuid(),
  ref text not null unique check (ref ~ '^[A-HJKMNP-Z2-9]{8}$'),
  kind text not null check (kind in (
    'family', 'friends', 'team-building', 'birthday', 'school', 'other')),
  activities text[] not null default '{}' check (cardinality(activities) <= 12),
  day date not null,
  slot text not null check (slot in ('morning', 'afternoon', 'evening', 'any')),
  people integer not null check (people between 1 and 500),
  name text not null check (length(trim(name)) between 1 and 80),
  phone text not null check (phone ~ '^\+[0-9]{8,15}$'),
  note text not null default '' check (length(note) <= 600),
  lang text not null check (lang in ('ar', 'fr', 'en')),
  status text not null default 'new'
    check (status in ('new', 'confirmed', 'declined', 'done')),
  staff_note text not null default '' check (length(staff_note) <= 500),
  created_at timestamptz not null default now(),
  handled_by uuid references public.staff (user_id),
  handled_at timestamptz
);
create index reservation_request_day_idx on public.reservation_request (day);
create index reservation_request_phone_idx on public.reservation_request (phone);
create index reservation_request_handled_by_idx on public.reservation_request (handled_by);

revoke all on public.reservation_request from anon, authenticated;
grant select on public.reservation_request to authenticated;
grant update (status, staff_note) on public.reservation_request to authenticated;
alter table public.reservation_request enable row level security;
create policy reservation_request_read on public.reservation_request
  for select to authenticated
  using ((select private.has_permission('bookings.manage')));
create policy reservation_request_update on public.reservation_request
  for update to authenticated
  using ((select private.has_permission('bookings.manage')))
  with check ((select private.has_permission('bookings.manage')));

-- Who answered, and when, is set here, not by the phone.
create function private.stamp_request()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.handled_by := auth.uid();
  new.handled_at := now();
  return new;
end;
$$;
create trigger stamp_request
  before update on public.reservation_request
  for each row execute function private.stamp_request();
create trigger audit after update on public.reservation_request
  for each row execute function private.audit();

create function public.request_reservation(payload jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  today date := (now() at time zone 'Africa/Tunis')::date;
  visit_day date;
  the_phone text := payload ->> 'phone';
  reference text;
begin
  if jsonb_typeof(payload) <> 'object'
     or jsonb_typeof(coalesce(payload -> 'activities', '[]')) <> 'array' then
    raise exception 'bad-request' using errcode = '22023';
  end if;
  begin
    visit_day := (payload ->> 'day')::date;
  exception when others then
    raise exception 'bad-day' using errcode = '22023';
  end;
  if visit_day is null or visit_day < today or visit_day > today + 183 then
    raise exception 'bad-day' using errcode = '22023';
  end if;
  if exists (
    select 1 from jsonb_array_elements_text(coalesce(payload -> 'activities', '[]')) a
    where a !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(a) > 60
  ) then
    raise exception 'bad-request' using errcode = '22023';
  end if;
  -- 5 a day per phone, 300 a day for the park: enough for real visitors.
  if (select count(*) from public.reservation_request r
      where r.phone = the_phone and r.created_at > now() - interval '1 day') >= 5
     or (select count(*) from public.reservation_request r
         where r.created_at > now() - interval '1 day') >= 300 then
    raise exception 'too-many-requests' using errcode = 'P0001';
  end if;
  loop
    reference := private.new_code();
    exit when not exists (
      select 1 from public.reservation_request r where r.ref = reference);
  end loop;
  insert into public.reservation_request
    (ref, kind, activities, day, slot, people, name, phone, note, lang)
  values (
    reference,
    payload ->> 'kind',
    array(select jsonb_array_elements_text(coalesce(payload -> 'activities', '[]'))),
    visit_day,
    coalesce(payload ->> 'slot', 'any'),
    (payload ->> 'people')::integer,
    trim(payload ->> 'name'),
    the_phone,
    trim(coalesce(payload ->> 'note', '')),
    payload ->> 'lang'
  );
  return reference;
exception
  when check_violation or not_null_violation or invalid_text_representation then
    raise exception 'bad-request' using errcode = '22023';
end;
$$;

-- ------------------------------------------------------------ access --

revoke all on function public.public_site(), public.taken_seats(uuid),
  public.book_seats(uuid, text[], text, text, text), public.get_ticket(text),
  public.request_reservation(jsonb)
  from public;
grant execute on function public.public_site(), public.taken_seats(uuid),
  public.book_seats(uuid, text[], text, text, text), public.get_ticket(text),
  public.request_reservation(jsonb)
  to anon, authenticated;

revoke all on function private.new_code(), private.seating_of(public.screening),
  private.seat_zone(jsonb, text), private.booked_people(uuid),
  private.bookable(public.screening)
  from public;

-- ------------------------------------------------------------ privacy --

-- Visitors' names and numbers are kept a year after their visit, then
-- removed (Tunisia's personal data law, feature 34). Run by the nightly
-- backup job (`gabes-backup.sh forget`) once the owner confirms the term.
create function private.forget_old_visitors()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.reservation_request
  where day < (now() at time zone 'Africa/Tunis')::date - 365;
  delete from public.cinema_booking b
  using public.screening s
  where s.id = b.screening_id and s.starts_at < now() - interval '365 days';
$$;
revoke all on function private.forget_old_visitors() from public;
