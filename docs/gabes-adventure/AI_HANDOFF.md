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

The owner answers the open questions (features.md §7, review §6), starting with: staff accounts without email or custom SMTP (ADR-0034), the zipline site (review Q4) and the weather choice (review Q3). Then turn the agreed features and the review's recommendations into the plan. Scaffold only after the owner says go.
