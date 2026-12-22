-- Camping (ADR-0050): `camps.manage` sets up the camping site, plans camps
-- and answers who wants to come. On its own: Postgres can't use a new enum
-- value in the transaction that adds it.

alter type public.app_permission add value if not exists 'camps.manage';
