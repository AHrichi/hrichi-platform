-- A permission for today's rota. On its own: Postgres can't use a new enum
-- value in the transaction that adds it.

alter type public.app_permission add value if not exists 'rota.manage';
