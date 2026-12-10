-- A permission for building the park (ADR-0037): stock, palms, cables,
-- permits. On its own: Postgres can't use a new enum value in the
-- transaction that adds it.

alter type public.app_permission add value if not exists 'build.manage';
