-- The first venue's twelve kits were an example, marked ready before anyone
-- had built one. `built` says which kits exist (ADR-0070). It is a column of
-- its own: SQLite can't change the CHECK on `status` without making the
-- table again, and the check-ins point to it.
ALTER TABLE gear ADD COLUMN built INTEGER NOT NULL DEFAULT 1;

-- A kit someone already handed out or marked stays as it is.
UPDATE gear SET built = 0
WHERE id BETWEEN '00000000-0000-4000-8000-000000000101' AND '00000000-0000-4000-8000-000000000212'
  AND NOT EXISTS (SELECT 1 FROM checkins c WHERE c.vest_id IN (gear.id, gear.paired_with))
  AND NOT EXISTS (SELECT 1 FROM audit_log a WHERE a.subject_id IN (gear.id, gear.paired_with));
