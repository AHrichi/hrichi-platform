-- Bookings, coupons, clan fights and the inbox (ADR-0033, P5).

CREATE TABLE bookings (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL,
  venue_id TEXT NOT NULL REFERENCES venues (id),
  start TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('open', 'private')),
  package_id TEXT,
  party INTEGER NOT NULL,
  owner_id TEXT NOT NULL REFERENCES players (id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('confirmed', 'cancelled')),
  -- The price as quoted, with its coupons: paid on site.
  quote TEXT NOT NULL,
  created_at TEXT NOT NULL,
  cancelled_at TEXT,
  fight_id TEXT
);
CREATE UNIQUE INDEX bookings_code ON bookings (venue_id, code);
-- One private group per slot, enforced by the database, not only the app.
CREATE UNIQUE INDEX bookings_private ON bookings (venue_id, start)
  WHERE kind = 'private' AND status = 'confirmed';
CREATE INDEX bookings_slot ON bookings (venue_id, start, status);
CREATE INDEX bookings_owner ON bookings (owner_id, start);

CREATE TABLE booking_invites (
  booking_id TEXT NOT NULL REFERENCES bookings (id) ON DELETE CASCADE,
  player_id TEXT NOT NULL REFERENCES players (id) ON DELETE CASCADE,
  answer TEXT NOT NULL CHECK (answer IN ('invited', 'accepted', 'declined')),
  at TEXT NOT NULL,
  PRIMARY KEY (booking_id, player_id)
);
CREATE INDEX booking_invites_player ON booking_invites (player_id);

CREATE TABLE coupons (
  id TEXT PRIMARY KEY,
  venue_id TEXT NOT NULL REFERENCES venues (id),
  label TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('percent', 'amount', 'free-game', 'upgrade')),
  value INTEGER NOT NULL,
  rules TEXT NOT NULL,
  -- A hash of the code; the code itself is shown once, when made.
  code_hash TEXT NOT NULL,
  active INTEGER NOT NULL CHECK (active IN (0, 1)),
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE UNIQUE INDEX coupons_code ON coupons (venue_id, code_hash) WHERE active = 1;

CREATE TABLE coupon_redemptions (
  coupon_id TEXT NOT NULL REFERENCES coupons (id),
  booking_id TEXT NOT NULL REFERENCES bookings (id) ON DELETE CASCADE,
  player_id TEXT NOT NULL,
  at TEXT NOT NULL,
  PRIMARY KEY (coupon_id, booking_id)
);
CREATE INDEX coupon_redemptions_player ON coupon_redemptions (coupon_id, player_id);

CREATE TABLE fights (
  id TEXT PRIMARY KEY,
  venue_id TEXT NOT NULL REFERENCES venues (id),
  challenger_id TEXT NOT NULL REFERENCES clans (id),
  challenged_id TEXT NOT NULL REFERENCES clans (id),
  slots TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('proposed', 'accepted', 'declined', 'cancelled', 'played')),
  slot TEXT,
  booking_id TEXT,
  result TEXT CHECK (result IN ('challenger', 'challenged', 'draw')),
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  decided_at TEXT
);
CREATE INDEX fights_challenger ON fights (challenger_id);
CREATE INDEX fights_challenged ON fights (challenged_id);

-- The inbox: ids, handles and tags only, never text someone typed.
CREATE TABLE notices (
  id TEXT PRIMARY KEY,
  player_id TEXT NOT NULL REFERENCES players (id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  data TEXT NOT NULL,
  created_at TEXT NOT NULL,
  read_at TEXT
);
CREATE INDEX notices_player ON notices (player_id, created_at);
