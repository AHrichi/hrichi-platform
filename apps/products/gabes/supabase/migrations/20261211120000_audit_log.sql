-- The audit log (feature 23): who changed what, and when, for everything
-- that can be changed after it's written. The database writes it itself,
-- from triggers, so no path (the app, the API, a function) can skip it.
-- The event tables (checks, readings, incidents, drills, door counts) are
-- never edited and already say who and when, so they aren't repeated here.

create table public.audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  -- Null when no one was signed in: the service key (account creation by
  -- the Edge Function) or a migration.
  actor uuid,
  -- The name at the time, so the log still reads after a rename.
  actor_name text,
  table_name text not null,
  action text not null check (action in ('insert', 'update', 'delete')),
  row_key text,
  -- What the row is, to read the entry by: its name, title, label, or
  -- the person it's about.
  subject jsonb,
  -- The whole row for an insert or a delete; only what changed for an
  -- update.
  before jsonb,
  after jsonb
);
create index audit_log_at_idx on public.audit_log (at desc);
create index audit_log_table_idx on public.audit_log (table_name, at desc);

revoke all on public.audit_log from anon, authenticated;
grant select on public.audit_log to authenticated;
alter table public.audit_log enable row level security;

create policy audit_log_read on public.audit_log
  for select to authenticated
  using ((select private.has_permission('staff.manage')));

create function private.audit()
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
      row_data ->> 'position'
    ),
    coalesce(
      row_data -> 'name',
      row_data -> 'title',
      row_data -> 'label',
      row_data -> 'full_name',
      row_data -> 'text',
      row_data -> 'staff_id'
    ),
    case tg_op when 'UPDATE' then changed_before when 'DELETE' then old_row end,
    case tg_op when 'UPDATE' then changed_after when 'INSERT' then new_row end
  );
  return null;
end;
$$;

revoke all on function private.audit() from public;

do $$
declare
  t text;
begin
  foreach t in array array[
    'role', 'role_permission', 'staff', 'activity', 'checklist_item',
    'duty', 'equipment', 'inspection_plan', 'qualification',
    'emergency_section', 'emergency_contact', 'screening'
  ] loop
    execute format(
      'create trigger audit after insert or update or delete on public.%I
       for each row execute function private.audit()', t);
  end loop;
end;
$$;
