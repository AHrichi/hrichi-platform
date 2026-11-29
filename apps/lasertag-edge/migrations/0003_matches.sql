-- Matches (ADR-0033, P2): the summary the venue hub computed, one line per
-- slot. Stats and heat maps are JSON, recomputable from the raw log, which
-- lives in R2 (log_key), never in rows.

CREATE TABLE matches (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES play_sessions (id),
  venue_id TEXT NOT NULL REFERENCES venues (id),
  map_id TEXT NOT NULL REFERENCES maps (id),
  mode TEXT NOT NULL CHECK (mode IN ('team-deathmatch', 'free-for-all', 'infection')),
  started_at TEXT NOT NULL,
  duration_s INTEGER NOT NULL,
  winner TEXT NOT NULL,
  simulated INTEGER NOT NULL CHECK (simulated IN (0, 1)),
  seed INTEGER NOT NULL,
  team_scores TEXT NOT NULL,
  mvp INTEGER NOT NULL,
  slot_count INTEGER NOT NULL,
  arena TEXT NOT NULL,
  log_key TEXT,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX matches_session ON matches (session_id);

CREATE TABLE match_players (
  match_id TEXT NOT NULL REFERENCES matches (id) ON DELETE CASCADE,
  slot INTEGER NOT NULL,
  -- Null for a bot, and for a guest who never claimed their games.
  wearer_kind TEXT CHECK (wearer_kind IN ('player', 'guest')),
  wearer_id TEXT,
  label TEXT NOT NULL,
  team TEXT NOT NULL,
  weapon TEXT NOT NULL,
  won INTEGER NOT NULL CHECK (won IN (0, 1)),
  stats TEXT NOT NULL,
  heatmap TEXT NOT NULL,
  PRIMARY KEY (match_id, slot)
);
CREATE INDEX match_players_wearer ON match_players (wearer_kind, wearer_id);
