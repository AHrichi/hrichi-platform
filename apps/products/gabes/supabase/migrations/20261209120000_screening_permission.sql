-- A permission for planning movie nights. On its own: Postgres can't use
-- a new enum value in the transaction that adds it.

alter type public.app_permission add value if not exists 'screenings.manage';
