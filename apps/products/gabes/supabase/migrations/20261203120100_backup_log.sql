-- Each nightly backup records itself here (architecture review §3.4), so
-- the admin can see when the last one ran without opening GitHub. The
-- backup job writes with the database's own role; staff with
-- staff.manage read it.

create table public.backup_log (
  id bigint generated always as identity primary key,
  finished_at timestamptz not null default now(),
  object_key text not null,
  size_bytes bigint not null check (size_bytes > 0)
);
create index backup_log_finished_at_idx on public.backup_log (finished_at);

revoke all on public.backup_log from anon, authenticated;
grant select on public.backup_log to authenticated;
alter table public.backup_log enable row level security;

create policy backup_log_read on public.backup_log
  for select to authenticated
  using ((select private.has_permission('staff.manage')));
