-- Push notifications for staff (feature 17): an activity closed by a
-- failed check, an incident filed, inspections to plan. Web Push, free,
-- through the browsers' own push services. The database decides what is
-- sent and to whom; the push-send Edge Function only delivers.
--
-- Flow: a trigger queues a row in `notification`; another asks pg_net to
-- call push-send (address and shared secret in Vault); push-send claims
-- the queue and sends to each recipient's phones. pg_cron queues the
-- morning inspection reminder and retries anything left unsent.

-- --------------------------------------------------------- the phones --

-- One row per phone that turned notifications on: its push address and
-- keys (RFC 8291), whose phone it is, and the language to write in.
create table public.push_subscription (
  endpoint text primary key
    check (length(endpoint) <= 1000 and endpoint ~ '^https?://'),
  staff_id uuid not null references public.staff (user_id) on delete cascade,
  p256dh text not null check (p256dh ~ '^[A-Za-z0-9_-]{80,100}$'),
  auth text not null check (auth ~ '^[A-Za-z0-9_-]{16,32}$'),
  lang text not null check (lang in ('ar', 'fr', 'en')),
  created_at timestamptz not null default now(),
  last_ok_at timestamptz
);
create index push_subscription_staff_idx on public.push_subscription (staff_id);

revoke all on public.push_subscription from anon, authenticated;
grant select on public.push_subscription to authenticated;
grant select, update, delete on public.push_subscription to service_role;
alter table public.push_subscription enable row level security;

create policy push_subscription_read on public.push_subscription
  for select to authenticated using (staff_id = (select auth.uid()));

-- Turns notifications on for this phone, as the person signed in. A phone
-- belongs to whoever signed in on it last. Only the browsers' push
-- services are accepted, so nobody can point the sender elsewhere.
create function public.save_push_subscription(
  sub_endpoint text, sub_p256dh text, sub_auth text, sub_lang text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select private.is_active_staff()) then
    raise exception 'Not active staff' using errcode = '42501';
  end if;
  if sub_endpoint !~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)/' then
    raise exception 'not-a-push-service' using errcode = '22023';
  end if;
  insert into public.push_subscription as s (endpoint, staff_id, p256dh, auth, lang)
  values (sub_endpoint, auth.uid(), sub_p256dh, sub_auth, sub_lang)
  on conflict on constraint push_subscription_pkey do update set
    staff_id = excluded.staff_id,
    p256dh = excluded.p256dh,
    auth = excluded.auth,
    lang = excluded.lang;
end;
$$;

-- Turns them off for this phone (yours only).
create function public.delete_push_subscription(sub_endpoint text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.push_subscription s
  where s.endpoint = sub_endpoint
    and s.staff_id = auth.uid();
$$;

revoke all on function public.save_push_subscription(text, text, text, text),
  public.delete_push_subscription(text) from public, anon;
grant execute on function public.save_push_subscription(text, text, text, text),
  public.delete_push_subscription(text) to authenticated;

-- ---------------------------------------------------------- the queue --

create table public.notification (
  id bigint generated always as identity primary key,
  kind text not null
    check (kind in ('check-failed', 'incident-filed', 'inspections-due')),
  activity_id uuid references public.activity (id),
  data jsonb not null default '{}',
  -- Who it's for: everyone holding this permission ...
  audience public.app_permission not null,
  -- ... and these people whatever their role (on duty there today) ...
  also uuid[] not null default '{}',
  -- ... but not the one who caused it.
  skip uuid,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index notification_unsent_idx on public.notification (id)
  where sent_at is null;

revoke all on public.notification from anon, authenticated;
grant select, update, delete on public.notification to service_role;
alter table public.notification enable row level security;

-- For push-send (service role): up to 50 unsent, marked sent as claimed,
-- so two runs never send one twice. Sent ones go after 30 days.
create function public.claim_notifications()
returns setof public.notification
language sql
volatile
security definer
set search_path = ''
as $$
  with old as (
    delete from public.notification
    where sent_at < now() - interval '30 days'
  ),
  next as (
    select id from public.notification
    where sent_at is null
    order by id
    limit 50
    for update skip locked
  )
  update public.notification n
  set sent_at = now()
  from next
  where n.id = next.id
  returning n.*;
$$;

-- For push-send: the phones a notification goes to. Active staff only.
create function public.push_targets(notification_id bigint)
returns table (endpoint text, p256dh text, auth text, lang text)
language sql
stable
security definer
set search_path = ''
as $$
  select s.endpoint, s.p256dh, s.auth, s.lang
  from public.notification n
  join public.push_subscription s on s.staff_id is distinct from n.skip
  join public.staff st on st.user_id = s.staff_id and st.active
  where n.id = notification_id
    and (
      s.staff_id = any (n.also)
      or exists (
        select 1 from public.role_permission rp
        where rp.role_id = st.role_id and rp.permission = n.audience
      )
    );
$$;

revoke all on function public.claim_notifications(),
  public.push_targets(bigint) from public, anon, authenticated;
grant execute on function public.claim_notifications(),
  public.push_targets(bigint) to service_role;

-- ------------------------------------------------------ what is queued --

-- A failed check closes its activity: whoever may clear it, and the crew
-- on duty there today, hear about it.
create function private.queue_failed_check()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notification (kind, activity_id, data, audience, also, skip)
  values (
    'check-failed',
    new.activity_id,
    jsonb_build_object('checkKind', new.kind),
    'checks.clear',
    coalesce((
      select array_agg(distinct d.staff_id) from public.duty d
      where d.activity_id = new.activity_id
        and d.day = (new.at at time zone 'Africa/Tunis')::date
    ), '{}'),
    new.recorded_by
  );
  return null;
end;
$$;

create trigger queue_failed_check
  after insert on public.check_event
  for each row when (not new.passed)
  execute function private.queue_failed_check();

-- An incident report: those who follow incidents up. Only its kind and
-- place are sent; the report itself stays behind sign-in.
create function private.queue_incident()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notification (kind, activity_id, data, audience, skip)
  values (
    'incident-filed',
    new.activity_id,
    jsonb_build_object('incidentKind', new.kind),
    'incidents.manage',
    new.reported_by
  );
  return null;
end;
$$;

create trigger queue_incident
  after insert on public.incident
  for each row execute function private.queue_incident();

-- Each morning, one summary for those who plan inspections, when any is
-- overdue, failed, never done, or due within 7 days.
create function private.queue_inspection_reminder()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  today date := (now() at time zone 'Africa/Tunis')::date;
  overdue integer;
  soon integer;
begin
  with last as (
    select distinct on (p.id) p.id, p.every_days, r.done_on, r.passed
    from public.inspection_plan p
    left join public.inspection_record r on r.plan_id = p.id
    order by p.id, r.done_on desc nulls last, r.passed asc
  )
  select
    count(*) filter (where done_on is null or not passed
      or today > done_on + every_days),
    count(*) filter (where done_on is not null and passed
      and today <= done_on + every_days
      and today >= done_on + every_days - 7)
  into overdue, soon
  from last;
  if overdue + soon > 0 then
    insert into public.notification (kind, data, audience)
    values (
      'inspections-due',
      jsonb_build_object('overdue', overdue, 'soon', soon),
      'inspections.manage'
    );
  end if;
end;
$$;

-- ------------------------------------------------------ the delivery --

-- Where push-send is and the secret it expects, kept in Vault. Set once
-- per project by scripts/push-setup.mjs with the service key, so neither
-- is ever written in the repo.
create function public.set_push_hook(hook_url text, hook_secret text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if hook_url !~ '^https?://' or length(hook_secret) < 32 then
    raise exception 'bad push hook' using errcode = '22023';
  end if;
  execute 'delete from vault.secrets where name in ($1, $2)'
    using 'gabes_push_url', 'gabes_push_secret';
  execute 'select vault.create_secret($1, $2)' using hook_url, 'gabes_push_url';
  execute 'select vault.create_secret($1, $2)'
    using hook_secret, 'gabes_push_secret';
end;
$$;

revoke all on function public.set_push_hook(text, text)
  from public, anon, authenticated;
grant execute on function public.set_push_hook(text, text) to service_role;

-- Asks push-send to deliver, if this database knows where it is (Vault:
-- gabes_push_url, gabes_push_secret) and has pg_net. Never fails what
-- queued it: a check or a report matters more than its notification.
create function private.push_kick()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  url text;
  secret text;
begin
  if to_regclass('vault.decrypted_secrets') is null or not exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'net' and p.proname = 'http_post'
  ) then
    return;
  end if;
  execute 'select decrypted_secret from vault.decrypted_secrets where name = $1'
    into url using 'gabes_push_url';
  execute 'select decrypted_secret from vault.decrypted_secrets where name = $1'
    into secret using 'gabes_push_secret';
  if url is null or secret is null then
    return;
  end if;
  execute 'select net.http_post(url := $1, body := $2, headers := $3)'
    using url, '{}'::jsonb,
      jsonb_build_object('content-type', 'application/json', 'x-push-secret', secret);
exception when others then
  return;
end;
$$;

create function private.push_kick_trigger()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.push_kick();
  return null;
end;
$$;

create trigger push_kick
  after insert on public.notification
  for each statement execute function private.push_kick_trigger();

-- The schedules, where pg_cron and pg_net exist (the hosted project and
-- the local stack; not the schema tests).
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_net') then
    create extension if not exists pg_net;
  end if;
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    -- 07:00 in Gabès is 06:00 UTC all year.
    execute $cron$select cron.schedule('gabes-inspection-reminder', '0 6 * * *',
      'select private.queue_inspection_reminder()')$cron$;
    -- Anything left unsent (push-send down, no signal) is retried.
    execute $cron$select cron.schedule('gabes-push-retry', '*/10 * * * *',
      'select private.push_kick() where exists (select 1 from public.notification where sent_at is null)')$cron$;
  end if;
end;
$$;
