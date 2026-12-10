-- The construction module (ADR-0037): one append-only log of events made
-- on the phone, each with its own id, sent when there's a network and
-- stored once. The app folds them into stock, palms, elements and the
-- rest; the server only keeps them safe and shares them between phones.

insert into public.role_permission (role_id, permission) values
  ('owner', 'build.manage');

create table public.build_event (
  id uuid primary key,
  kind text not null check (kind in (
    'item.saved', 'store.saved', 'batch.saved', 'movement.recorded',
    'element.saved', 'palm.saved', 'load.saved', 'pulltest.saved',
    'signoff.saved', 'reading.saved', 'calc.saved', 'limits.saved',
    'talk.saved', 'permit.saved', 'guide.approved', 'handover.done'
  )),
  at timestamptz not null,
  data jsonb not null check (
    jsonb_typeof(data) = 'object' and pg_column_size(data) <= 65536
  ),
  received_at timestamptz not null default now(),
  recorded_by uuid not null default auth.uid()
    references public.staff (user_id)
);
create index build_event_received_idx on public.build_event (received_at);
create index build_event_recorded_by_idx on public.build_event (recorded_by);

-- Read and add only: an event is never edited or deleted.
revoke all on public.build_event from anon, authenticated;
grant select, insert on public.build_event to authenticated;
alter table public.build_event enable row level security;

create policy build_event_read on public.build_event
  for select to authenticated
  using ((select private.has_permission('build.manage')));
create policy build_event_insert on public.build_event
  for insert to authenticated
  with check (
    recorded_by = (select auth.uid())
    and (select private.has_permission('build.manage'))
  );

-- Photos of items, deliveries, palms and elements: one JPEG each, named
-- by the id the phone gave it.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('build-photos', 'build-photos', false, 5242880, array['image/jpeg'])
on conflict (id) do nothing;

create policy build_photos_upload on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'build-photos'
    and name ~ '^[0-9a-f-]{36}\.jpg$'
    and (select private.has_permission('build.manage'))
  );
create policy build_photos_read on storage.objects
  for select to authenticated
  using (
    bucket_id = 'build-photos'
    and (select private.has_permission('build.manage'))
  );
