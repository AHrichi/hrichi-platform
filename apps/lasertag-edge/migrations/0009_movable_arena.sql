-- The removable arena (ADR-0070): drawings, the features open to players,
-- evenings, their news, and the phones that asked to hear about them.

-- The drawing a map is set up to now (JSON `ArenaPlan`); none: a plain room.
ALTER TABLE maps ADD COLUMN plan TEXT;

CREATE TABLE arena_plans (
  id TEXT PRIMARY KEY,
  venue_id TEXT NOT NULL REFERENCES venues (id),
  plan TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  updated_by TEXT NOT NULL
);
CREATE INDEX arena_plans_venue ON arena_plans (venue_id, updated_at);

CREATE TABLE venue_launch (
  venue_id TEXT PRIMARY KEY REFERENCES venues (id),
  -- JSON list of what is open to players; NULL opens everything.
  features TEXT,
  -- What the arena is dressed as until someone says otherwise.
  theme TEXT
);

CREATE TABLE events (
  id TEXT PRIMARY KEY,
  venue_id TEXT NOT NULL REFERENCES venues (id),
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  place TEXT NOT NULL,
  map_url TEXT,
  start TEXT NOT NULL,
  ends TEXT NOT NULL,
  places INTEGER NOT NULL,
  -- Per player, in the currency's smallest unit; NULL: not said.
  price INTEGER,
  theme TEXT,
  note TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('draft', 'announced', 'cancelled')),
  -- JSON `Tournament`; each save adds one to its revision.
  tournament TEXT,
  tournament_rev INTEGER NOT NULL DEFAULT 0,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX events_venue ON events (venue_id, ends);

CREATE TABLE event_going (
  event_id TEXT NOT NULL REFERENCES events (id),
  player_id TEXT NOT NULL REFERENCES players (id),
  at TEXT NOT NULL,
  PRIMARY KEY (event_id, player_id)
);
CREATE INDEX event_going_player ON event_going (player_id);

-- Players who asked to hear about the next events.
CREATE TABLE venue_followers (
  venue_id TEXT NOT NULL REFERENCES venues (id),
  player_id TEXT NOT NULL REFERENCES players (id),
  at TEXT NOT NULL,
  PRIMARY KEY (venue_id, player_id)
);
CREATE INDEX venue_followers_player ON venue_followers (player_id);

CREATE TABLE event_news (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL REFERENCES events (id),
  kind TEXT NOT NULL,
  text TEXT NOT NULL,
  at TEXT NOT NULL,
  sent_by TEXT NOT NULL,
  -- Inbox lines written, then phones: a few at a time, after `last_phone`.
  people INTEGER NOT NULL,
  last_phone TEXT NOT NULL DEFAULT '',
  phones INTEGER NOT NULL DEFAULT 0,
  missed INTEGER NOT NULL DEFAULT 0,
  done INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX event_news_event ON event_news (event_id, at);
-- An event is announced once, whoever presses first.
CREATE UNIQUE INDEX event_news_once ON event_news (event_id) WHERE kind = 'announced';

-- A phone or browser that receives news (Web Push). Its address is a
-- secret of the device: used to send, never shown, dropped when it's off.
CREATE TABLE phones (
  endpoint TEXT PRIMARY KEY,
  player_id TEXT NOT NULL REFERENCES players (id),
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  at TEXT NOT NULL
);
CREATE INDEX phones_player ON phones (player_id);
