-- Permissions for the equipment register and the inspection planner. On
-- their own: Postgres can't use a new enum value in the transaction that
-- adds it.

alter type public.app_permission add value if not exists 'equipment.manage';
alter type public.app_permission add value if not exists 'inspections.manage';
