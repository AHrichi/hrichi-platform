-- The public website's permissions (ADR-0041): `site.manage` edits and
-- publishes what the site shows; `bookings.manage` answers visitors'
-- requests and movie bookings. On their own: Postgres can't use a new enum
-- value in the transaction that adds it.

alter type public.app_permission add value if not exists 'site.manage';
alter type public.app_permission add value if not exists 'bookings.manage';
