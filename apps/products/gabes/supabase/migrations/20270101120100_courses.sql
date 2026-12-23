-- Courses (ADR-0056): what the park teaches, the dates it gives them, who
-- asks to come, and who came.
--
--   course           what is taught. A row, not code: the owner adds a new
--                    kind of course in the team app
--   course_session   a date: `open` ones may go on the website, `group` ones
--                    are one group's own
--   course_request   a person or a group asking, for a date or for a course
--                    with no date yet; from the website or written by the team
--   course_person    each one by name: whether they came, and the number of
--                    their certificate of attendance
--
-- Visitors still reach no table: public_site() gains the courses on show,
-- request_course() asks behind the same guard as the other forms (ADR-0048),
-- and request_status() answers its reference.

insert into public.role_permission (role_id, permission)
select r.id, 'courses.manage' from public.role r
where r.id in ('owner', 'supervisor')
on conflict do nothing;

-- ------------------------------------------------------- what is taught --

create table public.course (
  id uuid primary key default gen_random_uuid(),
  -- Its address on the website: /fr/formations/<slug>.
  slug text not null unique
    check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 60),
  title jsonb not null check (
    jsonb_typeof(title) = 'object'
    and pg_column_size(title) <= 2000
    and length(trim(concat(title ->> 'fr', title ->> 'ar', title ->> 'en'))) > 0
  ),
  -- Everything visitors read about it, in three languages: one document, so
  -- a new heading needs no migration. All of it is public.
  body jsonb not null default '{}'::jsonb check (
    jsonb_typeof(body) = 'object' and pg_column_size(body) <= 65536
  ),
  -- For each person, and for a group of its own; null: said on asking.
  person_millimes integer
    check (person_millimes is null or person_millimes between 0 and 10000000),
  group_millimes integer
    check (group_millimes is null or group_millimes between 0 and 100000000),
  -- The most people at once; a new date starts from it.
  max_people integer not null default 12 check (max_people between 1 and 200),
  -- Whoever came gets a certificate of attendance.
  certificate boolean not null default false,
  -- For the team only.
  team_note text not null default '' check (length(team_note) <= 2000),
  published boolean not null default false,
  -- No longer given: off every list, kept for its past dates.
  archived boolean not null default false,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  check (not (published and archived))
);

-- Put away, never deleted: its dates and requests stay.
revoke all on public.course from anon, authenticated;
grant select on public.course to authenticated;
grant insert (slug, title, body, person_millimes, group_millimes, max_people,
    certificate, team_note, published, archived, position),
  update (slug, title, body, person_millimes, group_millimes, max_people,
    certificate, team_note, published, archived, position)
  on public.course to authenticated;
alter table public.course enable row level security;
create policy course_read on public.course
  for select to authenticated
  using ((select private.has_permission('courses.manage')));
create policy course_insert on public.course
  for insert to authenticated
  with check ((select private.has_permission('courses.manage')));
create policy course_update on public.course
  for update to authenticated
  using ((select private.has_permission('courses.manage')))
  with check ((select private.has_permission('courses.manage')));
create trigger audit_insert after insert on public.course
  for each row execute function private.audit();
-- Not the order: moving one course would log them all.
create trigger audit after update of slug, title, body, person_millimes,
    group_millimes, max_people, certificate, team_note, published, archived
  on public.course
  for each row execute function private.audit();

-- The order visitors see them in: the whole list, first to last.
create function public.order_courses(courses uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select private.has_permission('courses.manage')) then
    raise exception 'not-allowed' using errcode = '42501';
  end if;
  update public.course c set position = o.place
  from unnest(order_courses.courses) with ordinality as o (id, place)
  where c.id = o.id;
end;
$$;
revoke all on function public.order_courses(uuid[]) from public, anon;
grant execute on function public.order_courses(uuid[]) to authenticated;

-- --------------------------------------------------------------- dates --

create table public.course_session (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.course (id),
  kind text not null check (kind in ('open', 'group')),
  starts_on date not null,
  -- Days in a row, each from starts_at to ends_at.
  days integer not null default 1 check (days between 1 and 30),
  starts_at time not null,
  ends_at time not null,
  capacity integer not null check (capacity between 1 and 200),
  place text not null default '' check (length(place) <= 120),
  -- Who gives it. For the team, and on the certificate.
  instructor text not null default '' check (length(instructor) <= 80),
  note text not null default '' check (length(note) <= 1000),
  published boolean not null default false,
  cancelled boolean not null default false,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at),
  -- One group's date is nobody else's business.
  check (kind = 'open' or not published),
  -- For course_request: a request is on a date of its own course.
  unique (id, course_id)
);
create index course_session_course_idx on public.course_session (course_id);
create index course_session_day_idx on public.course_session (starts_on);

-- Cancelled, never deleted; and never handed to another course.
revoke all on public.course_session from anon, authenticated;
grant select on public.course_session to authenticated;
grant insert (course_id, kind, starts_on, days, starts_at, ends_at, capacity,
    place, instructor, note, published, cancelled),
  update (kind, starts_on, days, starts_at, ends_at, capacity, place,
    instructor, note, published, cancelled)
  on public.course_session to authenticated;
alter table public.course_session enable row level security;
create policy course_session_read on public.course_session
  for select to authenticated
  using ((select private.has_permission('courses.manage')));
create policy course_session_insert on public.course_session
  for insert to authenticated
  with check ((select private.has_permission('courses.manage')));
create policy course_session_update on public.course_session
  for update to authenticated
  using ((select private.has_permission('courses.manage')))
  with check ((select private.has_permission('courses.manage')));
create trigger audit after insert or update on public.course_session
  for each row execute function private.audit();

-- ------------------------------------------------------------ requests --

create table public.course_request (
  id uuid primary key default gen_random_uuid(),
  ref text not null unique check (ref ~ '^[A-HJKMNP-Z2-9]{8}$'),
  course_id uuid not null references public.course (id),
  -- Null: no date yet, to agree with them.
  session_id uuid,
  -- For themselves (and a few others), or for a company, a school…
  who text not null check (who in ('person', 'group')),
  organisation text not null default '' check (length(organisation) <= 120),
  name text not null check (length(trim(name)) between 1 and 80),
  phone text check (phone ~ '^\+[0-9]{8,15}$'),
  people integer not null check (people between 1 and 200),
  -- When they would like it, if they said.
  wish_day date,
  slot text not null default 'any'
    check (slot in ('morning', 'afternoon', 'evening', 'any')),
  note text not null default '' check (length(note) <= 600),
  lang text not null check (lang in ('ar', 'fr', 'en')),
  source text not null check (source in ('online', 'team')),
  status text not null default 'new'
    check (status in ('new', 'confirmed', 'declined')),
  total_millimes integer
    check (total_millimes is null or total_millimes between 0 and 2000000000),
  paid_at timestamptz,
  staff_note text not null default '' check (length(staff_note) <= 500),
  created_at timestamptz not null default now(),
  handled_by uuid references public.staff (user_id),
  handled_at timestamptz,
  check (source = 'team' or phone is not null),
  check (who = 'person' or length(trim(organisation)) > 0),
  -- A yes always says when.
  check (status <> 'confirmed' or session_id is not null),
  foreign key (session_id, course_id)
    references public.course_session (id, course_id)
);
create index course_request_course_idx on public.course_request (course_id);
create index course_request_session_idx
  on public.course_request (session_id, course_id);
create index course_request_phone_idx on public.course_request (phone);
create index course_request_handled_by_idx on public.course_request (handled_by);

revoke all on public.course_request from anon, authenticated;
grant select on public.course_request to authenticated;
grant update (session_id, who, organisation, name, phone, people, wish_day,
    slot, note, lang, status, total_millimes, paid_at, staff_note)
  on public.course_request to authenticated;
alter table public.course_request enable row level security;
create policy course_request_read on public.course_request
  for select to authenticated
  using ((select private.has_permission('courses.manage')));
create policy course_request_update on public.course_request
  for update to authenticated
  using ((select private.has_permission('courses.manage')))
  with check ((select private.has_permission('courses.manage')));

-- What it costs, or null when the price isn't set. A group pays the group's
-- price when there is one and it fits in one date, else each person's (as
-- `courseTotal` in the domain).
create function private.course_total(the_course uuid, who text, people integer)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when course_total.who = 'group' and c.group_millimes is not null
      and course_total.people <= c.max_people then c.group_millimes
    else (course_total.people::bigint * c.person_millimes)::integer end
  from public.course c where c.id = course_total.the_course;
$$;

create function private.course_people(the_session uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(r.people), 0)::integer
  from public.course_request r
  where r.session_id = the_session and r.status <> 'declined';
$$;

-- A change in who comes changes the price, unless the team set another in
-- the same change. On another date, nobody has come yet.
create function private.keep_course_request()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (new.people, new.who) is distinct from (old.people, old.who) then
    if new.people < (select count(*) from public.course_person p
                     where p.request_id = new.id) then
      raise exception 'more-names-than-people' using errcode = 'P0001';
    end if;
    if new.total_millimes is not distinct from old.total_millimes then
      new.total_millimes :=
        private.course_total(new.course_id, new.who, new.people);
    end if;
  end if;
  if new.session_id is distinct from old.session_id then
    if exists (select 1 from public.course_person p
               where p.request_id = new.id and p.certificate_no is not null) then
      raise exception 'has-certificates' using errcode = 'P0001';
    end if;
    update public.course_person p set came = null
    where p.request_id = new.id and p.came is not null;
  end if;
  return new;
end;
$$;
create trigger keep_request before update on public.course_request
  for each row execute function private.keep_course_request();
create trigger stamp_request before update on public.course_request
  for each row execute function private.stamp_request();
create trigger audit after update on public.course_request
  for each row execute function private.audit();

-- ---------------------------------------------------------- who came --

create table public.course_person (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null
    references public.course_request (id) on delete cascade,
  full_name text not null check (length(trim(full_name)) between 1 and 80),
  -- Null: nobody has said yet.
  came boolean,
  -- Given by give_course_certificates(), and gone if they didn't come.
  certificate_no text unique check (certificate_no ~ '^[A-HJKMNP-Z2-9]{8}$'),
  certificate_at timestamptz,
  created_at timestamptz not null default now(),
  check ((certificate_no is null) = (certificate_at is null)),
  check (certificate_no is null or came is true)
);
create index course_person_request_idx on public.course_person (request_id);

revoke all on public.course_person from anon, authenticated;
grant select, delete on public.course_person to authenticated;
grant insert (request_id, full_name), update (full_name, came)
  on public.course_person to authenticated;
alter table public.course_person enable row level security;
create policy course_person_read on public.course_person
  for select to authenticated
  using ((select private.has_permission('courses.manage')));
create policy course_person_insert on public.course_person
  for insert to authenticated
  with check ((select private.has_permission('courses.manage')));
create policy course_person_update on public.course_person
  for update to authenticated
  using ((select private.has_permission('courses.manage')))
  with check ((select private.has_permission('courses.manage')));
-- Someone who holds a certificate stays on the list.
create policy course_person_delete on public.course_person
  for delete to authenticated
  using ((select private.has_permission('courses.manage'))
    and certificate_no is null);

create function private.keep_course_person()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  places integer;
begin
  if tg_op = 'INSERT' then
    -- One at a time per request: never more names than people.
    select r.people into places from public.course_request r
    where r.id = new.request_id for update;
    if (select count(*) from public.course_person p
        where p.request_id = new.request_id) >= places then
      raise exception 'more-names-than-people' using errcode = 'P0001';
    end if;
  elsif new.came is not true then
    new.certificate_no := null;
    new.certificate_at := null;
  end if;
  return new;
end;
$$;
create trigger keep_person before insert or update on public.course_person
  for each row execute function private.keep_course_person();
create trigger audit after update or delete on public.course_person
  for each row execute function private.audit();

-- Someone who asks for themselves is the first name on their own request.
create function private.name_course_person()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.course_person (request_id, full_name)
  values (new.id, trim(new.name));
  return null;
end;
$$;
create trigger name_person after insert on public.course_request
  for each row when (new.who = 'person')
  execute function private.name_course_person();

-- A number for everyone who came and has none; how many were given. From
-- the last day on: nobody has attended a course that isn't over.
create function public.give_course_certificates(session uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  given integer;
begin
  if not (select private.has_permission('courses.manage')) then
    raise exception 'not-allowed' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.course_session s
    join public.course c on c.id = s.course_id
    where s.id = give_course_certificates.session
      and c.certificate and not s.cancelled
      and s.starts_on + s.days - 1
        <= (now() at time zone 'Africa/Tunis')::date
  ) then
    raise exception 'no-certificates' using errcode = 'P0001';
  end if;
  update public.course_person p set
    certificate_no = private.new_code(),
    certificate_at = now()
  from public.course_request r
  where r.id = p.request_id
    and r.session_id = give_course_certificates.session
    and r.status = 'confirmed'
    and p.came and p.certificate_no is null;
  get diagnostics given = row_count;
  return given;
end;
$$;
revoke all on function public.give_course_certificates(uuid) from public, anon;
grant execute on function public.give_course_certificates(uuid)
  to authenticated;

-- ----------------------------------------------------- the team's calls --

-- Also looks at the courses now: one box on the site finds them all.
create or replace function private.new_reference()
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
        select 1 from public.open_day_signup s where s.ref = reference)
      and not exists (
        select 1 from public.course_request c where c.ref = reference);
  end loop;
  return reference;
end;
$$;

-- Someone who called or wrote, written down by the team: confirmed at once
-- when they take a date, past its places if the team says so (the page
-- warns); waiting for a date otherwise.
create function public.add_course_request(course uuid, guest jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  the_session uuid := (nullif(guest ->> 'session', ''))::uuid;
  made uuid;
begin
  if not (select private.has_permission('courses.manage')) then
    raise exception 'not-allowed' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.course c
    where c.id = add_course_request.course and not c.archived
  ) or (the_session is not null and not exists (
    select 1 from public.course_session s
    where s.id = the_session and s.course_id = add_course_request.course
      and not s.cancelled
  )) then
    raise exception 'course-closed' using errcode = 'P0001';
  end if;
  insert into public.course_request (ref, course_id, session_id, who,
    organisation, name, phone, people, wish_day, slot, note, lang, source,
    status, total_millimes, handled_by, handled_at)
  values (
    private.new_reference(), add_course_request.course, the_session,
    guest ->> 'who', trim(coalesce(guest ->> 'organisation', '')),
    trim(guest ->> 'name'), nullif(guest ->> 'phone', ''),
    (guest ->> 'people')::integer, (nullif(guest ->> 'day', ''))::date,
    coalesce(guest ->> 'slot', 'any'), trim(coalesce(guest ->> 'note', '')),
    guest ->> 'lang', 'team',
    case when the_session is null then 'new' else 'confirmed' end,
    private.course_total(add_course_request.course, guest ->> 'who',
      (guest ->> 'people')::integer),
    auth.uid(), now()
  )
  returning id into made;
  return made;
end;
$$;
revoke all on function public.add_course_request(uuid, jsonb)
  from public, anon;
grant execute on function public.add_course_request(uuid, jsonb)
  to authenticated;

-- A date made for a request that had none, and the request confirmed on
-- it, in one go. Asked again, it answers with the date it is already on.
create function public.plan_course_request(request uuid, session jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.course_request%rowtype;
  made uuid;
begin
  if not (select private.has_permission('courses.manage')) then
    raise exception 'not-allowed' using errcode = '42501';
  end if;
  select * into r from public.course_request x
  where x.id = plan_course_request.request for update;
  if not found or r.status = 'declined' then
    raise exception 'no-request' using errcode = 'P0001';
  end if;
  -- Unless that date was called off: then this is the new one.
  if r.status = 'confirmed' and exists (
    select 1 from public.course_session s
    where s.id = r.session_id and not s.cancelled
  ) then
    return r.session_id;
  end if;
  insert into public.course_session (course_id, kind, starts_on, days,
    starts_at, ends_at, capacity, place, instructor, note, published)
  values (r.course_id, session ->> 'kind', (session ->> 'startsOn')::date,
    (session ->> 'days')::integer, (session ->> 'startsAt')::time,
    (session ->> 'endsAt')::time, (session ->> 'capacity')::integer,
    trim(coalesce(session ->> 'place', '')),
    trim(coalesce(session ->> 'instructor', '')),
    trim(coalesce(session ->> 'note', '')),
    coalesce((session ->> 'published')::boolean, false)
      and session ->> 'kind' = 'open')
  returning id into made;
  update public.course_request x
  set session_id = made, status = 'confirmed' where x.id = r.id;
  return made;
end;
$$;
revoke all on function public.plan_course_request(uuid, jsonb)
  from public, anon;
grant execute on function public.plan_course_request(uuid, jsonb)
  to authenticated;

-- ------------------------------------------------------- the visitors' --

-- Open to ask for: an open date on the site, not cancelled, not begun, of
-- a course on show.
create function private.course_bookable(s public.course_session)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select s.kind = 'open' and s.published and not s.cancelled
    and (s.starts_on + s.starts_at) at time zone 'Africa/Tunis' > now()
    and exists (
      select 1 from public.course c where c.id = s.course_id and c.published);
$$;

-- What visitors see; null when no course is on show. Never the team's
-- notes, who gives a date, or who comes.
create function private.public_courses()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_agg(jsonb_build_object(
    'id', c.id,
    'slug', c.slug,
    'title', c.title,
    'body', c.body,
    'personMillimes', c.person_millimes,
    'groupMillimes', c.group_millimes,
    'maxPeople', c.max_people,
    'certificate', c.certificate,
    'sessions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', s.id,
        'startsOn', s.starts_on,
        'days', s.days,
        'startsAt', to_char(s.starts_at, 'HH24:MI'),
        'endsAt', to_char(s.ends_at, 'HH24:MI'),
        'place', s.place,
        'placesLeft', greatest(0, s.capacity - private.course_people(s.id))
      ) order by s.starts_on, s.starts_at, s.id)
      from public.course_session s
      where s.id in (
        select x.id from public.course_session x
        where x.course_id = c.id and private.course_bookable(x)
        order by x.starts_on, x.starts_at
        limit 12
      )), '[]'::jsonb)
  ) order by c.position, c.created_at)
  from public.course c
  where c.id in (
    select y.id from public.course y
    where y.published
    order by y.position, y.created_at
    limit 60
  );
$$;

create or replace function public.public_site()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select private.public_site()
    || jsonb_build_object(
      'camping', private.public_camping(),
      'courses', private.public_courses());
$$;

create function private.request_course(payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  today date := (now() at time zone 'Africa/Tunis')::date;
  c public.course%rowtype;
  s public.course_session%rowtype;
  the_phone text := payload ->> 'phone';
  asked_by text := payload ->> 'who';
  how_many integer;
  wished date;
  total integer;
  reference text;
begin
  -- Here, not above: only what fails in the body is a bad request.
  how_many := (payload ->> 'people')::integer;
  wished := (nullif(payload ->> 'day', ''))::date;
  select * into c from public.course x
  where x.id = (payload ->> 'course')::uuid;
  if not found or not c.published then
    raise exception 'booking-closed' using errcode = 'P0001';
  end if;
  if how_many is null or how_many < 1 or the_phone is null
     or asked_by is null or asked_by not in ('person', 'group')
     or how_many > (case asked_by when 'group' then 200 else 10 end)
     or (wished is not null and wished not between today and today + 183) then
    raise exception 'bad-request' using errcode = '22023';
  end if;
  -- 5 a day per phone, 300 a day for the park, as the other requests.
  if (select count(*) from public.course_request r
      where r.phone = the_phone and r.source = 'online'
        and r.created_at > now() - interval '1 day') >= 5
     or (select count(*) from public.course_request r
         where r.source = 'online'
           and r.created_at > now() - interval '1 day') >= 300 then
    raise exception 'too-many-requests' using errcode = 'P0001';
  end if;
  if nullif(payload ->> 'session', '') is not null then
    -- One at a time per date: places are counted under a lock.
    select * into s from public.course_session x
    where x.id = (payload ->> 'session')::uuid and x.course_id = c.id
    for update;
    if not found or not private.course_bookable(s) then
      raise exception 'booking-closed' using errcode = 'P0001';
    end if;
    if private.course_people(s.id) + how_many > s.capacity then
      raise exception 'full' using errcode = 'P0001';
    end if;
  end if;
  reference := private.new_reference();
  total := private.course_total(c.id, asked_by, how_many);
  insert into public.course_request (ref, course_id, session_id, who,
    organisation, name, phone, people, wish_day, slot, note, lang, source,
    total_millimes)
  values (reference, c.id, s.id, asked_by,
    case when asked_by = 'group'
      then trim(coalesce(payload ->> 'organisation', '')) else '' end,
    trim(payload ->> 'name'), the_phone, how_many,
    case when s.id is null then wished end,
    case when s.id is null then coalesce(payload ->> 'slot', 'any')
      else 'any' end,
    trim(coalesce(payload ->> 'note', '')), payload ->> 'lang', 'online',
    total);
  return jsonb_build_object(
    'ref', reference, 'people', how_many, 'totalMillimes', total);
exception
  when check_violation or not_null_violation or invalid_text_representation
    or invalid_datetime_format or datetime_field_overflow
    or numeric_value_out_of_range then
    raise exception 'bad-request' using errcode = '22023';
end;
$$;

alter table private.form_limit drop constraint form_limit_action_check;
alter table private.form_limit add constraint form_limit_action_check
  check (action in ('book', 'request', 'open-day', 'camp', 'course'));
insert into private.form_limit (action, per_10_min, per_day, per_scope)
values ('course', 10, 40, null);

create function public.request_course(payload jsonb, proof jsonb default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if jsonb_typeof(payload) is distinct from 'object' then
    raise exception 'bad-request' using errcode = '22023';
  end if;
  perform private.guard_form('course', proof, payload ->> 'course');
  return private.request_course(payload);
end;
$$;
revoke all on function public.request_course(jsonb, jsonb) from public;
grant execute on function public.request_course(jsonb, jsonb)
  to anon, authenticated;

-- The check page answers a course's reference too: which course, on what
-- day, whether it is confirmed. Never a name or a phone. The others stay as
-- they were, in the private schema.
create function private.course_status(ref text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'ref', r.ref,
    'kind', 'course',
    'title', c.title,
    'day', coalesce(s.starts_on, r.wish_day),
    'slot', r.slot,
    'time', to_char(s.starts_at, 'HH24:MI'),
    -- False: only the day they wished for.
    'dated', s.id is not null,
    'people', r.people,
    'status', case
      when r.status = 'declined' or coalesce(s.cancelled, false) then 'declined'
      when r.status = 'new' then 'new'
      when s.starts_on + s.days - 1
        < (now() at time zone 'Africa/Tunis')::date then 'done'
      else 'confirmed' end)
  from public.course_request r
  join public.course c on c.id = r.course_id
  left join public.course_session s on s.id = r.session_id
  where r.ref = course_status.ref;
$$;
alter function public.request_status(text) set schema private;
create function public.request_status(ref text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    private.request_status(request_status.ref),
    private.course_status(request_status.ref));
$$;
revoke all on function private.request_status(text)
  from public, anon, authenticated;
revoke all on function public.request_status(text) from public;
grant execute on function public.request_status(text) to anon, authenticated;

-- -------------------------------------------------------- the calendar --

-- The dates between two days, in the calendar's one shape (ADR-0051).
create function private.course_plans(from_day date, to_day date)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'type', 'course',
    'id', s.id,
    'title', coalesce(
      nullif(trim(c.title ->> 'fr'), ''),
      nullif(trim(c.title ->> 'ar'), ''),
      nullif(trim(c.title ->> 'en'), ''), ''),
    'from', s.starts_on,
    'to', s.starts_on + s.days - 1,
    'at', to_char(s.starts_at, 'HH24:MI'),
    'until', to_char(s.ends_at, 'HH24:MI'),
    'people', private.course_people(s.id),
    'cancelled', s.cancelled,
    'capacity', s.capacity,
    'group', s.kind = 'group',
    'published', s.published and c.published,
    'place', s.place,
    'instructor', s.instructor,
    'toAnswer', (
      select count(*) from public.course_request r
      where r.session_id = s.id and r.status = 'new'))), '[]'::jsonb)
  from public.course_session s
  join public.course c on c.id = s.course_id
  where s.starts_on <= to_day and s.starts_on + s.days - 1 >= from_day;
$$;

-- The calendar's one call, now with the courses for whoever may see them.
-- The rest stays as it was, in the private schema, with its checks.
alter function public.park_calendar(date, date) set schema private;
create function public.park_calendar(from_day date, to_day date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  answer jsonb := private.park_calendar(from_day, to_day);
begin
  if (select private.has_permission('courses.manage')) then
    answer := jsonb_set(answer, '{items}',
      (answer -> 'items') || private.course_plans(from_day, to_day));
  end if;
  return answer;
end;
$$;
revoke all on function private.park_calendar(date, date)
  from public, anon, authenticated;
revoke all on function public.park_calendar(date, date) from public, anon;
grant execute on function public.park_calendar(date, date) to authenticated;

-- A course's date moves like the others: not into the past, not once it has
-- begun, and it keeps its length.
create function private.move_course(item uuid, to_day date, to_time time)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  today date := (now() at time zone 'Africa/Tunis')::date;
  s public.course_session%rowtype;
  starts time;
  length interval;
begin
  if not (select private.has_permission('courses.manage')) then
    raise exception 'not-allowed' using errcode = '42501';
  end if;
  if to_day is null or to_day < today then
    raise exception 'past-day' using errcode = '22023';
  end if;
  select * into s from public.course_session x where x.id = item for update;
  if not found or s.cancelled then
    raise exception 'not-there' using errcode = 'P0001';
  end if;
  if s.starts_on < today then
    raise exception 'has-begun' using errcode = 'P0001';
  end if;
  starts := coalesce(to_time, s.starts_at);
  length := s.ends_at - s.starts_at;
  if starts >= '23:59'::time then
    raise exception 'bad-time' using errcode = '22023';
  end if;
  update public.course_session x set
    starts_on = to_day,
    starts_at = starts,
    ends_at = case
      when (starts - '00:00'::time) + length < interval '24 hours'
        then starts + length
      else '23:59'::time end
  where x.id = item;
end;
$$;
alter function public.move_planned(text, uuid, date, time) set schema private;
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
begin
  if item_type = 'course' then
    perform private.move_course(item, to_day, to_time);
  else
    perform private.move_planned(item_type, item, to_day, to_time);
  end if;
end;
$$;
revoke all on function private.move_planned(text, uuid, date, time)
  from public, anon, authenticated;
revoke all on function public.move_planned(text, uuid, date, time)
  from public, anon;
grant execute on function public.move_planned(text, uuid, date, time)
  to authenticated;

-- ------------------------------------------------------ notifications --

-- The team's phones hear about a course asked for on the website
-- (ADR-0049). A device that hears about everything goes on doing so.
alter table public.push_device drop constraint push_device_topics_check;
update public.push_device d set topics = d.topics || 'courses'::text
where d.topics @> array['requests', 'cinema', 'open-day', 'camps'];
alter table public.push_device add constraint push_device_topics_check check (
  cardinality(topics) between 1 and 5
  and topics <@ array['requests', 'cinema', 'open-day', 'camps', 'courses']
);
alter table private.push_notice drop constraint push_notice_topic_check;
alter table private.push_notice add constraint push_notice_topic_check
  check (topic in ('requests', 'cinema', 'open-day', 'camps', 'courses'));

create or replace function private.push_topic_right(topic text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case topic
    when 'camps' then 'camps.manage'
    when 'courses' then 'courses.manage'
    else 'bookings.manage' end;
$$;

create or replace function public.save_push_device(
  endpoint text,
  p256dh text,
  auth text,
  topics text[],
  lang text,
  label text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  device uuid;
begin
  if me is null or not (
    private.staff_may(me, 'bookings.manage')
    or private.staff_may(me, 'camps.manage')
    or private.staff_may(me, 'courses.manage')
  ) then
    raise exception 'not-allowed' using errcode = '42501';
  end if;
  insert into public.push_device as d
    (endpoint, p256dh, auth, user_id, topics, lang, label)
  values (
    save_push_device.endpoint, save_push_device.p256dh, save_push_device.auth,
    me, save_push_device.topics, save_push_device.lang,
    left(trim(coalesce(save_push_device.label, '')), 60)
  )
  on conflict on constraint push_device_endpoint_key do update set
    p256dh = excluded.p256dh,
    auth = excluded.auth,
    user_id = excluded.user_id,
    topics = excluded.topics,
    lang = excluded.lang,
    label = excluded.label
  returning d.id into device;
  -- Ten devices a person is plenty: the oldest beyond that go.
  delete from public.push_device d
  where d.user_id = me and d.id in (
    select x.id from public.push_device x
    where x.user_id = me and x.id <> device
    order by x.created_at desc
    offset 9
  );
  return device;
end;
$$;

create function private.tell_new_learner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.tell_team('courses', (
    select jsonb_build_object('course', c.id, 'session', new.session_id,
      'title', c.title, 'people', new.people,
      'day', coalesce(
        (select s.starts_on from public.course_session s
         where s.id = new.session_id), new.wish_day))
    from public.course c where c.id = new.course_id));
  return null;
end;
$$;
create trigger tell_team after insert on public.course_request
  for each row when (new.source = 'online')
  execute function private.tell_new_learner();

-- ------------------------------------------------------------ privacy --

-- The people who took a course go a year after it, like the others: their
-- names, their numbers and their certificates.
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
  delete from public.course_request r
  where r.created_at < now() - interval '365 days'
    and not exists (
      select 1 from public.course_session s
      where s.id = r.session_id
        and s.starts_on + s.days
          >= (now() at time zone 'Africa/Tunis')::date - 365);
$$;

revoke all on function private.course_total(uuid, text, integer),
  private.course_people(uuid), private.keep_course_request(),
  private.keep_course_person(), private.name_course_person(),
  private.course_bookable(public.course_session), private.public_courses(),
  private.request_course(jsonb), private.course_status(text),
  private.course_plans(date, date), private.move_course(uuid, date, time),
  private.tell_new_learner()
  from public, anon, authenticated;
