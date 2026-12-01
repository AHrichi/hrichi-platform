-- Error tracking (feature 24): errors on staff phones, cleaned on the
-- phone first (no email, number, token or query string), kept in the
-- venue's own project. Any active staff member reports, as themselves;
-- the owner (staff.manage) reads them on the health page.

create table public.error_report (
  id uuid primary key, -- made on the phone
  at timestamptz not null,
  fingerprint text not null check (fingerprint ~ '^[0-9a-f]{8}$'),
  name text not null check (length(name) between 1 and 100),
  message text not null check (length(message) <= 600),
  stack text check (stack is null or length(stack) <= 3000),
  route text not null check (length(route) between 1 and 200),
  device text not null check (length(device) between 1 and 100),
  received_at timestamptz not null default now(),
  recorded_by uuid not null default auth.uid()
    references public.staff (user_id) on delete cascade
);
create index error_report_received_idx on public.error_report (received_at);
create index error_report_by_idx on public.error_report (recorded_by, received_at);

revoke all on public.error_report from anon, authenticated;
grant select, insert on public.error_report to authenticated;
alter table public.error_report enable row level security;

create policy error_report_read on public.error_report
  for select to authenticated
  using ((select private.has_permission('staff.manage')));
create policy error_report_insert on public.error_report
  for insert to authenticated
  with check (
    recorded_by = (select auth.uid())
    and (select private.is_active_staff())
  );

-- A phone stuck in a loop can't fill the database: 50 reports per person
-- per day, and reports older than 90 days are dropped as new ones come.
create function private.error_report_limits()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (
    select count(*) from public.error_report
    where recorded_by = new.recorded_by
      and received_at > now() - interval '1 day'
  ) >= 50 then
    raise exception 'too-many-reports' using errcode = '23514';
  end if;
  delete from public.error_report
  where received_at < now() - interval '90 days';
  return new;
end;
$$;

create trigger error_report_limits
  before insert on public.error_report
  for each row execute function private.error_report_limits();
