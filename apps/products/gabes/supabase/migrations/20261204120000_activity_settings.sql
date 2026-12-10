-- The activity editor (admin): archiving instead of deleting, and the
-- editor's rules enforced by the database too.

alter table public.activity
  -- Archived activities leave the board; their checks and readings stay.
  add column active boolean not null default true,
  -- A name in every language, not just the keys.
  add constraint activity_names_filled check (
    length(trim(name ->> 'ar')) > 0
    and length(trim(name ->> 'fr')) > 0
    and length(trim(name ->> 'en')) > 0
  ),
  -- At least one post: nobody required would mean open with nobody there.
  add constraint activity_needs_crew check (cardinality(required_crew) >= 1),
  -- The same typo guard as gust readings.
  add constraint activity_wind_limit_max check (
    wind_limit_kmh is null or wind_limit_kmh <= 200
  );
