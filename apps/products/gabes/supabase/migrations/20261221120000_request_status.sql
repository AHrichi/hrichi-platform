-- A visitor checks their booking request by its reference (ADR-0041,
-- the check page). It answers what the request is and where it stands:
-- never the name, the phone or the notes, so a reference read over a
-- shoulder gives nothing personal away. References are 8 characters from
-- a 31-letter alphabet (about 850 billion), so guessing one is no use.

create function public.request_status(ref text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'ref', r.ref,
    'kind', r.kind,
    'day', r.day,
    'slot', r.slot,
    'people', r.people,
    'status', r.status
  )
  from public.reservation_request r
  where r.ref = request_status.ref;
$$;

revoke all on function public.request_status(text) from public;
grant execute on function public.request_status(text) to anon, authenticated;
