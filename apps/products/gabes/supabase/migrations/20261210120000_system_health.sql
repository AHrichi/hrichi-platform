-- The system health page (feature 22): the database's size, the files in
-- storage, and the last backup, for staff.manage (the owner). Compared in
-- the app with the free plans' limits.

create function public.system_health()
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
      ) end
  );
end;
$$;

revoke all on function public.system_health() from public, anon;
grant execute on function public.system_health() to authenticated;
