-- Opening and closing checklists (feature 7), written by the venue in the
-- admin panel, and the answers each checklist check carries.

create table public.checklist_item (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid not null references public.activity (id) on delete cascade,
  kind text not null check (kind in ('opening', 'closing')),
  position integer not null check (position >= 0),
  text jsonb not null check (text ? 'ar' and text ? 'fr' and text ? 'en'),
  unique (activity_id, kind, position)
);

-- The answers as they were given, item words included, so a day's sheet
-- still reads right after the list changes. Only checklist kinds carry them.
alter table public.check_event
  add column answers jsonb
    check (answers is null or jsonb_typeof(answers) = 'array'),
  add constraint check_event_answers_kind
    check (answers is null or kind in ('opening', 'closing'));

revoke all on public.checklist_item from anon, authenticated;
grant select, insert, update, delete on public.checklist_item to authenticated;

alter table public.checklist_item enable row level security;

create policy checklist_item_read on public.checklist_item
  for select to authenticated
  using ((select private.is_active_staff()));
create policy checklist_item_write on public.checklist_item
  for all to authenticated
  using ((select private.has_permission('activities.manage')))
  with check ((select private.has_permission('activities.manage')));

-- Replaces one activity's checklist of one kind in a single transaction, so
-- staff never see half a list. Runs as the caller: RLS decides who may.
create function public.save_checklist(
  target_activity uuid,
  target_kind text,
  lines jsonb
)
returns setof public.checklist_item
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if jsonb_typeof(lines) <> 'array' then
    raise exception 'lines must be an array';
  end if;
  if not (select private.has_permission('activities.manage')) then
    raise exception 'Not allowed to change checklists'
      using errcode = '42501';
  end if;
  delete from public.checklist_item
  where activity_id = target_activity and kind = target_kind;
  return query
  insert into public.checklist_item (activity_id, kind, position, text)
  select target_activity, target_kind, (line.ordinality - 1)::integer, line.value
  from jsonb_array_elements(lines) with ordinality as line
  returning *;
end;
$$;

revoke all on function public.save_checklist(uuid, text, jsonb) from public, anon;
grant execute on function public.save_checklist(uuid, text, jsonb) to authenticated;
