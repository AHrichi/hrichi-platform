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
| Scaffolding         | **Not started. Wait for the owner's go-ahead.**                     |

**Verified:** vendor limits and prices against official pages (2026-11-30); zipline worked example recomputed by [`zipline_check.py`](zipline_check.py).

**Not verified yet:** the plan's own numbers and wording (file not available); zipline safety factor and inspection intervals (paid standards); pg_cron on the Free plan; Open-Meteo's current price; Tunisian rules for ziplines.

## 6. Next step

The owner's answers are recorded (review §6, features §7, ADR-0034). Still open, none of them blocking a demo-first scaffold:

- how much lower the ground is at the palm, and the rope and brake details (site survey, engineer);
- whether one person can hold two zipline roles;
- the EN 15567 text, for the inspection intervals.

Next: ask the owner for the go-ahead to scaffold the projects listed in ADR-0034, starting with a demo-first `product-gabes-ops`. Don't scaffold without it.
