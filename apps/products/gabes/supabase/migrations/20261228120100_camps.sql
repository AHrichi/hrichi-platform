-- Camping (ADR-0050): how the camping site is set up, the camps the team
-- plans, who comes, and who was counted.
--
--   camp_site        one row: capacity, hours, tents, extras, rules
--   camp             a camp: `open` ones go on the website, `group` ones
--                    are one group's own
--   camp_booking     a family or a group at a camp, from the website or
--                    written down by the team
--   camp_roll_call   who was there, written once
--
-- Visitors still reach no table: public_site() gains the camping site and
-- the open camps, book_camp() books a place behind the same guard as the
-- other forms (ADR-0048), and request_status() answers its reference.

insert into public.role_permission (role_id, permission)
select r.id, 'camps.manage' from public.role r
where r.id in ('owner', 'supervisor')
on conflict do nothing;

-- ----------------------------------------------------------- the site --

create table public.camp_site (
  id boolean primary key default true check (id),
  body jsonb not null default '{}'::jsonb check (
    jsonb_typeof(body) = 'object' and pg_column_size(body) <= 65536
  ),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.staff (user_id)
);
insert into public.camp_site default values;
create index camp_site_updated_by_idx on public.camp_site (updated_by);

revoke all on public.camp_site from anon, authenticated;
grant select on public.camp_site to authenticated;
grant update (body) on public.camp_site to authenticated;
alter table public.camp_site enable row level security;
create policy camp_site_read on public.camp_site
  for select to authenticated
  using ((select private.has_permission('camps.manage')));
create policy camp_site_update on public.camp_site
  for update to authenticated
  using ((select private.has_permission('camps.manage')))
  with check ((select private.has_permission('camps.manage')));

create function private.stamp_camp_site()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end;
$$;
create trigger stamp before update on public.camp_site
  for each row execute function private.stamp_camp_site();
create trigger audit after update on public.camp_site
  for each row execute function private.audit();

-- -------------------------------------------------------------- camps --

create table public.camp (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 1 and 120),
  kind text not null check (kind in ('open', 'group')),
  -- The first night, and how many.
  starts_on date not null,
  nights integer not null check (nights between 1 and 14),
  arrive time not null,
  leave time not null,
  capacity integer not null check (capacity between 1 and 500),
  -- A person, for the whole stay; null: not set, said on asking.
  adult_millimes integer
    check (adult_millimes is null or adult_millimes between 0 and 1000000),
  child_millimes integer
    check (child_millimes is null or child_millimes between 0 and 1000000),
  story jsonb check (
    story is null
    or (jsonb_typeof(story) = 'object' and pg_column_size(story) <= 8000)
  ),
  poster_url text check (
    poster_url is null
    or (poster_url ~ '^https://' and length(poster_url) <= 500)
  ),
  published boolean not null default false,
  cancelled boolean not null default false,
  -- The programme, what to pack and buy, who is on duty, the checks: one
  -- document, saved whole by save_camp_plan().
  plan jsonb not null default '{}'::jsonb check (
    jsonb_typeof(plan) = 'object' and pg_column_size(plan) <= 131072
  ),
  plan_version integer not null default 0,
  created_at timestamptz not null default now(),
  -- One group's camp is nobody else's business.
  check (kind = 'open' or not published)
);
create index camp_starts_on_idx on public.camp (starts_on);

-- A camp is cancelled, never deleted: its bookings and counts stay.
revoke all on public.camp from anon, authenticated;
grant select on public.camp to authenticated;
grant insert (title, kind, starts_on, nights, arrive, leave, capacity,
    adult_millimes, child_millimes, story, poster_url, published, cancelled),
  update (title, kind, starts_on, nights, arrive, leave, capacity,
    adult_millimes, child_millimes, story, poster_url, published, cancelled)
  on public.camp to authenticated;
alter table public.camp enable row level security;
create policy camp_read on public.camp
  for select to authenticated
  using ((select private.has_permission('camps.manage')));
create policy camp_insert on public.camp
  for insert to authenticated
  with check ((select private.has_permission('camps.manage')));
create policy camp_update on public.camp
  for update to authenticated
  using ((select private.has_permission('camps.manage')))
  with check ((select private.has_permission('camps.manage')));

create trigger audit_insert after insert on public.camp
  for each row execute function private.audit();
-- Not the plan: every tick on a list would fill the log.
create trigger audit after update of title, kind, starts_on, nights, arrive,
    leave, capacity, adult_millimes, child_millimes, story, poster_url,
    published, cancelled
  on public.camp
  for each row execute function private.audit();

-- Saves the plan if it is still the one that was read; the new version.
-- `plan-changed` means someone else saved first: read theirs, add yours.
create function public.save_camp_plan(camp uuid, plan jsonb, version integer)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  saved integer;
begin
  if not (select private.has_permission('camps.manage')) then
    raise exception 'not-allowed' using errcode = '42501';
  end if;
  update public.camp c set
    plan = save_camp_plan.plan,
    plan_version = c.plan_version + 1
  where c.id = save_camp_plan.camp
    and c.plan_version = save_camp_plan.version
  returning c.plan_version into saved;
  if saved is null then
    raise exception 'plan-changed' using errcode = 'P0001';
  end if;
  return saved;
end;
$$;
revoke all on function public.save_camp_plan(uuid, jsonb, integer)
  from public, anon;
grant execute on function public.save_camp_plan(uuid, jsonb, integer)
  to authenticated;

-- ----------------------------------------------------------- bookings --

create table public.camp_booking (
  id uuid primary key default gen_random_uuid(),
  ref text not null unique check (ref ~ '^[A-HJKMNP-Z2-9]{8}$'),
  camp_id uuid not null references public.camp (id),
  name text not null check (length(trim(name)) between 1 and 80),
  phone text check (phone ~ '^\+[0-9]{8,15}$'),
  adults integer not null check (adults between 0 and 500),
  children integer not null check (children between 0 and 500),
  own_tent boolean not null default false,
  -- How many of each extra, by its id in the site's settings.
  extras jsonb not null default '{}'::jsonb check (
    jsonb_typeof(extras) = 'object' and pg_column_size(extras) <= 2000
  ),
  note text not null default '' check (length(note) <= 600),
  lang text not null check (lang in ('ar', 'fr', 'en')),
  source text not null check (source in ('online', 'team')),
  status text not null default 'new'
    check (status in ('new', 'confirmed', 'cancelled')),
  total_millimes integer
    check (total_millimes is null or total_millimes between 0 and 1000000000),
  paid_at timestamptz,
  -- The tents they sleep in, by their id in the site's settings.
  pitches text[] not null default '{}' check (cardinality(pitches) <= 40),
  staff_note text not null default '' check (length(staff_note) <= 500),
  created_at timestamptz not null default now(),
  handled_by uuid references public.staff (user_id),
  handled_at timestamptz,
  check (adults + children >= 1),
  check (source = 'team' or phone is not null)
);
create index camp_booking_camp_idx on public.camp_booking (camp_id);
create index camp_booking_phone_idx on public.camp_booking (phone);
create index camp_booking_handled_by_idx on public.camp_booking (handled_by);

revoke all on public.camp_booking from anon, authenticated;
grant select on public.camp_booking to authenticated;
grant update (name, phone, adults, children, own_tent, extras, note, status,
    total_millimes, paid_at, pitches, staff_note)
  on public.camp_booking to authenticated;
alter table public.camp_booking enable row level security;
create policy camp_booking_read on public.camp_booking
  for select to authenticated
  using ((select private.has_permission('camps.manage')));
create policy camp_booking_update on public.camp_booking
  for update to authenticated
  using ((select private.has_permission('camps.manage')))
  with check ((select private.has_permission('camps.manage')));

-- What a stay costs, or null when one price in it isn't set. Children pay
-- the adults' price when they have none (as `campTotal` in the domain).
create function private.camp_total(
  c public.camp,
  adults integer,
  children integer,
  extras jsonb
)
returns integer
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  total bigint;
  wanted record;
  price jsonb;
begin
  if c.adult_millimes is null then
    return null;
  end if;
  total := adults::bigint * c.adult_millimes
    + children::bigint * coalesce(c.child_millimes, c.adult_millimes);
  for wanted in select key, value from jsonb_each(extras) loop
    continue when (wanted.value #>> '{}')::integer = 0;
    select x -> 'priceMillimes' into price
    from public.camp_site s, jsonb_array_elements(
      case when jsonb_typeof(s.body -> 'extras') = 'array'
        then s.body -> 'extras' else '[]'::jsonb end) x
    where x ->> 'id' = wanted.key;
    if price is null or jsonb_typeof(price) <> 'number' then
      return null;
    end if;
    total := total + (wanted.value #>> '{}')::bigint
      * (price #>> '{}')::bigint;
  end loop;
  return total;
end;
$$;

-- Extras as they must be: whole numbers, 0 to 500, of things the site has.
create function private.camp_extras_ok(extras jsonb)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_typeof(extras) = 'object' and not exists (
    select 1 from jsonb_each(extras) e
    where jsonb_typeof(e.value) <> 'number'
      or (e.value #>> '{}') !~ '^[0-9]{1,3}$'
      or (e.value #>> '{}')::integer > 500
      or not exists (
        select 1 from public.camp_site s, jsonb_array_elements(
          case when jsonb_typeof(s.body -> 'extras') = 'array'
            then s.body -> 'extras' else '[]'::jsonb end) x
        where x ->> 'id' = e.key)
  );
$$;

create function private.camp_people(the_camp uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(b.adults + b.children), 0)::integer
  from public.camp_booking b
  where b.camp_id = the_camp and b.status <> 'cancelled';
$$;

-- A cancelled booking gives its tents back; a change in who comes changes
-- the price, unless the team set another in the same change.
create function private.keep_camp_booking()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'cancelled' then
    new.pitches := '{}';
  end if;
  if (new.adults, new.children, new.extras)
       is distinct from (old.adults, old.children, old.extras)
     and new.total_millimes is not distinct from old.total_millimes then
    if not private.camp_extras_ok(new.extras) then
      raise exception 'bad-extras' using errcode = '22023';
    end if;
    select private.camp_total(c, new.adults, new.children, new.extras)
    into new.total_millimes
    from public.camp c where c.id = new.camp_id;
  end if;
  return new;
end;
$$;
create trigger keep_booking before update on public.camp_booking
  for each row execute function private.keep_camp_booking();
create trigger stamp_request before update on public.camp_booking
  for each row execute function private.stamp_request();
create trigger audit after update on public.camp_booking
  for each row execute function private.audit();

-- A reference no form has given yet: one box on the site finds them all.
create function private.new_reference()
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  reference text;
begin
  loop
    reference := private.new_code();
    exit when not exists (
        select 1 from public.camp_booking b where b.ref = reference)
      and not exists (
        select 1 from public.reservation_request r where r.ref = reference)
      and not exists (
        select 1 from public.open_day_signup s where s.ref = reference);
  end loop;
  return reference;
end;
$$;

-- Someone who called or wrote, written down by the team: confirmed at
-- once, and past the camp's limit if the team says so (the page warns).
create function public.add_camp_booking(camp uuid, guest jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.camp%rowtype;
  extras jsonb := coalesce(guest -> 'extras', '{}'::jsonb);
  made uuid;
begin
  if not (select private.has_permission('camps.manage')) then
    raise exception 'not-allowed' using errcode = '42501';
  end if;
  select * into c from public.camp x where x.id = add_camp_booking.camp;
  if not found or c.cancelled then
    raise exception 'camp-closed' using errcode = 'P0001';
  end if;
  if not private.camp_extras_ok(extras) then
    raise exception 'bad-extras' using errcode = '22023';
  end if;
  insert into public.camp_booking (ref, camp_id, name, phone, adults, children,
    own_tent, extras, note, lang, source, status, total_millimes,
    handled_by, handled_at)
  values (
    private.new_reference(), c.id, trim(guest ->> 'name'),
    nullif(guest ->> 'phone', ''),
    (guest ->> 'adults')::integer, (guest ->> 'children')::integer,
    coalesce((guest ->> 'ownTent')::boolean, false), extras,
    trim(coalesce(guest ->> 'note', '')), guest ->> 'lang', 'team',
    'confirmed',
    private.camp_total(c, (guest ->> 'adults')::integer,
      (guest ->> 'children')::integer, extras),
    auth.uid(), now()
  )
  returning id into made;
  return made;
end;
$$;
revoke all on function public.add_camp_booking(uuid, jsonb) from public, anon;
grant execute on function public.add_camp_booking(uuid, jsonb) to authenticated;

-- ---------------------------------------------------------- roll calls --

create table public.camp_roll_call (
  -- Made on the phone, so a resend is stored once.
  id uuid primary key,
  camp_id uuid not null references public.camp (id),
  kind text not null
    check (kind in ('arrival', 'evening', 'morning', 'departure')),
  at timestamptz not null default now(),
  counts jsonb not null check (
    jsonb_typeof(counts) = 'object' and pg_column_size(counts) <= 32768
  ),
  present integer not null check (present between 0 and 5000),
  expected integer not null check (expected between 0 and 5000),
  note text not null default '' check (length(note) <= 500),
  recorded_by uuid not null default auth.uid() references public.staff (user_id),
  by_name text not null default ''
);
create index camp_roll_call_camp_idx on public.camp_roll_call (camp_id, at);
create index camp_roll_call_by_idx on public.camp_roll_call (recorded_by);

-- Written once, as yourself: after an accident, this says who was there.
revoke all on public.camp_roll_call from anon, authenticated;
grant select on public.camp_roll_call to authenticated;
grant insert (id, camp_id, kind, counts, present, expected, note)
  on public.camp_roll_call to authenticated;
alter table public.camp_roll_call enable row level security;
create policy camp_roll_call_read on public.camp_roll_call
  for select to authenticated
  using ((select private.has_permission('camps.manage')));
create policy camp_roll_call_insert on public.camp_roll_call
  for insert to authenticated
  with check (
    recorded_by = (select auth.uid())
    and (select private.has_permission('camps.manage'))
  );

create function private.name_roll_call()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.at := now();
  new.recorded_by := auth.uid();
  new.by_name := coalesce((
    select s.full_name from public.staff s where s.user_id = auth.uid()), '');
  return new;
end;
$$;
create trigger name_roll_call before insert on public.camp_roll_call
  for each row execute function private.name_roll_call();

-- ------------------------------------------------------- the visitors' --

-- Open to book: an open camp on the site, not cancelled, not begun.
create function private.camp_bookable(c public.camp)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select c.kind = 'open' and c.published and not c.cancelled
    and (c.starts_on + c.arrive) at time zone 'Africa/Tunis' > now()
    and coalesce((select s.body ->> 'published' from public.camp_site s), '')
      = 'true';
$$;

-- What visitors see: never the tents, the site's capacity or who comes.
create function private.public_camping()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case when s.body ->> 'published' = 'true' then jsonb_build_object(
    'site', s.body - 'pitches' - 'capacity' - 'windLimitKmh',
    'camps', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.id,
        'title', c.title,
        'startsOn', c.starts_on,
        'nights', c.nights,
        'arrive', to_char(c.arrive, 'HH24:MI'),
        'leave', to_char(c.leave, 'HH24:MI'),
        'story', c.story,
        'posterUrl', c.poster_url,
        'adultMillimes', c.adult_millimes,
        'childMillimes', c.child_millimes,
        'placesLeft', greatest(0, c.capacity - private.camp_people(c.id)),
        'bookable', private.camp_bookable(c)
      ) order by c.starts_on, c.created_at)
      from public.camp c
      where c.id in (
        select x.id from public.camp x
        where x.kind = 'open' and x.published and not x.cancelled
          and x.starts_on >= (now() at time zone 'Africa/Tunis')::date
        order by x.starts_on
        limit 20
      )), '[]'::jsonb)
  ) end
  from public.camp_site s;
$$;

-- The site's one call, now with the camping. The rest stays as it was, in
-- the private schema: edit private.public_site() from now on.
alter function public.public_site() set schema private;
create function public.public_site()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select private.public_site()
    || jsonb_build_object('camping', private.public_camping());
$$;
revoke all on function private.public_site() from public, anon, authenticated;
revoke all on function public.public_site() from public;
grant execute on function public.public_site() to anon, authenticated;

create function private.book_camp(
  camp uuid,
  adults integer,
  children integer,
  own_tent boolean,
  extras jsonb,
  name text,
  phone text,
  note text,
  lang text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.camp%rowtype;
  people integer := adults + children;
  total integer;
  reference text;
begin
  -- One at a time per camp: places are counted under a lock.
  select * into c from public.camp x where x.id = book_camp.camp for update;
  if not found or not private.camp_bookable(c) then
    raise exception 'booking-closed' using errcode = 'P0001';
  end if;
  if people is null or adults < 1 or children < 0 or people > 20
     or not private.camp_extras_ok(coalesce(extras, '{}'::jsonb))
     or exists (
       select 1 from jsonb_each(coalesce(extras, '{}'::jsonb)) e
       where (e.value #>> '{}')::integer > 50) then
    raise exception 'bad-request' using errcode = '22023';
  end if;
  if (select count(*) from public.camp_booking b
      where b.phone = book_camp.phone and b.camp_id = c.id
        and b.status <> 'cancelled') >= 2
     or (select count(*) from public.camp_booking b
         where b.phone = book_camp.phone and b.source = 'online'
           and b.created_at > now() - interval '1 day') >= 5 then
    raise exception 'too-many-bookings' using errcode = 'P0001';
  end if;
  if private.camp_people(c.id) + people > c.capacity then
    raise exception 'full' using errcode = 'P0001';
  end if;
  reference := private.new_reference();
  total := private.camp_total(c, adults, children, coalesce(extras, '{}'));
  insert into public.camp_booking (ref, camp_id, name, phone, adults, children,
    own_tent, extras, note, lang, source, total_millimes)
  values (reference, c.id, trim(book_camp.name), book_camp.phone, adults,
    children, coalesce(own_tent, false), coalesce(extras, '{}'),
    trim(coalesce(book_camp.note, '')), book_camp.lang, 'online', total);
  return jsonb_build_object(
    'ref', reference, 'people', people, 'totalMillimes', total);
exception
  when check_violation or not_null_violation or invalid_text_representation then
    raise exception 'bad-request' using errcode = '22023';
end;
$$;

alter table private.form_limit drop constraint form_limit_action_check;
alter table private.form_limit add constraint form_limit_action_check
  check (action in ('book', 'request', 'open-day', 'camp'));
insert into private.form_limit (action, per_10_min, per_day, per_scope)
values ('camp', 10, 40, 4);

create function public.book_camp(
  camp uuid,
  adults integer,
  children integer,
  own_tent boolean,
  extras jsonb,
  name text,
  phone text,
  note text,
  lang text,
  proof jsonb default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.guard_form('camp', proof, camp::text);
  return private.book_camp(
    camp, adults, children, own_tent, extras, name, phone, note, lang);
end;
$$;
revoke all on function public.book_camp(
  uuid, integer, integer, boolean, jsonb, text, text, text, text, jsonb)
  from public;
grant execute on function public.book_camp(
  uuid, integer, integer, boolean, jsonb, text, text, text, text, jsonb)
  to anon, authenticated;

-- The check page answers a camp's reference too: whether it is confirmed,
-- for how many and from which day. Never the name or the phone.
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

-- --------------------------------------------- a group's request for one --

-- How many nights a group asks for, when its visit includes camping, and
-- the camp the team made of it.
alter table public.reservation_request
  add column nights integer check (nights is null or nights between 1 and 14),
  add column camp_id uuid references public.camp (id);
create index reservation_request_camp_idx on public.reservation_request (camp_id);

create or replace function private.request_reservation(payload jsonb)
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
  reference := private.new_reference();
  insert into public.reservation_request
    (ref, kind, activities, day, slot, people, name, phone, note, lang, nights)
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
    payload ->> 'lang',
    (payload ->> 'nights')::integer
  );
  return reference;
exception
  when check_violation or not_null_violation or invalid_text_representation then
    raise exception 'bad-request' using errcode = '22023';
end;
$$;

-- The team says yes to a group that asked for a night: its own camp, with
-- the group already in it, and the request marked confirmed. Once.
create function public.camp_from_request(request uuid, title text, nights integer)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.reservation_request%rowtype;
  site jsonb := (select s.body from public.camp_site s);
  made uuid;
begin
  if not (select private.has_permission('camps.manage'))
     or not (select private.has_permission('bookings.manage')) then
    raise exception 'not-allowed' using errcode = '42501';
  end if;
  select * into r from public.reservation_request x
  where x.id = camp_from_request.request for update;
  if not found then
    raise exception 'no-request' using errcode = 'P0001';
  end if;
  if r.camp_id is not null then
    return r.camp_id;
  end if;
  insert into public.camp (title, kind, starts_on, nights, arrive, leave,
    capacity)
  values (trim(camp_from_request.title), 'group', r.day,
    camp_from_request.nights,
    coalesce(nullif(site ->> 'arrive', ''), '17:00')::time,
    coalesce(nullif(site ->> 'leave', ''), '11:00')::time, r.people)
  returning id into made;
  -- Adults until the team knows how many are children.
  insert into public.camp_booking (ref, camp_id, name, phone, adults, children,
    note, lang, source, status, handled_by, handled_at)
  values (private.new_reference(), made, r.name, r.phone, r.people, 0, r.note,
    r.lang, 'team', 'confirmed', auth.uid(), now());
  update public.reservation_request x
  set camp_id = made, status = 'confirmed' where x.id = r.id;
  return made;
end;
$$;
revoke all on function public.camp_from_request(uuid, text, integer)
  from public, anon;
grant execute on function public.camp_from_request(uuid, text, integer)
  to authenticated;

-- ------------------------------------------------------ notifications --

-- The team's phones hear about a camp booked on the website (ADR-0049).
create function private.tell_new_camper()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.tell_team('camps', (
    select jsonb_build_object('camp', c.id, 'title', c.title,
      'day', c.starts_on, 'people', new.adults + new.children)
    from public.camp c where c.id = new.camp_id));
  return null;
end;
$$;
create trigger tell_team after insert on public.camp_booking
  for each row when (new.source = 'online')
  execute function private.tell_new_camper();

-- ------------------------------------------------------------ privacy --

-- Campers' names and numbers go a year after the camp, like the others'.
create or replace function private.forget_old_visitors()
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
  delete from public.camp_booking b
  using public.camp c
  where c.id = b.camp_id
    and c.starts_on + c.nights < (now() at time zone 'Africa/Tunis')::date - 365;
$$;

revoke all on function private.stamp_camp_site(),
  private.camp_total(public.camp, integer, integer, jsonb),
  private.camp_extras_ok(jsonb), private.camp_people(uuid),
  private.keep_camp_booking(), private.new_reference(),
  private.name_roll_call(), private.camp_bookable(public.camp),
  private.public_camping(),
  private.book_camp(uuid, integer, integer, boolean, jsonb, text, text, text, text),
  private.tell_new_camper()
  from public, anon, authenticated;
