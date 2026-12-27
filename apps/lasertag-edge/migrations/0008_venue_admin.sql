-- Running the venue from the app (ADR-0069): the calendar and prices a
-- manager saves, and the lines of the opening list someone ticked. A venue
-- without a row runs on the placeholders in the code.

CREATE TABLE venue_settings (
  venue_id TEXT PRIMARY KEY REFERENCES venues (id),
  -- JSON: the hours, slot length, places and prices (`CalendarBody`).
  calendar TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE venue_checks (
  venue_id TEXT NOT NULL REFERENCES venues (id),
  check_id TEXT NOT NULL,
  done_at TEXT NOT NULL,
  done_by TEXT NOT NULL,
  PRIMARY KEY (venue_id, check_id)
);
