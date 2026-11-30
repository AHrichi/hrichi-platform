# Gabes Adventure: AI hand-off

## 0. Working branch

`claude/gabes-adventure-arch-review-3e5668`

## 1. What this is

Ops app for an adventure park in Gabès (zipline, climbing wall, archery, mini golf, movie nights). V1 is team-only; V2 adds bookings, tickets, waivers and payments. Planned stack: Angular PWA in Nx, Supabase, Cloudflare Pages/R2/Worker, GitHub Actions, a weather API.

## 2. Status

| Step                | State                                                               |
| ------------------- | ------------------------------------------------------------------- |
| Architecture review | Done: [`architecture-review.md`](architecture-review.md)            |
| Owner's plan file   | **None exists.** [`features.md`](features.md) is the starting scope |
| Feature list        | Draft, waiting for the owner's comments                             |
| Scaffolding         | **Not started. Wait for the owner's go-ahead.**                     |

**Verified:** vendor limits and prices against official pages (2026-11-30); zipline worked example recomputed by [`zipline_check.py`](zipline_check.py).

**Not verified yet:** the plan's own numbers and wording (file not available); zipline safety factor and inspection intervals (paid standards); pg_cron on the Free plan; Open-Meteo's current price; Tunisian rules for ziplines.

## 6. Next step

The owner reviews [`features.md`](features.md) (priorities, and its §7 questions) and answers the review's §6 questions, especially Q2 (which repo). Then turn the agreed features and the review's recommendations into the plan. Scaffold only after the owner says go.
