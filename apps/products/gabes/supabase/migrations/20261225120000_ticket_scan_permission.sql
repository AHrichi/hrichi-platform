-- Scanning movie tickets at the gate (ADR-0045): `tickets.scan` lets a
-- person at the door check tickets and let people in, without managing the
-- nights or reading every booking. On its own: Postgres can't use a new
-- enum value in the transaction that adds it.

alter type public.app_permission add value if not exists 'tickets.scan';
