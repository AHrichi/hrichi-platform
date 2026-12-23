-- Movie tickets scanned at the gate, offline first (ADR-0045, feature 28).
--
-- Before the doors open, the gate phone downloads the night's tickets
-- (`gate_night`). It checks each code against that list, with no signal
-- needed, and keeps a scan for each ticket it lets in. Scans are sent when
-- the phone can (`record_ticket_scan`), each with the id the phone made, so
-- a resend is stored once.
--
-- The first scan the server receives uses the ticket. A later scan of the
-- same ticket (two phones with no signal, or a stale list) is kept as a
-- conflict for the bookings team to look at (`scan_conflicts`), never
-- dropped: people were let in, and maybe money was taken.

-- The roles that work the door, where the venue still has them.
insert into public.role_permission (role_id, permission)
select r.id, 'tickets.scan' from public.role r
where r.id in ('owner', 'supervisor', 'operator')
on conflict do nothing;

alter table public.cinema_booking
  add column used_at timestamptz;

-- People let in with a ticket, kept on the night: the door's capacity
-- counts them with those counted in by hand, under the night's lock.
alter table public.screening
  add column ticket_entries integer not null default 0
    check (ticket_entries >= 0);

-- Only a scan changes it: the team edits a night's other fields directly.
create function private.keep_ticket_entries()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_setting('gabes.ticket_entry', true) is distinct from 'on' then
    new.ticket_entries := old.ticket_entries;
  end if;
  return new;
end;
$$;

create trigger keep_ticket_entries
  before update of ticket_entries on public.screening
  for each row execute function private.keep_ticket_entries();

create table public.ticket_scan (
  -- Made on the phone.
  id uuid primary key,
  booking_id uuid not null references public.cinema_booking (id)
    on delete cascade,
  scanned_at timestamptz not null,
  received_at timestamptz not null default now(),
  -- The phone that scanned it: two phones at one gate tell apart.
  device text not null check (length(device) between 1 and 64),
  scanned_by uuid not null references public.staff (user_id),
  -- What the phone said to collect before letting them in, in millimes.
  collected_millimes integer not null default 0
    check (collected_millimes between 0 and 10000000),
  -- `admitted`: this scan used the ticket. `duplicate`: the ticket was
  -- already used. `refused`: cancelled or expired when the scan arrived.
  outcome text not null check (outcome in ('admitted', 'duplicate', 'refused')),
  resolved_at timestamptz,
  resolved_by uuid references public.staff (user_id),
  resolution_note text
    check (resolution_note is null or length(resolution_note) <= 500)
);
create index ticket_scan_booking_idx on public.ticket_scan (booking_id);
create index ticket_scan_scanned_by_idx on public.ticket_scan (scanned_by);
create index ticket_scan_resolved_by_idx on public.ticket_scan (resolved_by);
create index ticket_scan_open_idx on public.ticket_scan (received_at)
  where outcome <> 'admitted' and resolved_at is null;

-- Read and written through the functions below only.
revoke all on public.ticket_scan from anon, authenticated;
alter table public.ticket_scan enable row level security;

-- The night as the gate phone keeps it: the film, its door, and each
-- ticket with what the gate needs to say yes or no. No phone numbers.
create function public.gate_night(screening uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  show public.screening%rowtype;
begin
  if not (select private.has_permission('tickets.scan')) then
    raise exception 'Not allowed to scan tickets' using errcode = '42501';
  end if;
  select * into show from public.screening s where s.id = gate_night.screening;
  if not found then
    raise exception 'not-found' using errcode = 'P0002';
  end if;
  -- Bookings past their time to pay are given up before the list goes out.
  perform private.release_unpaid(show.id);
  return jsonb_build_object(
    'screeningId', show.id,
    'title', show.title,
    'startsAt', show.starts_at,
    'fetchedAt', now(),
    'tickets', coalesce((
      select jsonb_agg(jsonb_build_object(
        'code', b.code,
        'seats', to_jsonb(b.seats),
        'people', b.people,
        'name', b.name,
        'status', b.status,
        'payBy', b.pay_by,
        'paid', b.paid_at is not null or b.source = 'printed',
        'totalMillimes', b.total_millimes,
        'usedAt', b.used_at
      ) order by b.code)
      from public.cinema_booking b
      where b.screening_id = show.id
    ), '[]'::jsonb)
  );
end;
$$;

-- One scan from a gate phone; what the server made of it. Resending a scan
-- it already has gives the same answer and changes nothing.
create function public.record_ticket_scan(
  scan uuid,
  code text,
  screening uuid,
  scanned_at timestamptz,
  device text,
  collected_millimes integer default 0
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.cinema_booking%rowtype;
  seen text;
  outcome text;
  -- The phone's clock, kept within reason: never ahead of the server, and
  -- a scan more than two days old is refused as a mistake.
  at timestamptz := least(record_ticket_scan.scanned_at, now());
begin
  if not (select private.has_permission('tickets.scan')) then
    raise exception 'Not allowed to scan tickets' using errcode = '42501';
  end if;
  select s.outcome into seen from public.ticket_scan s
  where s.id = record_ticket_scan.scan;
  if found then
    return seen;
  end if;
  if at < now() - interval '2 days' then
    raise exception 'scan-too-old' using errcode = '22023';
  end if;
  if device is null or length(device) not between 1 and 64 then
    raise exception 'bad-scan' using errcode = '22023';
  end if;
  -- The night first, then the booking: the door's counts take the same
  -- lock, so a ticket and a count by hand can't pass capacity together.
  perform 1 from public.screening s
  where s.id = record_ticket_scan.screening
  for update;
  select * into b from public.cinema_booking x
  where x.code = upper(record_ticket_scan.code)
    and x.screening_id = record_ticket_scan.screening
  for update;
  if not found then
    raise exception 'not-found' using errcode = 'P0002';
  end if;
  if b.status = 'used' then
    outcome := 'duplicate';
  elsif b.status in ('cancelled', 'expired') or private.lapsed(b) then
    outcome := 'refused';
  else
    outcome := 'admitted';
    update public.cinema_booking x
    set status = 'used',
        used_at = at,
        paid_at = coalesce(x.paid_at, at)
    where x.id = b.id;
    -- A ticket's chairs were sold within the capacity: it always comes in.
    perform set_config('gabes.ticket_entry', 'on', true);
    update public.screening s
    set ticket_entries = s.ticket_entries + b.people
    where s.id = b.screening_id;
    perform set_config('gabes.ticket_entry', 'off', true);
  end if;
  insert into public.ticket_scan (
    id, booking_id, scanned_at, device, scanned_by, collected_millimes,
    outcome
  ) values (
    record_ticket_scan.scan, b.id, at, record_ticket_scan.device,
    (select auth.uid()),
    greatest(0, least(coalesce(record_ticket_scan.collected_millimes, 0),
      coalesce(b.total_millimes, 0))),
    outcome
  );
  return outcome;
end;
$$;

-- Scans the bookings team should look at: a ticket let in twice, or let in
-- after it was cancelled. Each with the scan that used the ticket first.
create function public.scan_conflicts()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (select private.has_permission('bookings.manage')) then
    raise exception 'Not allowed to read scans' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', s.id,
      'outcome', s.outcome,
      'code', b.code,
      'screeningId', b.screening_id,
      'title', show.title,
      'seats', to_jsonb(b.seats),
      'people', b.people,
      'name', b.name,
      'scannedAt', s.scanned_at,
      'scannedBy', staff.full_name,
      'device', s.device,
      'collectedMillimes', s.collected_millimes,
      'firstAt', first_scan.scanned_at,
      'firstBy', first_staff.full_name,
      'firstDevice', first_scan.device
    ) order by s.received_at desc)
    from public.ticket_scan s
    join public.cinema_booking b on b.id = s.booking_id
    join public.screening show on show.id = b.screening_id
    join public.staff staff on staff.user_id = s.scanned_by
    left join public.ticket_scan first_scan
      on first_scan.booking_id = s.booking_id and first_scan.outcome = 'admitted'
    left join public.staff first_staff on first_staff.user_id = first_scan.scanned_by
    where s.outcome <> 'admitted' and s.resolved_at is null
  ), '[]'::jsonb);
end;
$$;

-- The bookings team has looked at a conflict, with what was done.
create function public.resolve_scan_conflict(scan uuid, note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select private.has_permission('bookings.manage')) then
    raise exception 'Not allowed to resolve scans' using errcode = '42501';
  end if;
  if note is not null and length(note) > 500 then
    raise exception 'bad-note' using errcode = '22023';
  end if;
  update public.ticket_scan s
  set resolved_at = now(),
      resolved_by = (select auth.uid()),
      resolution_note = nullif(trim(resolve_scan_conflict.note), '')
  where s.id = resolve_scan_conflict.scan
    and s.outcome <> 'admitted'
    and s.resolved_at is null;
  if not found then
    raise exception 'not-found' using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function public.gate_night(uuid) from public, anon;
revoke all on function public.record_ticket_scan(uuid, text, uuid, timestamptz, text, integer) from public, anon;
revoke all on function public.scan_conflicts() from public, anon;
revoke all on function public.resolve_scan_conflict(uuid, text) from public, anon;
grant execute on function public.gate_night(uuid) to authenticated;
grant execute on function public.record_ticket_scan(uuid, text, uuid, timestamptz, text, integer) to authenticated;
grant execute on function public.scan_conflicts() to authenticated;
grant execute on function public.resolve_scan_conflict(uuid, text) to authenticated;

-- The door's rule (screenings migration), now counting the people who came
-- in with a ticket: nobody comes in by hand past the capacity.
create or replace function private.door_count_allowed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  show public.screening%rowtype;
  inside integer;
begin
  select * into show from public.screening
  where id = new.screening_id
  for update;
  -- A resend of a count already stored: `on conflict do nothing` keeps it
  -- once, whatever the door says now.
  if exists (select 1 from public.door_count where id = new.id) then
    return new;
  end if;
  if show.cancelled then
    raise exception 'door-closed: cancelled' using errcode = '23514';
  end if;
  if show.licence_ref is null then
    raise exception 'door-closed: no-licence' using errcode = '23514';
  end if;
  if (show.starts_at at time zone 'Africa/Tunis')::date
     <> (now() at time zone 'Africa/Tunis')::date then
    raise exception 'door-closed: not-today' using errcode = '23514';
  end if;
  select coalesce(sum(delta), 0) + show.ticket_entries into inside
  from public.door_count where screening_id = new.screening_id;
  if new.delta = 1 and inside >= show.capacity then
    raise exception 'door-closed: full' using errcode = '23514';
  end if;
  if new.delta = -1 and inside <= 0 then
    raise exception 'door-closed: empty' using errcode = '23514';
  end if;
  return new;
end;
$$;
