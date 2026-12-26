-- Teammates (ADR-0066): nudge someone on the team, and see who shares their
-- place on the map.
--
--   private.nudge        who nudged whom, with which words, and the answer;
--                        forgotten after a week
--   private.staff_place  the last place of whoever shares it, one row a
--                        person, gone when their time is up. No history
--
-- Both are in the private schema: the API reaches them only through the
-- functions below, and they are in neither the audit log nor the backups.
--
-- A nudge is one more topic of the notifications (ADR-0049), told to one
-- person instead of everyone with a right. Deploy the `notices` function
-- before this: the one from before doesn't know the topic.

insert into public.role_permission (role_id, permission)
select r.id, 'team.locate' from public.role r
where r.id in ('owner', 'supervisor')
on conflict do nothing;

-- ------------------------------------------------- one more topic --

alter table public.push_device drop constraint push_device_topics_check;
-- A colleague calling is for whoever they call: every phone that already
-- has notifications hears it, until its person says otherwise.
update public.push_device d set topics = d.topics || 'nudges'::text
where not d.topics @> array['nudges'];
alter table public.push_device add constraint push_device_topics_check check (
  cardinality(topics) between 1 and 6
  and topics <@ array[
    'requests', 'cinema', 'open-day', 'camps', 'courses', 'nudges']
);

alter table private.push_notice drop constraint push_notice_topic_check;
alter table private.push_notice add constraint push_notice_topic_check
  check (topic in (
    'requests', 'cinema', 'open-day', 'camps', 'courses', 'nudges'));
-- Who it is for; null: everyone with the topic's right.
alter table private.push_notice add column person uuid
  references public.staff (user_id) on delete cascade;
alter table private.push_notice add constraint push_notice_person_check
  check ((topic = 'nudges') = (person is not null));
create index push_notice_person_idx on private.push_notice (person);

create function private.active_staff(person uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.staff s where s.user_id = person and s.active
  );
$$;

-- A nudge needs no right, only to be on the team.
create function private.may_hear(person uuid, topic text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case when may_hear.topic = 'nudges'
    then private.active_staff(person)
    else private.staff_may(person, private.push_topic_right(may_hear.topic))
  end;
$$;

-- As before, for anyone on the team: at least one of the topics must be
-- theirs to hear. What they lose the right to is dropped when it is sent.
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
  if me is null or not private.active_staff(me) or not exists (
    select 1 from unnest(save_push_device.topics) t
    where private.may_hear(me, t)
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

-- As before, and a nudge goes to its person's devices only. One that
-- couldn't be sent within the hour is dropped: "come here" is no use later.
create or replace function public.claim_notices(token text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  waiting jsonb;
begin
  if claim_notices.token is distinct from
     (select s.token from private.push_setup s) then
    raise exception 'not-allowed' using errcode = '42501';
  end if;
  delete from private.push_notice n
  where n.created_at < now() - interval '12 hours' or n.tries >= 3
    or (n.topic = 'nudges' and n.created_at < now() - interval '1 hour');
  with due as (
    select n.id from private.push_notice n
    where n.claimed_at is null
      or n.claimed_at < now() - interval '2 minutes'
    order by n.id
    limit 20
    for update skip locked
  ), mine as (
    update private.push_notice n
    set claimed_at = now(), tries = n.tries + 1
    from due where n.id = due.id
    returning n.id, n.topic, n.facts, n.person
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', m.id,
    'topic', m.topic,
    'facts', m.facts,
    'devices', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', d.id, 'endpoint', d.endpoint, 'p256dh', d.p256dh,
        'auth', d.auth, 'lang', d.lang))
      from public.push_device d
      where m.topic = any (d.topics)
        and (m.person is null or d.user_id = m.person)
        and private.may_hear(d.user_id, m.topic)
    ), '[]'::jsonb)
  ) order by m.id), '[]'::jsonb) into waiting
  from mine m;
  return waiting;
end;
$$;

-- Does this person have a phone that hears nudges?
create function private.hears_nudges(person uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.push_device d
    where d.user_id = person and 'nudges' = any (d.topics)
  );
$$;

-- A notice for one person. Never raises, like tell_team: the nudge is kept
-- in the app whatever happens to the notification.
create function private.tell_person(person uuid, facts jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.hears_nudges(tell_person.person) then
    return;
  end if;
  insert into private.push_notice (topic, facts, person)
  values ('nudges', tell_person.facts, tell_person.person);
  perform private.nudge_notices();
exception when others then
  raise warning 'tell_person: %', sqlerrm;
end;
$$;

-- ---------------------------------------------------------- nudges --

create table private.nudge (
  id uuid primary key default gen_random_uuid(),
  sender uuid not null references public.staff (user_id) on delete cascade,
  target uuid not null references public.staff (user_id) on delete cascade,
  kind text not null check (kind in ('hello', 'call', 'come', 'where', 'ok')),
  at timestamptz not null default now(),
  answer text check (answer in ('ok', 'coming', 'later')),
  answered_at timestamptz,
  check (sender <> target),
  check ((answer is null) = (answered_at is null))
);
create index nudge_target_idx on private.nudge (target, at desc);
create index nudge_sender_idx on private.nudge (sender, at desc);
revoke all on private.nudge from public, anon, authenticated;

-- Nudges someone: words from a list, one every 30 seconds to the same
-- person, 40 an hour in all. `hears`: a phone of theirs will ring.
create function public.nudge_teammate(target uuid, kind text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  made private.nudge%rowtype;
begin
  if me is null or not private.active_staff(me) then
    raise exception 'not-allowed' using errcode = '42501';
  end if;
  if nudge_teammate.target = me
    or not private.active_staff(nudge_teammate.target) then
    raise exception 'no-such-teammate' using errcode = 'P0002';
  end if;
  -- Two taps at once count as two, not as one each.
  perform pg_advisory_xact_lock(hashtextextended('nudge:' || me::text, 0));
  if exists (
    select 1 from private.nudge n
    where n.sender = me and n.target = nudge_teammate.target
      and n.at > now() - interval '30 seconds'
  ) then
    raise exception 'too-soon' using errcode = 'P0001';
  end if;
  if (select count(*) from private.nudge n
      where n.sender = me and n.at > now() - interval '1 hour') >= 40 then
    raise exception 'too-many' using errcode = 'P0001';
  end if;
  delete from private.nudge n where n.at < now() - interval '7 days';
  insert into private.nudge (sender, target, kind)
  values (me, nudge_teammate.target, nudge_teammate.kind)
  returning * into made;
  perform private.tell_person(made.target, jsonb_build_object(
    'kind', made.kind, 'nudge', made.id, 'who', me,
    'from', (select s.full_name from public.staff s where s.user_id = me)));
  return jsonb_build_object(
    'id', made.id, 'at', made.at,
    'hears', private.hears_nudges(made.target));
end;
$$;

-- The last day's nudges, to me and from me, the newest first.
create function public.my_nudges()
returns table (
  id uuid,
  kind text,
  sender uuid,
  sender_name text,
  target uuid,
  target_name text,
  at timestamptz,
  answer text,
  answered_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select n.id, n.kind, n.sender, f.full_name, n.target, t.full_name, n.at,
    n.answer, n.answered_at
  from private.nudge n
  join public.staff f on f.user_id = n.sender
  join public.staff t on t.user_id = n.target
  where (select private.is_active_staff())
    and (n.target = (select auth.uid()) or n.sender = (select auth.uid()))
    and n.at > now() - interval '24 hours'
  order by n.at desc
  limit 50;
$$;

-- One answer, by the person nudged; it goes back as a notification. False
-- when it was answered already (on another phone, say).
create function public.answer_nudge(nudge uuid, answer text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  done private.nudge%rowtype;
begin
  if me is null or not private.active_staff(me) or answer_nudge.answer is null
  then
    raise exception 'not-allowed' using errcode = '42501';
  end if;
  update private.nudge n
  set answer = answer_nudge.answer, answered_at = now()
  where n.id = answer_nudge.nudge and n.target = me and n.answer is null
  returning * into done;
  if not found then
    return false;
  end if;
  perform private.tell_person(done.sender, jsonb_build_object(
    'answer', done.answer, 'nudge', done.id, 'who', me,
    'from', (select s.full_name from public.staff s where s.user_id = me)));
  return true;
end;
$$;

-- ---------------------------------------------------------- places --

create table private.staff_place (
  user_id uuid primary key references public.staff (user_id) on delete cascade,
  -- Nothing until the phone has a first position.
  lat double precision check (lat between -90 and 90),
  lon double precision check (lon between -180 and 180),
  accuracy_m real check (accuracy_m >= 0),
  at timestamptz,
  since timestamptz not null default now(),
  until timestamptz not null,
  check (num_nulls(lat, lon, accuracy_m, at) in (0, 4))
);
create index staff_place_until_idx on private.staff_place (until);
revoke all on private.staff_place from public, anon, authenticated;

create function private.forget_places()
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  delete from private.staff_place p
  where p.until <= now() or not private.active_staff(p.user_id);
$$;

-- Turned on by the person themself, for up to 12 hours. Again: from now.
create function public.share_my_place(minutes integer)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  ends timestamptz;
begin
  if me is null or not private.active_staff(me) then
    raise exception 'not-allowed' using errcode = '42501';
  end if;
  if minutes is null or minutes not between 5 and 720 then
    raise exception 'bad-time' using errcode = '22023';
  end if;
  perform private.forget_places();
  insert into private.staff_place as p (user_id, until)
  values (me, now() + make_interval(mins => minutes))
  on conflict (user_id) do update
    set until = excluded.until, since = now()
  returning p.until into ends;
  return ends;
end;
$$;

-- Where they are now. Null when it isn't shared any more (stopped on
-- another phone, or the time is up): this phone then stops too.
create function public.here_is_my_place(
  lat double precision,
  lon double precision,
  accuracy_m real
)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  ends timestamptz;
begin
  if me is null or not private.active_staff(me) then
    raise exception 'not-allowed' using errcode = '42501';
  end if;
  update private.staff_place p set
    lat = here_is_my_place.lat,
    lon = here_is_my_place.lon,
    accuracy_m = here_is_my_place.accuracy_m,
    at = now()
  where p.user_id = me and p.until > now()
  returning p.until into ends;
  return ends;
end;
$$;

create function public.stop_sharing_my_place()
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  delete from private.staff_place p where p.user_id = auth.uid();
$$;

-- The team as this person may see it: names for everyone on it; when they
-- were last on, and where they are, for `team.locate` (and oneself).
-- `sees`: who may see a place, said to whoever is about to share one.
create function public.teammates()
returns table (
  id uuid,
  full_name text,
  role_id text,
  role_name jsonb,
  -- Their role has pages in the team app: a nudge would be seen there.
  opens boolean,
  hears boolean,
  sees boolean,
  seen_at timestamptz,
  lat double precision,
  lon double precision,
  accuracy_m real,
  placed_at timestamptz,
  since timestamptz,
  until timestamptz
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  me uuid := auth.uid();
  may boolean := private.has_permission('team.locate');
begin
  if me is null or not private.active_staff(me) then
    raise exception 'not-allowed' using errcode = '42501';
  end if;
  perform private.forget_places();
  return query
  select
    s.user_id, s.full_name, s.role_id, r.name,
    private.staff_may(s.user_id, 'build.record')
      or private.staff_may(s.user_id, 'build.manage'),
    private.hears_nudges(s.user_id),
    private.staff_may(s.user_id, 'team.locate'),
    case when may or s.user_id = me then seen.seen_at end,
    p.lat, p.lon, p.accuracy_m, p.at, p.since, p.until
  from public.staff s
  join public.role r on r.id = s.role_id
  left join private.staff_seen seen on seen.user_id = s.user_id
  left join private.staff_place p
    on p.user_id = s.user_id and (may or s.user_id = me)
  where s.active
  order by s.full_name;
end;
$$;

-- As before, and it forgets the places whose time is up: every open app
-- says it every two minutes, so none stays long after.
create or replace function public.i_am_here(device text default '')
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_active_staff() then
    return;
  end if;
  perform private.forget_places();
  insert into private.staff_seen as seen (user_id, seen_at, device)
  values (auth.uid(), now(), left(coalesce(i_am_here.device, ''), 80))
  on conflict (user_id) do update
    set seen_at = excluded.seen_at, device = excluded.device
    -- Two tabs, or a quick reload: one write a minute is enough.
    where seen.seen_at < now() - interval '50 seconds'
      or seen.device is distinct from excluded.device;
end;
$$;

revoke all on function private.active_staff(uuid),
  private.may_hear(uuid, text), private.hears_nudges(uuid),
  private.tell_person(uuid, jsonb), private.forget_places()
  from public, anon, authenticated;
revoke all on function public.nudge_teammate(uuid, text), public.my_nudges(),
  public.answer_nudge(uuid, text), public.share_my_place(integer),
  public.here_is_my_place(double precision, double precision, real),
  public.stop_sharing_my_place(), public.teammates()
  from public, anon;
grant execute on function public.nudge_teammate(uuid, text),
  public.my_nudges(), public.answer_nudge(uuid, text),
  public.share_my_place(integer),
  public.here_is_my_place(double precision, double precision, real),
  public.stop_sharing_my_place(), public.teammates()
  to authenticated;
