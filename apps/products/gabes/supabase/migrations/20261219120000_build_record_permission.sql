-- The building crew's permission (ADR-0037): they record what they see and
-- do on site (stock movements, readings, pours, inspections, upkeep done);
-- the owner keeps `build.manage` for every decision. On its own: Postgres
-- can't use a new enum value in the transaction that adds it.

alter type public.app_permission add value if not exists 'build.record';
