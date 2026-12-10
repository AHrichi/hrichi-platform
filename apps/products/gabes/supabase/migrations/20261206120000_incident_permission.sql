-- A permission for following up incidents. On its own: Postgres can't use
-- a new enum value in the transaction that adds it.

alter type public.app_permission add value if not exists 'incidents.manage';
