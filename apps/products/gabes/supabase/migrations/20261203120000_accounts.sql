-- Accounts for going live (ADR-0035): staff sign in with a name, not an
-- email, and the app asks the database who they are and what they may do.

-- What the person types to sign in. Auth stores it as
-- <name>@staff.gabes.invalid, a domain that never receives mail.
alter table public.staff
  add column sign_in_name text unique
    check (sign_in_name ~ '^[a-z0-9][a-z0-9._-]{1,30}$');

-- The signed-in person, if they are active staff, with their permissions.
-- The app shows and hides screens from this; the policies still decide.
create function public.whoami()
returns table (
  staff_id uuid,
  full_name text,
  role_id text,
  permissions text[]
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    s.user_id,
    s.full_name,
    s.role_id,
    coalesce(
      array_agg(rp.permission::text order by rp.permission)
        filter (where rp.permission is not null),
      '{}'
    )
  from public.staff s
  left join public.role_permission rp on rp.role_id = s.role_id
  where s.user_id = (select auth.uid()) and s.active
  group by s.user_id, s.full_name, s.role_id;
$$;

revoke all on function public.whoami() from public, anon;
grant execute on function public.whoami() to authenticated;
