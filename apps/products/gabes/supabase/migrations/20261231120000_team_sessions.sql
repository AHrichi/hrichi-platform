-- Who is signed in, passwords, and the server's resources (ADR-0055).
--
-- * `i_am_here`: the app says every few minutes, while it is open, that its
--   person is there; the owner sees who is on now.
-- * `team_sessions`: for staff.manage, each person's signed-in devices (from
--   GoTrue's own sessions), when they were last seen, and whether they still
--   have a one-time password.
-- * `sign_out_staff`: ends one device's session, or all of a person's. The
--   access token they hold still works until it expires (an hour at most);
--   deactivating someone takes their rights at their next request.
-- * `note_password`: a password chosen or reset goes in the audit log (never
--   the password).
-- * `system_health` also says the biggest tables, the files per bucket, the
--   connections and a few counts.

create table private.staff_seen (
  user_id uuid primary key references public.staff (user_id) on delete cascade,
  seen_at timestamptz not null default now(),
  -- "Chrome 131 · Android", as the app words it.
  device text not null default '' check (char_length(device) <= 80)
);
revoke all on private.staff_seen from public, anon, authenticated;

create function public.i_am_here(device text default '')
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_active_staff() then
    return;
  end if;
  insert into private.staff_seen as seen (user_id, seen_at, device)
  values (auth.uid(), now(), left(coalesce(i_am_here.device, ''), 80))
  on conflict (user_id) do update
    set seen_at = excluded.seen_at, device = excluded.device
    -- Two tabs, or a quick reload: one write a minute is enough.
    where seen.seen_at < now() - interval '50 seconds'
      or seen.device is distinct from excluded.device;
end;
$$;
revoke all on function public.i_am_here(text) from public, anon;
grant execute on function public.i_am_here(text) to authenticated;

create function public.team_sessions()
returns table (
  staff_id uuid,
  seen_at timestamptz,
  seen_device text,
  last_sign_in timestamptz,
  one_time_password boolean,
  password_at timestamptz,
  password_how text,
  devices jsonb
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    s.user_id,
    seen.seen_at,
    seen.device,
    u.last_sign_in_at,
    coalesce((u.raw_user_meta_data ->> 'temporary_password')::boolean, false),
    pw.at,
    pw.how,
    coalesce((
      select jsonb_agg(jsonb_build_object(
          'id', se.id,
          'since', se.created_at,
          'last', greatest(se.updated_at, se.refreshed_at at time zone 'UTC'),
          'device', left(coalesce(se.user_agent, ''), 300),
          'mine', se.id::text = coalesce(
            nullif(current_setting('request.jwt.claims', true), '')::jsonb
              ->> 'session_id', '')
        ) order by greatest(se.updated_at, se.refreshed_at at time zone 'UTC')
          desc nulls last)
      from auth.sessions se
      where se.user_id = s.user_id
        and (se.not_after is null or se.not_after > now())
    ), '[]'::jsonb)
  from public.staff s
  left join auth.users u on u.id = s.user_id
  left join private.staff_seen seen on seen.user_id = s.user_id
  left join lateral (
    select a.at, a.after ->> 'password' as how
    from public.audit_log a
    where a.table_name = 'staff_password' and a.row_key = s.user_id::text
    order by a.id desc
    limit 1
  ) pw on true
  where (select private.has_permission('staff.manage'));
$$;
revoke all on function public.team_sessions() from public, anon;
grant execute on function public.team_sessions() to authenticated;

-- One device (`one_session`), or every device; for oneself, every device but
-- the one asking.
create function public.sign_out_staff(target uuid, one_session uuid default null)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  who uuid := auth.uid();
  mine text := nullif(current_setting('request.jwt.claims', true), '')::jsonb
    ->> 'session_id';
  ended integer;
begin
  if who is null or not (
    (target = who and private.is_active_staff())
    or private.has_permission('staff.manage')
  ) then
    raise exception 'Not allowed to sign this person out'
      using errcode = '42501';
  end if;
  if not exists (select 1 from public.staff s where s.user_id = target) then
    raise exception 'No such person' using errcode = 'P0002';
  end if;
  delete from auth.sessions se
  where se.user_id = target
    and (one_session is null or se.id = one_session)
    and (target <> who or one_session is not null
      or se.id::text is distinct from mine);
  get diagnostics ended = row_count;
  if one_session is null and target <> who then
    delete from private.staff_seen seen where seen.user_id = target;
  end if;
  insert into public.audit_log
    (actor, actor_name, table_name, action, row_key, subject, before, after)
  values (
    who,
    (select s.full_name from public.staff s where s.user_id = who),
    'staff_session',
    'delete',
    target::text,
    to_jsonb((select s.full_name from public.staff s where s.user_id = target)),
    jsonb_build_object('devices', ended, 'all', one_session is null),
    null
  );
  return ended;
end;
$$;
revoke all on function public.sign_out_staff(uuid, uuid) from public, anon;
grant execute on function public.sign_out_staff(uuid, uuid) to authenticated;

-- 'chosen': by the person themself; 'reset': a one-time password from the
-- owner (the Edge Function makes it; the app notes it here after).
create function public.note_password(target uuid, how text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  who uuid := auth.uid();
begin
  if how is null or how not in ('chosen', 'reset') then
    raise exception 'Unknown password change' using errcode = '22023';
  end if;
  if who is null
    or (how = 'chosen' and (target <> who or not private.is_active_staff()))
    or (how = 'reset' and not private.has_permission('staff.manage')) then
    raise exception 'Not allowed to note this password'
      using errcode = '42501';
  end if;
  if not exists (select 1 from public.staff s where s.user_id = target) then
    raise exception 'No such person' using errcode = 'P0002';
  end if;
  insert into public.audit_log
    (actor, actor_name, table_name, action, row_key, subject, before, after)
  values (
    who,
    (select s.full_name from public.staff s where s.user_id = who),
    'staff_password',
    'update',
    target::text,
    to_jsonb((select s.full_name from public.staff s where s.user_id = target)),
    null,
    jsonb_build_object('password', how)
  );
end;
$$;
revoke all on function public.note_password(uuid, text) from public, anon;
grant execute on function public.note_password(uuid, text) to authenticated;

-- The same as before, and more to read by: added keys only, so an older app
-- still reads it.
create or replace function public.system_health()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  last record;
begin
  if not (select private.has_permission('staff.manage')) then
    raise exception 'Not allowed to read system health'
      using errcode = '42501';
  end if;
  select finished_at, size_bytes into last
  from public.backup_log
  order by finished_at desc
  limit 1;
  return jsonb_build_object(
    'database_bytes', pg_database_size(current_database()),
    'storage_bytes', (
      select coalesce(sum((o.metadata ->> 'size')::bigint), 0)
      from storage.objects o
    ),
    'last_backup', case when last is null then null else
      jsonb_build_object(
        'finished_at', last.finished_at,
        'size_bytes', last.size_bytes
      ) end,
    'tables', coalesce((
      select jsonb_agg(t order by t.bytes desc)
      from (
        select c.relname as name,
          pg_total_relation_size(c.oid) as bytes,
          greatest(c.reltuples, 0)::bigint as rows
        from pg_catalog.pg_class c
        join pg_catalog.pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public' and c.relkind = 'r'
        order by pg_total_relation_size(c.oid) desc
        limit 12
      ) t
    ), '[]'::jsonb),
    'buckets', coalesce((
      select jsonb_agg(b order by b.bytes desc)
      from (
        select o.bucket_id as name,
          count(*) as files,
          coalesce(sum((o.metadata ->> 'size')::bigint), 0) as bytes
        from storage.objects o
        group by o.bucket_id
      ) b
    ), '[]'::jsonb),
    'connections', (
      select count(*) from pg_catalog.pg_stat_activity a
      where a.datname = current_database()
    ),
    'max_connections', current_setting('max_connections')::int,
    'counts', jsonb_build_object(
      'staff', (select count(*) from public.staff s where s.active),
      'devices', (select count(*) from auth.sessions se
        where se.not_after is null or se.not_after > now()),
      'on_now', (select count(*) from private.staff_seen seen
        where seen.seen_at > now() - interval '5 minutes'),
      'audit', (select count(*) from public.audit_log),
      'errors_week', (select count(*) from public.error_report e
        where e.at > now() - interval '7 days'),
      'push_devices', (select count(*) from public.push_device)
    ),
    'version', current_setting('server_version')
  );
end;
$$;
