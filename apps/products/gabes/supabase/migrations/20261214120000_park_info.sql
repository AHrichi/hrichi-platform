-- Prices, opening hours and the park's texts (feature 6, the rest of the
-- admin panel): what staff tell visitors, and later what the public site
-- shows (feature 25). The owner edits them (activities.manage, the admin
-- panel's permission); active staff read them. Each save changes only
-- what changed, so the audit log reads as what the owner did.

-- ---------------------------------------------------------- prices --

-- Money in millimes (1 dinar = 1000 millimes): Tunisian dinars have three
-- decimals. A price is retired, never deleted: tickets and takings will
-- point at it (features 19, 26).
create table public.price (
  id uuid primary key, -- made in the app
  activity_id uuid references public.activity (id), -- null: the whole park
  name jsonb not null check (private.is_localized(name, 80)),
  amount_millimes integer not null
    check (amount_millimes between 0 and 10000000),
  position integer not null check (position between 0 and 199),
  retired boolean not null default false
);
create index price_activity_idx on public.price (activity_id);

-- ------------------------------------------------------------ hours --

-- The usual week: up to three periods a day (a closed midday in summer).
-- ISO weekdays, 1 is Monday. '24:00' closes at midnight.
create table public.opening_period (
  weekday smallint not null check (weekday between 1 and 7),
  position smallint not null check (position between 0 and 2),
  opens time not null,
  closes time not null,
  primary key (weekday, position),
  check (opens < closes)
);

-- A day that differs: closed (a holiday) or other hours (Ramadan).
create table public.opening_exception (
  day date primary key,
  closed boolean not null,
  opens time,
  closes time,
  note jsonb check (note is null or private.is_localized(note, 200)),
  check (
    (closed and opens is null and closes is null)
    or (not closed and opens is not null and closes is not null
        and opens < closes)
  )
);

-- ------------------------------------------------------------ texts --

-- `notice` shows on the board for the team; the others are for visitors.
create table public.park_text (
  key text primary key
    check (key in ('notice', 'about', 'rules', 'directions')),
  body jsonb not null check (
    private.is_localized(body, case key when 'notice' then 300 else 2000 end)
  )
);

-- ----------------------------------------------------------- access --

revoke all on public.price, public.opening_period, public.opening_exception,
  public.park_text from anon, authenticated;
grant select, insert, update, delete on public.price, public.opening_period,
  public.opening_exception, public.park_text to authenticated;

do $$
declare
  t text;
begin
  foreach t in array array[
    'price', 'opening_period', 'opening_exception', 'park_text'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy %I on public.%I for select to authenticated
       using ((select private.is_active_staff()))', t || '_read', t);
    execute format(
      'create policy %I on public.%I for all to authenticated
       using ((select private.has_permission(''activities.manage'')))
       with check ((select private.has_permission(''activities.manage'')))',
      t || '_write', t);
    execute format(
      'create trigger audit after insert or update or delete on public.%I
       for each row execute function private.audit()', t);
  end loop;
end;
$$;

-- A price is never deleted through the API.
revoke delete on public.price from authenticated;

-- The audit log names these rows by their own keys.
create or replace function private.audit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  old_row jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  new_row jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  row_data jsonb := coalesce(new_row, old_row);
  changed_before jsonb;
  changed_after jsonb;
  who uuid := auth.uid();
begin
  if tg_op = 'UPDATE' then
    select jsonb_object_agg(n.key, o.value), jsonb_object_agg(n.key, n.value)
    into changed_before, changed_after
    from jsonb_each(new_row) n
    join jsonb_each(old_row) o using (key)
    where o.value is distinct from n.value;
    if changed_after is null then
      return null; -- nothing really changed
    end if;
  end if;
  insert into public.audit_log
    (actor, actor_name, table_name, action, row_key, subject, before, after)
  values (
    who,
    (select s.full_name from public.staff s where s.user_id = who),
    tg_table_name,
    lower(tg_op),
    coalesce(
      row_data ->> 'id',
      row_data ->> 'user_id',
      case when tg_table_name = 'role_permission'
        then (row_data ->> 'role_id') || ':' || (row_data ->> 'permission') end,
      case when tg_table_name = 'opening_period'
        then (row_data ->> 'weekday') || ':' || (row_data ->> 'position') end,
      row_data ->> 'day',
      row_data ->> 'key',
      row_data ->> 'position'
    ),
    coalesce(
      row_data -> 'name',
      row_data -> 'title',
      row_data -> 'label',
      row_data -> 'full_name',
      row_data -> 'text',
      row_data -> 'staff_id',
      row_data -> 'note'
    ),
    case tg_op when 'UPDATE' then changed_before when 'DELETE' then old_row end,
    case tg_op when 'UPDATE' then changed_after when 'INSERT' then new_row end
  );
  return null;
end;
$$;

-- ------------------------------------------------------------ saves --

-- The whole price list, in order. Lines missing from it are retired.
-- Runs as the caller: RLS decides who may.
create function public.save_prices(lines jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if jsonb_typeof(lines) <> 'array' then
    raise exception 'lines must be an array';
  end if;
  if not (select private.has_permission('activities.manage')) then
    raise exception 'Not allowed to change prices' using errcode = '42501';
  end if;
  insert into public.price as p
    (id, activity_id, name, amount_millimes, position, retired)
  select
    (l.value ->> 'id')::uuid,
    nullif(l.value ->> 'activityId', '')::uuid,
    l.value -> 'name',
    (l.value ->> 'amountMillimes')::integer,
    (l.ordinality - 1)::integer,
    false
  from jsonb_array_elements(lines) with ordinality as l
  on conflict (id) do update set
    activity_id = excluded.activity_id,
    name = excluded.name,
    amount_millimes = excluded.amount_millimes,
    position = excluded.position,
    retired = false;
  update public.price
  set retired = true
  where not retired
    and id not in (
      select (l.value ->> 'id')::uuid from jsonb_array_elements(lines) l
    );
end;
$$;

-- The week's periods from the app, numbered in each day by opening time.
create function private.periods_of(periods jsonb)
returns table (weekday smallint, "position" smallint, opens time, closes time)
language sql
immutable
set search_path = ''
as $$
  select
    (p.value ->> 'weekday')::smallint,
    (row_number() over (
      partition by (p.value ->> 'weekday')::smallint
      order by (p.value ->> 'opens')::time
    ) - 1)::smallint,
    (p.value ->> 'opens')::time,
    (p.value ->> 'closes')::time
  from jsonb_array_elements(periods) p;
$$;

-- The usual week, whole; and the exceptions from today on (park time).
-- Past exceptions stay as they were: they are what happened.
create function public.save_opening_hours(periods jsonb, exceptions jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  today date := (now() at time zone 'Africa/Tunis')::date;
begin
  if jsonb_typeof(periods) <> 'array' or jsonb_typeof(exceptions) <> 'array'
  then
    raise exception 'periods and exceptions must be arrays';
  end if;
  if not (select private.has_permission('activities.manage')) then
    raise exception 'Not allowed to change opening hours'
      using errcode = '42501';
  end if;

  if exists (
    select 1 from private.periods_of(periods) a
    join private.periods_of(periods) b
      on a.weekday = b.weekday and a.position + 1 = b.position
    where b.opens < a.closes
  ) then
    raise exception 'overlapping-hours' using errcode = '23514';
  end if;

  insert into public.opening_period as o (weekday, position, opens, closes)
  select weekday, position, opens, closes from private.periods_of(periods)
  on conflict (weekday, position) do update set
    opens = excluded.opens, closes = excluded.closes;
  delete from public.opening_period o
  where not exists (
    select 1 from private.periods_of(periods) n
    where n.weekday = o.weekday and n.position = o.position
  );

  if exists (
    select 1 from jsonb_array_elements(exceptions) e
    where (e.value ->> 'day')::date < today
  ) then
    raise exception 'past-exception' using errcode = '23514';
  end if;
  insert into public.opening_exception as x (day, closed, opens, closes, note)
  select
    (e.value ->> 'day')::date,
    (e.value ->> 'closed')::boolean,
    (e.value ->> 'opens')::time,
    (e.value ->> 'closes')::time,
    case when jsonb_typeof(e.value -> 'note') = 'object'
      then e.value -> 'note' end
  from jsonb_array_elements(exceptions) e
  on conflict (day) do update set
    closed = excluded.closed,
    opens = excluded.opens,
    closes = excluded.closes,
    note = excluded.note;
  delete from public.opening_exception x
  where x.day >= today
    and x.day not in (
      select (e.value ->> 'day')::date from jsonb_array_elements(exceptions) e
    );
end;
$$;

-- The texts, as {key: {ar, fr, en}}; a key that is null or missing is
-- removed.
create function public.save_park_texts(texts jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if jsonb_typeof(texts) <> 'object' then
    raise exception 'texts must be an object';
  end if;
  if not (select private.has_permission('activities.manage')) then
    raise exception 'Not allowed to change the park''s texts'
      using errcode = '42501';
  end if;
  insert into public.park_text as t (key, body)
  select k.key, k.value
  from jsonb_each(texts) k
  where jsonb_typeof(k.value) = 'object'
  on conflict (key) do update set body = excluded.body;
  delete from public.park_text t
  where not exists (
    select 1 from jsonb_each(texts) k
    where k.key = t.key and jsonb_typeof(k.value) = 'object'
  );
end;
$$;

revoke all on function public.save_prices(jsonb),
  public.save_opening_hours(jsonb, jsonb), public.save_park_texts(jsonb)
  from public, anon;
grant execute on function public.save_prices(jsonb),
  public.save_opening_hours(jsonb, jsonb), public.save_park_texts(jsonb)
  to authenticated;
