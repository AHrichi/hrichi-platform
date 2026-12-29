-- The managers' own notes about the project (ADR-0074): the money, the
-- agreements, what only they should read. The code of the app is a public
-- file, so nothing private can be written there. `rev` counts the saves:
-- two managers writing at once don't erase each other.
CREATE TABLE venue_notes (
  venue_id TEXT PRIMARY KEY REFERENCES venues (id),
  text TEXT NOT NULL,
  rev INTEGER NOT NULL,
  updated_at TEXT NOT NULL,
  updated_by TEXT NOT NULL
);
