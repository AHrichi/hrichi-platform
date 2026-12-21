-- Movie nights, second part (ADR-0041, 2026-12-22): tickets printed at the
-- park, one per chair, and trailers.

-- ------------------------------------------------- printed chair tickets --

-- A printed ticket is a booking like a website one, for one chair, with no
-- phone: the seat is taken the moment it is printed, so the website can't
-- sell it again, and the gate checks it by its code like any other.
alter table public.cinema_booking
  add column source text not null default 'online'
    check (source in ('online', 'printed')),
  alter column phone drop not null,
  add constraint cinema_booking_phone_needed
    check (source = 'printed' or phone is not null);

-- Prints tickets for the chairs given, one booking each. A chair already
-- taken is left out and named in `skipped`; the rest must fit the night's
-- capacity. For the bookings team, on any night not cancelled or over.
create function public.print_chair_tickets(screening uuid, seats text[])
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  show public.screening%rowtype;
  plan jsonb;
  zone jsonb;
  chair text;
  wanted text[] := '{}';
  skipped text[] := '{}';
  people integer := 0;
  price integer;
  booking uuid;
  ticket text;
  printed jsonb := '[]'::jsonb;
begin
  if not (select private.has_permission('bookings.manage')) then
    raise exception 'Not allowed to print tickets' using errcode = '42501';
  end if;
  select * into show from public.screening s
  where s.id = print_chair_tickets.screening for update;
  if not found or show.cancelled
     or show.starts_at < now() - interval '3 hours' then
    raise exception 'booking-closed' using errcode = 'P0001';
  end if;
  if seats is null or cardinality(seats) not between 1 and 300
     or (select count(distinct s) from unnest(seats) s) <> cardinality(seats) then
    raise exception 'bad-seats' using errcode = '22023';
  end if;

  plan := private.seating_of(show);
  foreach chair in array seats loop
    zone := private.seat_zone(plan, chair);
    if zone is null then
      raise exception 'bad-seats' using errcode = '22023';
    end if;
    if exists (select 1 from public.cinema_seat t
               where t.screening_id = show.id and t.seat = chair) then
      skipped := skipped || chair;
    else
      wanted := wanted || chair;
      people := people + coalesce((zone ->> 'seatsPer')::integer, 1);
    end if;
  end loop;
  if private.booked_people(show.id) + people > show.capacity then
    raise exception 'full' using errcode = 'P0001';
  end if;

  foreach chair in array wanted loop
    zone := private.seat_zone(plan, chair);
    price := case when jsonb_typeof(zone -> 'priceMillimes') = 'number'
                  then (zone ->> 'priceMillimes')::integer end;
    booking := gen_random_uuid();
    loop
      ticket := private.new_code();
      exit when not exists (select 1 from public.cinema_booking b where b.code = ticket);
    end loop;
    insert into public.cinema_booking
      (id, code, screening_id, seats, people, total_millimes, name, phone,
       lang, source)
    values (booking, ticket, show.id, array[chair],
      coalesce((zone ->> 'seatsPer')::integer, 1), price, 'Guichet', null,
      'fr', 'printed');
    insert into public.cinema_seat (screening_id, seat, booking_id)
    values (show.id, chair, booking);
    printed := printed || jsonb_build_object(
      'seat', chair, 'code', ticket, 'totalMillimes', price);
  end loop;
  return jsonb_build_object('printed', printed, 'skipped', to_jsonb(skipped));
end;
$$;

revoke all on function public.print_chair_tickets(uuid, text[]) from public, anon;
grant execute on function public.print_chair_tickets(uuid, text[]) to authenticated;

-- ------------------------------------------------------------- trailers --

-- A night's trailer: a YouTube video (its 11-character id) or a short MP4
-- in the site-video bucket. One or the other, never both.
alter table public.screening
  add column trailer_youtube text check (
    trailer_youtube is null or trailer_youtube ~ '^[A-Za-z0-9_-]{11}$'
  ),
  add column trailer_video_url text check (
    trailer_video_url is null
    or (trailer_video_url ~ '^https://' and length(trailer_video_url) <= 500)
  ),
  add constraint screening_one_trailer
    check (trailer_youtube is null or trailer_video_url is null);

-- Short trailers, MP4 only, 50 MB each (the free plan's largest upload).
-- Public, like the photos: the site plays them to anyone.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site-video', 'site-video', true, 52428800, array['video/mp4'])
on conflict (id) do nothing;

create policy site_video_upload on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'site-video'
    and (select private.has_permission('site.manage'))
  );
create policy site_video_read on storage.objects
  for select to authenticated
  using (
    bucket_id = 'site-video'
    and (select private.has_permission('site.manage'))
  );
create policy site_video_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'site-video'
    and (select private.has_permission('site.manage'))
  );

-- How much of the free plan's file storage is used, all buckets together,
-- for the owner choosing whether to upload a trailer.
create function public.site_storage_used()
returns bigint
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (select private.has_permission('site.manage')) then
    raise exception 'Not allowed to read storage use' using errcode = '42501';
  end if;
  return (
    select coalesce(sum((o.metadata ->> 'size')::bigint), 0)
    from storage.objects o
  );
end;
$$;

revoke all on function public.site_storage_used() from public, anon;
grant execute on function public.site_storage_used() to authenticated;

-- The visitors' view, now with each night's trailer.
create or replace function public.public_site()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'version', coalesce(
      (select c.version from public.site_content c where c.id = 'published'), 0),
    'content',
      (select c.body from public.site_content c where c.id = 'published'),
    'week', coalesce((
      select jsonb_agg(jsonb_build_object(
        'weekday', p.weekday,
        'opens', to_char(p.opens, 'HH24:MI'),
        'closes', case when p.closes = '24:00'::time then '24:00'
                       else to_char(p.closes, 'HH24:MI') end
      ) order by p.weekday, p.position)
      from public.opening_period p), '[]'::jsonb),
    'exceptions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'day', x.day,
        'closed', x.closed,
        'opens', to_char(x.opens, 'HH24:MI'),
        'closes', to_char(x.closes, 'HH24:MI'),
        'note', x.note
      ) order by x.day)
      from public.opening_exception x
      where x.day between (now() at time zone 'Africa/Tunis')::date
        and (now() at time zone 'Africa/Tunis')::date + 90), '[]'::jsonb),
    'prices', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id,
        'activityId', p.activity_id,
        'name', p.name,
        'amountMillimes', p.amount_millimes
      ) order by p.position)
      from public.price p where not p.retired), '[]'::jsonb),
    'screenings', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', s.id,
        'title', s.title,
        'startsAt', s.starts_at,
        'synopsis', s.synopsis,
        'posterUrl', s.poster_url,
        'trailerYoutube', s.trailer_youtube,
        'trailerVideoUrl', s.trailer_video_url,
        'seating', s.seating,
        'capacityLeft', greatest(0, s.capacity - private.booked_people(s.id)),
        'bookable', private.bookable(s)
      ) order by s.starts_at)
      from public.screening s
      where s.id in (
        select x.id from public.screening x
        where x.published and not x.cancelled
          and x.starts_at > now() - interval '3 hours'
        order by x.starts_at
        limit 20
      )), '[]'::jsonb)
  );
$$;
