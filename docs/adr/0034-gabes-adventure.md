# ADR-0034: Gabes Adventure, an ops app for an adventure park, in this monorepo

- **Status:** Accepted (where it lives). The project layout below is proposed and is confirmed when the area is scaffolded.
- **Date:** 2026-11-30

## Context

Gabes Adventure is an adventure park in Gabès: a zipline from a wooden tower to a palm tree, a climbing wall, archery, mini golf and movie nights. V1 is an app for the team (safety checks, equipment, inspections, staff, weather). V2 adds the client side (booking, movie tickets, waivers, payments). The agreed features and the reason for each are in [docs/gabes-adventure/features.md](../gabes-adventure/features.md). The review of the stack is in [docs/gabes-adventure/architecture-review.md](../gabes-adventure/architecture-review.md).

The constraints:

- it costs $0 a month to start;
- it scales by paying more, not by rewriting;
- the venue's team runs it without a developer, so everything is set in an admin panel.

The owner chose this monorepo over a new Nx workspace.

## Decision

- **A product in this monorepo**, with scope `scope:product-gabes` and slug `gabes`.
- **It follows the Greenhouse planner's shape (ADR-0026),** which already solved the same problems here: Supabase with RLS, an offline-first phone app, and demo adapters.

  | Project (proposed)          | Path                              | What it is                                                                       |
  | --------------------------- | --------------------------------- | -------------------------------------------------------------------------------- |
  | `product-gabes-domain`      | `libs/products/gabes/domain`      | Pure TypeScript rules: checklists, inspection due dates, go/no-go, zipline maths |
  | `product-gabes-data-access` | `libs/products/gabes/data-access` | Sign-in, phone database (Dexie), sync, Supabase and demo adapters                |
  | `product-gabes-feature`     | `libs/products/gabes/feature`     | Screens                                                                          |
  | `product-gabes-ops`         | `apps/products/gabes/ops`         | The team's installable PWA (V1)                                                  |
  | `product-gabes-site`        | `apps/products/gabes/site`        | The public site and booking (V2), not before V2                                  |
  | `product-gabes-supabase`    | `apps/products/gabes/supabase`    | Migrations, RLS, seed and their tests (PGlite, as in ADR-0026)                   |

- **Security in the database.** Permissions are checked by `has_permission()` reading the user's current role and `active` flag from the database. The JWT's role claim is only a hint for the UI (review §3.1).
- **Offline as in ADR-0026:** entries saved to IndexedDB first, UUIDs made on the phone, idempotent sends. Safety state ("activity open") is decided on the server from the events. An offline phone records but never authorises (review §3.2).
- **The demo comes first:** a build with no Supabase project runs on a seeded sample park.
- **Languages:** Arabic (the default for staff), French and English through `PreferencesStore` (ADR-0018). Text the owner edits in the admin panel is stored per language in the database.

## Consequences

- **This repo is public.** The venue's own data, logo, staff names and inspection reports never go in it. A real brand pack is built privately, as Greenhouse does.
- **Supabase's free plan allows 2 active projects**, and Greenhouse is waiting for one (its step G2b). Greenhouse plus Gabes uses both, so neither gets a hosted staging project. Staging runs locally until one moves to Pro.
- **Staff onboarding needs no email.** Supabase's built-in email only reaches the Supabase team's addresses. So the admin creates each staff account through an Edge Function and hands over a one-time password in person (owner's choice, 2026-11-30), as Greenhouse avoids email.
- **Backups are ours to run:** the free plan has none (review §3.4).
- **The zipline numbers in the app are planning estimates.** An engineer and a certified inspector verify the real line. Safety factors and inspection intervals are entered by the owner from the standard, never hard-coded.
- **Other answers (2026-11-30):**
  - Weather from MET Norway.
  - A domain bought in the venue's name.
  - EN 15567 as the standard.
  - The developer holds the admin role until the handover.

  All the answers are listed in review §6 and features §7.
