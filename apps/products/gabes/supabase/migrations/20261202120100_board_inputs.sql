-- The status board's inputs: gust readings at the tower (feature 12) and
-- today's rota (feature 13). Clearances are check_event rows already.

-- The owner holds every permission; supervisors run the rota.
insert into public.role_permission (role_id, permission) values
  ('owner', 'rota.manage'),
  ('supervisor', 'rota.manage');

-- ------------------------------------------------------------ wind --

-- Readings are events like checks: made on the phone with their id,
-- inserted once, never edited.
create table public.wind_reading (
  id uuid primary key,
  at timestamptz not null,                         -- the phone's clock
  gust_kmh numeric not null check (gust_kmh >= 0 and gust_kmh <= 200),
  received_at timestamptz not null default now(),  -- the server's clock
  recorded_by uuid not null default auth.uid()
    references public.staff (user_id)
);
create index wind_reading_at_idx on public.wind_reading (at);
create index wind_reading_recorded_by_idx on public.wind_reading (recorded_by);

revoke all on public.wind_reading from anon, authenticated;
grant select, insert on public.wind_reading to authenticated;
alter table public.wind_reading enable row level security;

create policy wind_reading_read on public.wind_reading
  for select to authenticated
  using ((select private.is_active_staff()));
create policy wind_reading_insert on public.wind_reading
  for insert to authenticated
  with check (
    recorded_by = (select auth.uid())
    and (select private.has_permission('wind.record'))
  );

-- ------------------------------------------------------------- rota --

create table public.duty (
  id uuid primary key default gen_random_uuid(),
  day date not null,
  activity_id uuid not null references public.activity (id) on delete cascade,
  staff_id uuid not null references public.staff (user_id) on delete cascade,
  role text not null check (role in ('tower-operator', 'landing-operator',
    'rescuer', 'first-aider', 'instructor', 'host')),
  -- One person fills one post per activity (fail-safe, features.md §7).
  unique (day, activity_id, staff_id)
);
create index duty_day_idx on public.duty (day);
create index duty_staff_idx on public.duty (staff_id);

revoke all on public.duty from anon, authenticated;
grant select, insert, update, delete on public.duty to authenticated;
alter table public.duty enable row level security;

create policy duty_read on public.duty for select to authenticated
  using ((select private.is_active_staff()));
create policy duty_write on public.duty for all to authenticated
  using ((select private.has_permission('rota.manage')))
  with check ((select private.has_permission('rota.manage')));

-- Replaces one day's rota in a single transaction, so the board never
-- sees half of it. Runs as the caller: RLS decides who may.
create function public.save_rota(target_day date, lines jsonb)
returns setof public.duty
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if jsonb_typeof(lines) <> 'array' then
    raise exception 'lines must be an array';
  end if;
  if not (select private.has_permission('rota.manage')) then
    raise exception 'Not allowed to change the rota' using errcode = '42501';
  end if;
  delete from public.duty where day = target_day;
  return query
  insert into public.duty (day, activity_id, staff_id, role)
  select target_day,
         (line ->> 'activityId')::uuid,
         (line ->> 'staffId')::uuid,
         line ->> 'role'
  from jsonb_array_elements(lines) as line
  returning *;
end;
$$;

revoke all on function public.save_rota(date, jsonb) from public, anon;
grant execute on function public.save_rota(date, jsonb) to authenticated;
