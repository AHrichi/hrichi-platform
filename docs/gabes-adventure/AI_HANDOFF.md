# Gabes Adventure: AI hand-off

## 0. Working branch

`claude/gabes-adventure-arch-review-3e5668`

## 1. What this is

Ops app for an adventure park in Gabès (zipline, climbing wall, archery, mini golf, movie nights). V1 is team-only; V2 adds bookings, tickets, waivers and payments. Lives in this monorepo ([ADR-0034](../adr/0034-gabes-adventure.md)), on the Greenhouse planner's shape: Angular PWA, Supabase with RLS, Cloudflare, GitHub Actions, a weather API.

## 2. Status

| Step                | State                                                               |
| ------------------- | ------------------------------------------------------------------- |
| Architecture review | Done: [`architecture-review.md`](architecture-review.md)            |
| Owner's plan file   | **None exists.** [`features.md`](features.md) is the starting scope |
| Feature list        | Agreed (priorities confirmed 2026-11-30)                            |
| Repo                | This monorepo, scope `scope:product-gabes` (ADR-0034)               |
| Scaffolding         | Done (ADR-0034 addendum): demo-first status board, schema with RLS  |

**Verified (2026-11-30):**

- vendor limits and prices against official pages;
- the zipline worked example, recomputed by [`zipline_check.py`](zipline_check.py) and pinned in `zipline.spec.ts`;
- `pnpm nx run-many -t lint test build -p product-gabes-domain product-gabes-data-access product-gabes-feature product-gabes-ops product-gabes-supabase`: green. That is 23 + 2 + 10 + 15 tests, and the app builds at 509 kB initial;
- stylelint (strict for Gabes), `pnpm check:zoneless` and `pnpm nx format:check`: green;
- the static build served on 4316: it renders in Arabic (right to left) and French, and fits a 375 px phone with no sideways scroll.

**Not verified yet:**

- service worker registration: the browser pane blocks it for every app, SerraCalc included;
- an axe or Lighthouse run on the app;
- a hosted Supabase project (none exists);
- the Arabic copy, which needs a fluent reader;
- zipline safety factor and inspection intervals (paid standards);
- pg_cron on the Free plan;
- Tunisian rules for ziplines.

## 3. How to run it

```bash
pnpm nx serve product-gabes-ops               # dev server on http://localhost:4316, demo park
pnpm nx test product-gabes-supabase            # schema and RLS against PGlite, no Docker
python docs/gabes-adventure/zipline_check.py   # the review's zipline numbers
```

## 6. Next step

Ask the owner which V1 "Must" to build next. The proposal is **feature 7, the opening and closing checklists**, because the status board's "open" depends on them:

- checklists the admin edits per activity;
- answered offline on the phone (Dexie, UUIDs, idempotent sends as in ADR-0026);
- sent through `ParkRemote.recordCheck`.

Before going live, also build:

- sign-in;
- the staff-account Edge Function;
- the Supabase adapter.

Still open with the owner:

- the ground height at the palm;
- the rope and brake details;
- whether one person can hold two zipline roles;
- the EN 15567 text.
