-- The open day (ADR-0043): one day the park opens to everyone, free or at
-- a special price. The owner sets it in the site's content (`openDay`:
-- the day, the hours, the limit of people, how many one sign-up brings);
-- visitors sign up with a name, a phone and how many they are, and get a
-- reference they check like a booking request's.
--
-- The limit holds under load: sign-ups take a lock, count, then insert.
-- A phone signs up once for the day (it can be cancelled by the team).

create table public.open_day_signup (
  id uuid primary key default gen_random_uuid(),
  ref text not null unique check (ref ~ '^[A-HJKMNP-Z2-9]{8}$'),
  day date not null,
  name text not null check (length(trim(name)) between 1 and 80),
  phone text not null check (phone ~ '^\+[0-9]{8,15}$'),
  people integer not null check (people between 1 and 20),
  lang text not null check (lang in ('ar', 'fr', 'en')),
  status text not null default 'signed'
    check (status in ('signed', 'came', 'cancelled')),
  created_at timestamptz not null default now(),
  handled_by uuid references public.staff (user_id),
  handled_at timestamptz
);
create index open_day_signup_day_idx on public.open_day_signup (day);
create index open_day_signup_phone_idx on public.open_day_signup (phone);
create index open_day_signup_handled_by_idx
  on public.open_day_signup (handled_by);

revoke all on public.open_day_signup from anon, authenticated;
grant select on public.open_day_signup to authenticated;
grant update (status) on public.open_day_signup to authenticated;
alter table public.open_day_signup enable row level security;
create policy open_day_signup_read on public.open_day_signup
  for select to authenticated
  using ((select private.has_permission('bookings.manage')));
create policy open_day_signup_update on public.open_day_signup
  for update to authenticated
  using ((select private.has_permission('bookings.manage')))
  with check ((select private.has_permission('bookings.manage')));

-- Who marked it, and when: the same stamp as the booking requests'.
create trigger stamp_request
  before update on public.open_day_signup
  for each row execute function private.stamp_request();
create trigger audit after update on public.open_day_signup
  for each row execute function private.audit();

-- The published open day, or null when it is off or not set right.
create function private.open_day()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  od jsonb := (
    select c.body -> 'openDay' from public.site_content c
    where c.id = 'published');
begin
  if od is null or jsonb_typeof(od) <> 'object'
     or coalesce(od ->> 'enabled', 'false') <> 'true' then
    return null;
  end if;
  perform (od ->> 'day')::date, (od ->> 'from')::time, (od ->> 'to')::time,
    (od ->> 'limit')::integer, (od ->> 'perSignup')::integer;
  return od;
exception when others then
  return null;
end;
$$;

-- People signed up for a day, cancelled ones not.
create function private.open_day_taken(the_day date)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(s.people), 0)::integer
  from public.open_day_signup s
  where s.day = the_day and s.status <> 'cancelled';
$$;

create function public.sign_up_open_day(
  name text,
  phone text,
  people integer,
  lang text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  od jsonb := private.open_day();
  the_day date;
  ends timestamptz;
  reference text;
begin
  if od is null then
    raise exception 'open-day-closed' using errcode = 'P0001';
  end if;
  the_day := (od ->> 'day')::date;
  ends := (the_day + (od ->> 'to')::time) at time zone 'Africa/Tunis';
  if now() >= ends then
    raise exception 'open-day-closed' using errcode = 'P0001';
  end if;
  if people is null or people < 1
     or people > (od ->> 'perSignup')::integer then
    raise exception 'bad-request' using errcode = '22023';
  end if;
  -- One at a time, so the last places can't be given twice.
  perform pg_advisory_xact_lock(hashtext('public.open_day_signup'));
  if exists (
    select 1 from public.open_day_signup s
    where s.day = the_day and s.phone = sign_up_open_day.phone
      and s.status <> 'cancelled'
  ) then
    raise exception 'already-signed-up' using errcode = 'P0001';
  end if;
  if (select count(*) from public.open_day_signup s
      where s.created_at > now() - interval '1 day') >= 3000 then
    raise exception 'too-many-requests' using errcode = 'P0001';
  end if;
  if private.open_day_taken(the_day) + people
     > (od ->> 'limit')::integer then
    raise exception 'full' using errcode = 'P0001';
  end if;
  loop
    reference := private.new_code();
    exit when not exists (
      select 1 from public.open_day_signup s where s.ref = reference)
      and not exists (
      select 1 from public.reservation_request r where r.ref = reference);
  end loop;
  insert into public.open_day_signup (ref, day, name, phone, people, lang)
  values (reference, the_day, trim(sign_up_open_day.name),
    sign_up_open_day.phone, people, sign_up_open_day.lang);
  return jsonb_build_object('ref', reference, 'day', the_day, 'people', people);
exception
  when check_violation or not_null_violation or invalid_text_representation then
    raise exception 'bad-request' using errcode = '22023';
end;
$$;

-- The check page answers an open-day reference too, with the same few
-- fields: signed up reads as confirmed, came as done, cancelled as declined.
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
     where s.ref = request_status.ref)
  );
$$;

-- The visitors' view, now with the open day's places taken.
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

revoke all on function public.sign_up_open_day(text, text, integer, text)
  from public;
grant execute on function public.sign_up_open_day(text, text, integer, text)
  to anon, authenticated;
revoke all on function private.open_day(), private.open_day_taken(date)
  from public, anon, authenticated;
