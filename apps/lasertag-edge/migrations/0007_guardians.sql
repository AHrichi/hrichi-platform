-- The guardian flow (ADR-0033, P6): a guardian's recorded consent for a
-- child's account. Erasing the child erases this row too.
CREATE TABLE guardian_links (
  child_id TEXT PRIMARY KEY REFERENCES players (id) ON DELETE CASCADE,
  guardian_id TEXT NOT NULL REFERENCES players (id) ON DELETE CASCADE,
  consent_version TEXT NOT NULL,
  consented_at TEXT NOT NULL
);
CREATE INDEX guardian_links_guardian ON guardian_links (guardian_id);
