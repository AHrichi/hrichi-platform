-- Friends, clans, transfers, clan chat and meetings (ADR-0033, P4).

-- A friendship is stored once, under the pair in id order.
CREATE TABLE friendships (
  low_id TEXT NOT NULL REFERENCES players (id) ON DELETE CASCADE,
  high_id TEXT NOT NULL REFERENCES players (id) ON DELETE CASCADE,
  requested_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  accepted_at TEXT,
  PRIMARY KEY (low_id, high_id),
  CHECK (low_id < high_id)
);
CREATE INDEX friendships_high ON friendships (high_id);

CREATE TABLE clans (
  id TEXT PRIMARY KEY,
  tag TEXT NOT NULL,
  tag_key TEXT NOT NULL,
  name TEXT NOT NULL,
  motto TEXT NOT NULL,
  venue_id TEXT NOT NULL REFERENCES venues (id),
  recruiting INTEGER NOT NULL CHECK (recruiting IN (0, 1)),
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  disbanded_at TEXT
);
-- A tag is unique among clans that exist; a disbanded clan frees it.
CREATE UNIQUE INDEX clans_tag_live ON clans (tag_key) WHERE disbanded_at IS NULL;

-- Every stint, kept after leaving: the career history.
CREATE TABLE clan_members (
  clan_id TEXT NOT NULL REFERENCES clans (id),
  player_id TEXT NOT NULL REFERENCES players (id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('leader', 'officer', 'member', 'recruit')),
  joined_at TEXT NOT NULL,
  left_at TEXT
);
-- One clan at a time.
CREATE UNIQUE INDEX clan_members_one ON clan_members (player_id) WHERE left_at IS NULL;
CREATE INDEX clan_members_clan ON clan_members (clan_id, left_at);

CREATE TABLE clan_requests (
  id TEXT PRIMARY KEY,
  clan_id TEXT NOT NULL REFERENCES clans (id),
  player_id TEXT NOT NULL REFERENCES players (id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('request', 'invite')),
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  decided_at TEXT,
  decision TEXT CHECK (decision IN ('accepted', 'declined', 'cancelled'))
);
CREATE INDEX clan_requests_clan ON clan_requests (clan_id, decision);
CREATE INDEX clan_requests_player ON clan_requests (player_id, decision);

CREATE TABLE clan_messages (
  id TEXT PRIMARY KEY,
  clan_id TEXT NOT NULL REFERENCES clans (id),
  player_id TEXT NOT NULL REFERENCES players (id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  created_at TEXT NOT NULL,
  hidden_at TEXT
);
CREATE INDEX clan_messages_clan ON clan_messages (clan_id, created_at);
CREATE INDEX clan_messages_player ON clan_messages (player_id, created_at);

CREATE TABLE message_reports (
  message_id TEXT NOT NULL REFERENCES clan_messages (id) ON DELETE CASCADE,
  player_id TEXT NOT NULL REFERENCES players (id) ON DELETE CASCADE,
  reason TEXT NOT NULL CHECK (reason IN ('abuse', 'contact', 'spam', 'other')),
  created_at TEXT NOT NULL,
  PRIMARY KEY (message_id, player_id)
);

CREATE TABLE clan_meetings (
  id TEXT PRIMARY KEY,
  clan_id TEXT NOT NULL REFERENCES clans (id),
  title TEXT NOT NULL,
  agenda TEXT NOT NULL,
  starts_at TEXT NOT NULL,
  duration_min INTEGER NOT NULL,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX clan_meetings_clan ON clan_meetings (clan_id, starts_at);

CREATE TABLE meeting_rsvps (
  meeting_id TEXT NOT NULL REFERENCES clan_meetings (id) ON DELETE CASCADE,
  player_id TEXT NOT NULL REFERENCES players (id) ON DELETE CASCADE,
  answer TEXT NOT NULL CHECK (answer IN ('yes', 'maybe', 'no')),
  at TEXT NOT NULL,
  PRIMARY KEY (meeting_id, player_id)
);
