-- Incident and fault reports (feature 9, EN 15567-2 §4.2 b), with photos.
--
-- A report may hold personal data (who was hurt), so it is read only by
-- the person who wrote it and by people with incidents.manage. Reports and
-- follow-ups are events: inserted once, never edited or deleted.

insert into public.role_permission (role_id, permission) values
  ('owner', 'incidents.manage'),
  ('supervisor', 'incidents.manage');

create table public.incident (
  id uuid primary key, -- made on the phone
  kind text not null check (kind in ('injury', 'near-miss', 'equipment', 'other')),
  activity_id uuid references public.activity (id),
  occurred_at timestamptz not null,
  description text not null
    check (length(trim(description)) between 1 and 4000),
  person_involved text
    check (person_involved is null or length(person_involved) <= 200),
  first_aid text check (first_aid is null or length(first_aid) <= 2000),
  emergency_called boolean not null default false,
  -- `<incident id>/<photo id>.jpg` in the incident-photos bucket.
  photos text[] not null default '{}' check (cardinality(photos) <= 4),
  received_at timestamptz not null default now(),
  reported_by uuid not null default auth.uid()
    references public.staff (user_id)
);
create index incident_occurred_at_idx on public.incident (occurred_at);
create index incident_reported_by_idx on public.incident (reported_by);
create index incident_activity_idx on public.incident (activity_id);

create table public.incident_note (
  id uuid primary key, -- made on the phone
  incident_id uuid not null references public.incident (id),
  note text not null check (length(trim(note)) between 1 and 4000),
  closes boolean not null default false,
  at timestamptz not null default now(),
  recorded_by uuid not null default auth.uid()
    references public.staff (user_id)
);
create index incident_note_incident_idx on public.incident_note (incident_id);
create index incident_note_recorded_by_idx on public.incident_note (recorded_by);

-- Who reported the incident a storage path belongs to, or null.
create function private.incident_reporter(path text) returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if path !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$' then
    return null;
  end if;
  return (
    select i.reported_by from public.incident i
    where i.id = split_part(path, '/', 1)::uuid
  );
exception
  when invalid_text_representation then
    return null;
end;
$$;
revoke all on function private.incident_reporter(text) from public;
grant execute on function private.incident_reporter(text) to authenticated;

revoke all on public.incident, public.incident_note from anon, authenticated;
grant select, insert on public.incident, public.incident_note to authenticated;

alter table public.incident enable row level security;
alter table public.incident_note enable row level security;

create policy incident_read on public.incident for select to authenticated
  using (
    (reported_by = (select auth.uid()) and (select private.is_active_staff()))
    or (select private.has_permission('incidents.manage'))
  );
-- Anyone who records checks may report, as themselves, and not in the
-- future (an hour of slack for phone clocks).
create policy incident_insert on public.incident for insert to authenticated
  with check (
    reported_by = (select auth.uid())
    and (select private.has_permission('checks.record'))
    and occurred_at <= now() + interval '1 hour'
  );

create policy incident_note_read on public.incident_note
  for select to authenticated
  using (
    (select private.has_permission('incidents.manage'))
    or exists (
      select 1 from public.incident i
      where i.id = incident_id and i.reported_by = (select auth.uid())
    )
  );
create policy incident_note_insert on public.incident_note
  for insert to authenticated
  with check (
    recorded_by = (select auth.uid())
    and (select private.has_permission('incidents.manage'))
  );

-- ---------------------------------------------------------- photos --

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('incident-photos', 'incident-photos', false, 5242880, array['image/jpeg'])
on conflict (id) do nothing;

-- The reporter uploads their report's photos, after the report itself.
create policy incident_photos_upload on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'incident-photos'
    and private.incident_reporter(name) = (select auth.uid())
    and (select private.is_active_staff())
  );
-- The same people who may read the report see its photos.
create policy incident_photos_read on storage.objects
  for select to authenticated
  using (
    bucket_id = 'incident-photos'
    and (
      (private.incident_reporter(name) = (select auth.uid())
        and (select private.is_active_staff()))
      or (select private.has_permission('incidents.manage'))
    )
  );
