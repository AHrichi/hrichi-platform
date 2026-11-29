-- Progress (ADR-0033, P3): skill ratings, and the two numbers leaderboards
-- sum (score, tags) copied out of each line's stats JSON so boards are one
-- indexed query, not a JSON scan.

ALTER TABLE match_players ADD COLUMN score INTEGER NOT NULL DEFAULT 0;
ALTER TABLE match_players ADD COLUMN tags INTEGER NOT NULL DEFAULT 0;
-- Skill points gained or lost by a player; null for guests and bots.
ALTER TABLE match_players ADD COLUMN rating_delta INTEGER;

UPDATE match_players
SET score = COALESCE(json_extract(stats, '$.score'), 0),
    tags = COALESCE(json_extract(stats, '$.tags'), 0);

CREATE INDEX matches_venue_started ON matches (venue_id, started_at);

-- OpenSkill's mu and sigma per player and family of modes.
CREATE TABLE skills (
  player_id TEXT NOT NULL REFERENCES players (id) ON DELETE CASCADE,
  family TEXT NOT NULL CHECK (family IN ('team', 'solo')),
  mu REAL NOT NULL,
  sigma REAL NOT NULL,
  games INTEGER NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (player_id, family)
);
