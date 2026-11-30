-- Staff qualifications (feature 3, EN 15567-2 §4.3: records proving staff
-- competence). A post that needs a certificate can only be given to
-- someone holding a valid one on that day.

-- Only the owner records certificates: someone who sets the rota must not
-- be able to certify themselves.
insert into public.role_permission (role_id, permission) values
  ('owner', 'qualifications.manage');

create table public.qualification (
  id uuid primary key, -- made in the app
  staff_id uuid not null references public.staff (user_id) on delete cascade,
  kind text not null check (kind in ('zipline-operator', 'rescue',
    'first-aid', 'archery-instructor', 'climbing-instructor')),
  issued_on date not null,
  -- The last valid day; null if it doesn't expire.
  valid_until date check (valid_until is null or valid_until >= issued_on),
  issuer text check (issuer is null or length(issuer) <= 120),
  reference text check (reference is null or length(reference) <= 60),
  -- Revoked or entered by mistake. Never deleted: the record stays.
  withdrawn boolean not null default false,
  recorded_at timestamptz not null default now(),
  recorded_by uuid not null default auth.uid()
    references public.staff (user_id)
);
create index qualification_staff_kind_idx on public.qualification (staff_id, kind);
create index qualification_recorded_by_idx on public.qualification (recorded_by);

revoke all on public.qualification from anon, authenticated;
grant select, insert on public.qualification to authenticated;
grant update (withdrawn) on public.qualification to authenticated;
alter table public.qualification enable row level security;

-- Staff see who is certified for what: the board and the rota need it.
create policy qualification_read on public.qualification
  for select to authenticated
  using ((select private.is_active_staff()));
create policy qualification_insert on public.qualification
  for insert to authenticated
  with check (
    recorded_by = (select auth.uid())
    and (select private.has_permission('qualifications.manage'))
    and issued_on <= (now() at time zone 'Africa/Tunis')::date
    and not withdrawn
  );
-- Withdrawing is the only change, and it can't be undone.
create policy qualification_withdraw on public.qualification
  for update to authenticated
  using (not withdrawn and (select private.has_permission('qualifications.manage')))
  with check (withdrawn and (select private.has_permission('qualifications.manage')));

-- The certificate a post needs, or null. The app's
-- `requiredQualification` is the same table; a schema test keeps them equal.
create function private.required_qualification(activity_kind text, post text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when post in ('tower-operator', 'landing-operator') then 'zipline-operator'
    when post = 'rescuer' then 'rescue'
    when post = 'first-aider' then 'first-aid'
    when post = 'instructor' then case activity_kind
      when 'archery' then 'archery-instructor'
      when 'climbing' then 'climbing-instructor'
      when 'zipline' then 'zipline-operator'
      else null end
    else null
  end
$$;

create function private.holds_qualification(person uuid, needed text, on_day date)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.qualification q
    where q.staff_id = person
      and q.kind = needed
      and not q.withdrawn
      and q.issued_on <= on_day
      and (q.valid_until is null or on_day <= q.valid_until)
  )
$$;

revoke all on function private.required_qualification(text, text) from public;
revoke all on function private.holds_qualification(uuid, text, date) from public;
grant execute on function private.required_qualification(text, text) to authenticated;
grant execute on function private.holds_qualification(uuid, text, date) to authenticated;

-- Every way onto the rota goes through this: save_rota and direct writes.
create function private.duty_needs_qualification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  needed text;
begin
  select private.required_qualification(a.kind, new.role) into needed
  from public.activity a where a.id = new.activity_id;
  if needed is not null
     and not private.holds_qualification(new.staff_id, needed, new.day) then
    raise exception 'not-qualified: % needs %', new.role, needed
      using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger duty_needs_qualification
  before insert or update on public.duty
  for each row execute function private.duty_needs_qualification();
