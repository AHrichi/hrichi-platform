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
| Feature 7           | Done: opening and closing checklists, offline outbox, admin editor  |
| Board inputs        | Done: gust reading (12), today's rota (13), clearing a fault        |

**Verified (2026-11-30):**

- vendor limits and prices against official pages;
- the zipline worked example, recomputed by [`zipline_check.py`](zipline_check.py) and pinned in `zipline.spec.ts`;
- `pnpm nx run-many -t lint test build` on the five Gabes projects: green. That is 35 + 9 + 28 + 27 tests, and the app builds at 563 kB initial (148 kB compressed);
- stylelint (strict for Gabes), `pnpm check:zoneless` and `pnpm nx format:check`: green;
- the static build served on 4316, in the browser:
  - Arabic (right to left), French and English;
  - a 375 px phone with no sideways scroll;
  - the movie night's opening checklist answered with "No signal (demo)" on: it waited on the phone and the night stayed closed;
  - with the signal back, it was sent and the night opened;
  - the editor's inputs are all labelled, Arabic right to left;
  - a fault reported on the zipline, then cleared with a note: the zipline reopened;
  - a 41 km/h gust paused the zipline (limit 30) and archery (limit 25), each with the reason;
  - the rota shows each post with a labelled choice.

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

The board now has its inputs. Ask the owner what comes next. The proposal is **going live for one real day**, since everything so far runs on the demo park:

- sign-in, and the Edge Function that creates staff accounts (ADR-0034: no email);
- the Supabase adapter for `ParkRemote`: `today()`, `recordCheck`, `recordWind`, `saveRota`, `save_checklist()`;
- screens shown by permission: the rota for `rota.manage`, clearing for `checks.clear`, checklists for `activities.manage`;
- the backup workflow (review §3.4).

The other V1 "Must" features after that:

- incidents with photos (9);
- the equipment register (10);
- the inspection planner (11);
- staff qualifications (3);
- the emergency plan (14);
- movie nights (18);
- the system health page (22).

Still open with the owner:

- the ground height at the palm;
- the rope and brake details;
- whether one person can hold two zipline posts. Today it's "no": fail-safe, and one place to change;
- the EN 15567 text.
