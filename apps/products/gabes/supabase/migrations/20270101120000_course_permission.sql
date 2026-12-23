-- Courses (ADR-0056): `courses.manage` sets up what the park teaches, plans
-- the dates and answers who asks. On its own: Postgres can't use a new enum
-- value in the transaction that adds it.

alter type public.app_permission add value if not exists 'courses.manage';
