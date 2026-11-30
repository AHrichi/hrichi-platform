# Gabes Adventure: AI hand-off

## 0. Working branch

`claude/gabes-adventure-arch-review-3e5668`

## 1. What this is

Ops app for an adventure park in Gabès (zipline, climbing wall, archery, mini golf, movie nights). V1 is team-only; V2 adds bookings, tickets, waivers and payments. Lives in this monorepo ([ADR-0034](../adr/0034-gabes-adventure.md)), on the Greenhouse planner's shape: Angular PWA, Supabase with RLS, Cloudflare, GitHub Actions, a weather API.

## 2. Status

| Step                | State                                                                |
| ------------------- | -------------------------------------------------------------------- |
| Architecture review | Done: [`architecture-review.md`](architecture-review.md)             |
| Owner's plan file   | **None exists.** [`features.md`](features.md) is the starting scope  |
| Feature list        | Agreed (priorities confirmed 2026-11-30)                             |
| Repo                | This monorepo, scope `scope:product-gabes` (ADR-0034)                |
| Scaffolding         | Done (ADR-0034 addendum): demo-first status board, schema with RLS   |
| Feature 7           | Done: opening and closing checklists, offline outbox, admin editor   |
| Board inputs        | Done: gust reading (12), today's rota (13), clearing a fault         |
| Go-live code        | Done: sign-in, Staff screen, Supabase adapter, Edge Function, backup |
| Hosted project      | **Waiting on the owner** (§6)                                        |

**Verified (2026-11-30):**

- vendor limits and prices against official pages;
- the zipline worked example (`zipline_check.py`, pinned in `zipline.spec.ts`);
- lint, tests and build on the five Gabes projects: green. That is 38 domain, 16 data-access (plus 10 integration), 38 feature and 31 schema tests;
- stylelint (strict), `pnpm check:zoneless` and `pnpm nx format:check`: green;
- **on a local Supabase stack** (`supabase start`, Postgres 17), all six migrations and the seed applied cleanly, and the adapter's integration spec passed 10 of 10:
  - making an account through the Edge Function, and a name already taken;
  - one-time password sign-in;
  - an operator refused the rota and account creation;
  - checks and readings stored once;
  - a re-attributed check refused;
  - a deactivated person refused at their next request;
- **in the browser against that stack:**
  - the owner signed in and made an account on the Staff screen;
  - the new person signed in with the one-time password and had to choose their own;
  - they saw only the board, with the gust and fault buttons;
  - their fault landed in the database under their name;
- the backup script's dump, check and log steps, inside the stack's Postgres 17 container;
- earlier: the demo flows in the browser (checklists offline, gusts, rota, clearing).

**Not verified yet:**

- anything on a hosted Supabase project (none exists for Gabes);
- the backup workflow on GitHub (it needs the owner's secrets), and a full restore into a fresh project;
- service worker registration (the browser pane blocks it for every app);
- an axe or Lighthouse run;
- the Arabic copy, which needs a fluent reader;
- zipline safety factor and inspection intervals (paid standards);
- Tunisian rules for ziplines.

## 3. How to run it

```bash
pnpm nx serve product-gabes-ops                               # demo park on http://localhost:4316
npx -y supabase@3.1.0 --workdir apps/products/gabes start     # local stack (Docker)
node apps/products/gabes/supabase/scripts/local-owner.mjs     # first owner on it
pnpm nx build product-gabes-ops -c local                      # the app against it
pnpm nx test product-gabes-supabase                           # schema and RLS on PGlite
python docs/gabes-adventure/zipline_check.py                  # the review's zipline numbers
```

The schema README has the rest: accounts, backups, the integration spec.

## 6. Next step

**Going live needs the owner's steps.** An agent can't create accounts or hold the keys. In order:

1. **Supabase project.** Create the venue's project on the free plan (Greenhouse holds the other free slot), in an EU region near Tunisia. Then:
   - `npx -y supabase@3.1.0 --workdir apps/products/gabes link --project-ref <ref>`
   - `… db push` (the migrations)
   - `… functions deploy staff-accounts`
   - `… secrets set GABES_APP_ORIGINS=https://<the app's address>`
2. **Auth settings on the project:**
   - Email provider on;
   - "Allow new users to sign up" off;
   - "Confirm email" off;
   - access tokens 900 s (as `config.toml`; `supabase config push` can apply them).
3. **The first owner, by hand.** See the schema README, "Accounts".
4. **The app.** Put the project URL and publishable key in `apps/products/gabes/ops/src/environments/environment.production.ts`; an agent can do this once given them. The deploy target waits for the venue's domain (review §6, Q3).
5. **Backups:**
   - an R2 bucket, with a lifecycle rule that deletes dumps after 35 days;
   - an R2 API token for that bucket only;
   - `age-keygen` on the owner's computer: the public key goes in the variable, the private key goes in the secret and in a safe place offline;
   - set the variables and secrets listed at the top of `gabes-backup.yml`;
   - run the workflow once by hand.

After that, the next features are the remaining V1 "Must" items:

- incidents with photos (9);
- the equipment register (10);
- the inspection planner (11);
- staff qualifications (3);
- the emergency plan (14);
- movie nights (18);
- the system health page (22), which will show `backup_log`.

Still open with the owner:

- the ground height at the palm;
- the rope and brake details;
- whether one person can hold two zipline posts (today it's "no");
- the EN 15567 text.
