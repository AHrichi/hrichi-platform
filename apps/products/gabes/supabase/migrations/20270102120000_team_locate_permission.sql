-- Teammates (ADR-0066): `team.locate` sees on the map the people who share
-- their place. On its own: Postgres can't use a new enum value in the
-- transaction that adds it.

alter type public.app_permission add value if not exists 'team.locate';
