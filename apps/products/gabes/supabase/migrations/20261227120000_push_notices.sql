-- Notices on the team's phones when a visitor asks or books (feature 17
-- for bookings, ADR-0049): a booking request, movie seats booked on the
-- website, an open-day sign-up, and (from the camping migration) a camp.
--
--   the visitor's form ─▶ insert ─▶ trigger: a row in private.push_notice
--                                  and a nudge to the `notices` function
--   `notices` ─▶ claims the rows, encrypts one message per device, sends
--                it to the phone's push service, reports back
--
-- A booking never waits for this and never fails because of it: the nudge
-- goes out after the booking is stored (pg_net), and any error here is
-- swallowed. What waits is sent with the next nudge, and dropped after 12
-- hours: a notice that late is news to nobody.
--
-- No visitor's name or phone is in a notice: it shows on a locked screen.
-- The keys that sign the notices are made by the function on first use and
-- kept in the private schema, which the API can't reach: there is nothing
-- to copy into a settings page.

-- Supabase has pg_net; the tests' Postgres (PGlite) brings a stand-in.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_net') then
    create extension if not exists pg_net with schema extensions;
  end if;
end;
$$;

-- ------------------------------------------------------------ devices --

-- The address must be a browser's push service, so the function can't be
-- pointed at anything else.
create function private.push_host_ok(endpoint text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select endpoint ~ ('^https://('
    || 'fcm\.googleapis\.com'
    || '|([a-z0-9-]+\.)*push\.services\.mozilla\.com'
    || '|([a-z0-9-]+\.)*push\.apple\.com'
    || '|([a-z0-9-]+\.)*notify\.windows\.com'
    || ')/');
$$;

create table public.push_device (
  id uuid primary key default gen_random_uuid(),
  endpoint text not null unique
    check (length(endpoint) <= 1000 and private.push_host_ok(endpoint)),
  p256dh text not null check (p256dh ~ '^[A-Za-z0-9_-]{80,100}$'),
  auth text not null check (auth ~ '^[A-Za-z0-9_-]{16,40}$'),
  user_id uuid not null references public.staff (user_id) on delete cascade,
  -- What this device is told about; at least one, or it would be off.
  topics text[] not null check (
    cardinality(topics) between 1 and 4
    and topics <@ array['requests', 'cinema', 'open-day', 'camps']
  ),
  lang text not null check (lang in ('ar', 'fr', 'en')),
  -- "Chrome, Android": so someone recognises their own devices.
  label text not null default '' check (length(label) <= 60),
  created_at timestamptz not null default now(),
  -- The last notice its push service accepted.
  sent_at timestamptz
);
create index push_device_user_idx on public.push_device (user_id);

-- Someone sees and removes their own devices, never the sending keys.
revoke all on public.push_device from anon, authenticated;
grant select (id, endpoint, topics, lang, label, created_at, sent_at, user_id)
  on public.push_device to authenticated;
grant delete on public.push_device to authenticated;
grant select on public.push_device to service_role;
alter table public.push_device enable row level security;
create policy push_device_read on public.push_device
  for select to authenticated
  using (user_id = (select auth.uid()));
create policy push_device_delete on public.push_device
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- What a topic is about decides who may hear of it: the same right that
-- opens the page behind it. As text: `camps.manage` comes later.
create function private.push_topic_right(topic text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case topic when 'camps' then 'camps.manage' else 'bookings.manage' end;
$$;

create function private.staff_may(person uuid, permission text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.staff s
    join public.role_permission rp on rp.role_id = s.role_id
    where s.user_id = person and s.active
      and rp.permission::text = staff_may.permission
  );
$$;

-- Turns notices on for a device, or changes what it is told. A device
-- belongs to whoever turned it on last: a shared phone follows its user.
create function public.save_push_device(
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

revoke all on function
  public.save_push_device(text, text, text, text[], text, text)
  from public, anon;
grant execute on function
  public.save_push_device(text, text, text, text[], text, text)
  to authenticated;

-- ------------------------------------------------------------ sending --

-- One row. `token` is how the function knows the nudge is ours; the keys
-- sign the messages (VAPID, RFC 8292); `url` is the function's address,
-- which it writes itself on first use. No row leaves the database except
-- to the function.
create table private.push_setup (
  id boolean primary key default true check (id),
  token text not null default encode(extensions.gen_random_bytes(32), 'hex'),
  url text check (url is null or url ~ '^https?://'),
  public_key text,
  private_key text,
  check ((public_key is null) = (private_key is null))
);
insert into private.push_setup default values;

-- What waits to be sent: facts, not words (each device has its language).
create table private.push_notice (
  id bigint generated always as identity primary key,
  topic text not null
    check (topic in ('requests', 'cinema', 'open-day', 'camps')),
  facts jsonb not null,
  created_at timestamptz not null default now(),
  claimed_at timestamptz,
  tries integer not null default 0
);
revoke all on private.push_setup, private.push_notice
  from public, anon, authenticated;

-- Asks the function to send what waits. pg_net sends it after this
-- transaction commits, so it never sees a booking that was rolled back.
create function private.nudge_notices()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  setup private.push_setup%rowtype;
begin
  select * into setup from private.push_setup;
  if setup.url is null then
    return;
  end if;
  perform net.http_post(
    url := setup.url,
    body := '{}'::jsonb,
    headers := jsonb_build_object(
      'Content-Type', 'application/json', 'x-notice-token', setup.token),
    timeout_milliseconds := 10000
  );
end;
$$;

-- A notice for whoever wants this topic. Never raises: a booking must not
-- fail because a phone couldn't be told about it.
create function private.tell_team(topic text, facts jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.push_device d where tell_team.topic = any (d.topics)
  ) then
    return;
  end if;
  insert into private.push_notice (topic, facts)
  values (tell_team.topic, tell_team.facts);
  perform private.nudge_notices();
exception when others then
  raise warning 'tell_team(%): %', tell_team.topic, sqlerrm;
end;
$$;

create function private.tell_new_request()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.tell_team('requests', jsonb_build_object(
    'kind', new.kind, 'day', new.day, 'slot', new.slot,
    'people', new.people, 'activities', to_jsonb(new.activities)));
  return null;
end;
$$;
create trigger tell_team after insert on public.reservation_request
  for each row execute function private.tell_new_request();

create function private.tell_new_booking()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.tell_team('cinema', (
    select jsonb_build_object(
      'title', s.title, 'startsAt', s.starts_at, 'people', new.people,
      'seats', cardinality(new.seats))
    from public.screening s where s.id = new.screening_id));
  return null;
end;
$$;
-- Chair tickets the team prints itself are no news to the team.
create trigger tell_team after insert on public.cinema_booking
  for each row when (new.source = 'online')
  execute function private.tell_new_booking();

create function private.tell_new_signup()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.tell_team('open-day', jsonb_build_object(
    'day', new.day, 'people', new.people));
  return null;
end;
$$;
create trigger tell_team after insert on public.open_day_signup
  for each row execute function private.tell_new_signup();

revoke all on function private.push_host_ok(text),
  private.push_topic_right(text), private.staff_may(uuid, text),
  private.nudge_notices(), private.tell_team(text, jsonb),
  private.tell_new_request(), private.tell_new_booking(),
  private.tell_new_signup()
  from public, anon, authenticated;

-- ------------------------------------------------ for the function only --

-- The signing keys: the ones kept, or these new ones when there are none
-- yet (two phones asking at once get the same). Also keeps the address
-- the function answers at.
create function public.push_keys(url text, public_key text, private_key text)
returns jsonb
language sql
volatile
security definer
set search_path = ''
as $$
  update private.push_setup s set
    url = push_keys.url,
    public_key = coalesce(s.public_key, push_keys.public_key),
    private_key = coalesce(s.private_key, push_keys.private_key)
  where s.id -- the one row; Supabase refuses an update without a where
  returning jsonb_build_object(
    'publicKey', s.public_key, 'privateKey', s.private_key);
$$;

-- What to send now, with who gets it: devices that want the topic and
-- whose person may still see it. One caller at a time gets a notice; a
-- caller that dies lets go after two minutes, three tries in all.
create function public.claim_notices(token text)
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
  where n.created_at < now() - interval '12 hours' or n.tries >= 3;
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
    returning n.id, n.topic, n.facts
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
        and private.staff_may(d.user_id, private.push_topic_right(m.topic))
    ), '[]'::jsonb)
  ) order by m.id), '[]'::jsonb) into waiting
  from mine m;
  return waiting;
end;
$$;

-- What came of it: notices done with, devices that took one, and devices
-- whose push service says they are gone (uninstalled, turned off).
create function public.finish_notices(
  done bigint[],
  reached uuid[],
  gone uuid[]
)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  delete from private.push_notice n where n.id = any (done);
  update public.push_device d set sent_at = now() where d.id = any (reached);
  delete from public.push_device d where d.id = any (gone);
$$;

revoke all on function public.push_keys(text, text, text),
  public.claim_notices(text), public.finish_notices(bigint[], uuid[], uuid[])
  from public, anon, authenticated;
grant execute on function public.push_keys(text, text, text),
  public.claim_notices(text), public.finish_notices(bigint[], uuid[], uuid[])
  to service_role;
