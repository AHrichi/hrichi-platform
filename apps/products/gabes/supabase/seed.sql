-- A made-up park for local development, with no staff (accounts come from
-- the admin, ADR-0034). Every wind limit here is a placeholder, not advice:
-- the venue sets the real ones with its inspector.

insert into public.activity (id, kind, name, required_crew, wind_sensitive, wind_limit_kmh) values
  ('d0000000-0000-4000-8000-000000000001', 'zipline',
   '{"ar": "زيبلاين", "fr": "Tyrolienne", "en": "Zipline"}',
   '{tower-operator,landing-operator,rescuer,first-aider}', true, 30),
  ('d0000000-0000-4000-8000-000000000002', 'climbing',
   '{"ar": "جدار التسلّق", "fr": "Mur d’escalade", "en": "Climbing wall"}',
   '{instructor}', false, null),
  ('d0000000-0000-4000-8000-000000000003', 'archery',
   '{"ar": "الرماية بالقوس", "fr": "Tir à l’arc", "en": "Archery"}',
   '{instructor}', true, 25),
  ('d0000000-0000-4000-8000-000000000004', 'mini-golf',
   '{"ar": "الغولف المصغّر", "fr": "Mini-golf", "en": "Mini golf"}',
   '{host}', false, null),
  ('d0000000-0000-4000-8000-000000000005', 'cinema',
   '{"ar": "سهرة سينما", "fr": "Soirée cinéma", "en": "Movie night"}',
   '{host}', false, null);
