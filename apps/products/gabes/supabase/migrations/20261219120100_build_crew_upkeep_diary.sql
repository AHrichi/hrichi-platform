-- The construction module (ADR-0037): upkeep after the first load, the site
-- diary, the building crew, and a way to see two phones' edits colliding.

-- Three more event kinds.
alter table public.build_event drop constraint build_event_kind_check;

alter table public.build_event add constraint build_event_kind_check
  check (kind in (
    'item.saved', 'store.saved', 'batch.saved', 'movement.recorded',
    'element.saved', 'palm.saved', 'load.saved', 'pulltest.saved',
    'signoff.saved', 'reading.saved', 'calc.saved', 'limits.saved',
    'talk.saved', 'permit.saved', 'guide.approved', 'handover.done',
    'pour.saved', 'inspection.saved',
    'upkeep.saved', 'upkeep.done', 'diary.saved'
  ));

-- The event an edit replaced, as the phone saw it. Null for older events
-- and new records. Not a foreign key: the replaced event may not have
-- reached the server yet.
alter table public.build_event add column base uuid;

-- The crew role, and the owner keeps every permission.
insert into public.role (id, name, locked) values
  ('builder', '{"ar": "عامل البناء", "fr": "Équipe de construction", "en": "Building crew"}', false)
on conflict (id) do nothing;

insert into public.role_permission (role_id, permission) values
  ('builder', 'build.record'),
  ('owner', 'build.record')
on conflict do nothing;

-- Who may read the log: the owner and the crew.
drop policy build_event_read on public.build_event;
create policy build_event_read on public.build_event
  for select to authenticated
  using (
    (select private.has_permission('build.manage'))
    or (select private.has_permission('build.record'))
  );

-- Who may add to it: the owner anything, the crew only what they record
-- (the app's CREW_KINDS). Always as themselves.
drop policy build_event_insert on public.build_event;
create policy build_event_insert on public.build_event
  for insert to authenticated
  with check (
    recorded_by = (select auth.uid())
    and (
      (select private.has_permission('build.manage'))
      or (
        (select private.has_permission('build.record'))
        and kind in (
          'movement.recorded', 'reading.saved', 'pour.saved',
          'inspection.saved', 'upkeep.done'
        )
      )
    )
  );

-- The crew's photos go to the same private bucket.
drop policy build_photos_upload on storage.objects;
create policy build_photos_upload on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'build-photos'
    and name ~ '^[0-9a-f-]{36}\.jpg$'
    and (
      (select private.has_permission('build.manage'))
      or (select private.has_permission('build.record'))
    )
  );

drop policy build_photos_read on storage.objects;
create policy build_photos_read on storage.objects
  for select to authenticated
  using (
    bucket_id = 'build-photos'
    and (
      (select private.has_permission('build.manage'))
      or (select private.has_permission('build.record'))
    )
  );
