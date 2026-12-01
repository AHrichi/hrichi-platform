# Gabes Adventure: AI hand-off

## 0. Working branch

`claude/gabes-adventure-arch-review-3e5668`

## 1. What this is

Ops app for an adventure park in Gabès (zipline, climbing wall, archery, mini golf, movie nights). V1 is team-only; V2 adds bookings, tickets, waivers and payments. Lives in this monorepo ([ADR-0034](../adr/0034-gabes-adventure.md)), on the Greenhouse planner's shape: Angular PWA, Supabase with RLS, Cloudflare, GitHub Actions, a weather API.

## 2. Status

| Step                   | State                                                                                                                            |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Architecture review    | Done: [`architecture-review.md`](architecture-review.md)                                                                         |
| Owner's plan file      | **None exists.** [`features.md`](features.md) is the starting scope                                                              |
| Feature list           | Agreed (priorities confirmed 2026-11-30)                                                                                         |
| Repo                   | This monorepo, scope `scope:product-gabes` (ADR-0034)                                                                            |
| Scaffolding            | Done (ADR-0034 addendum): demo-first status board, schema with RLS                                                               |
| Feature 7              | Done: opening and closing checklists, offline outbox, admin editor                                                               |
| Board inputs           | Done: gust reading (12), today's rota (13), clearing a fault                                                                     |
| Go-live code           | Done: sign-in, Staff screen, Supabase adapter, Edge Function, backup                                                             |
| Activity editor        | Done: add, edit, archive; wind limit only from the venue                                                                         |
| Gabes look             | Done: `data-look="gabes"` from the venue's Instagram; own mark and icons                                                         |
| Equipment, inspections | Done: features 10 and 11; a blocking inspection closes its activity                                                              |
| Incidents (feature 9)  | Done: report with up to 4 private photos, offline first; log; follow-ups close it; live 2026-11-30                               |
| Qualifications (3)     | Done: certificates with expiry; a post goes only to the certified; board closes otherwise; live                                  |
| Emergency plan (14)    | Done: plan and numbers kept on the phone for no signal; owner's editor; rescue drill log; live                                   |
| Movie nights (18)      | Done: film, time, capacity, licence; door counter offline; never past capacity or without licence; live                          |
| System health (22)     | Done: last backup, database and files against free limits, this phone's queue and refusals; live                                 |
| Audit log (23)         | Done: database triggers log every change to settings, plans, rota, certificates; the owner reads it; live                        |
| Error tracking (24)    | Done: errors cleaned on the phone, sent to the venue's project, shown grouped on the health page; live                           |
| Weather forecast (12)  | Done: MET Norway's forecast behind a cached Edge Function, a week ahead, per activity; table live, **function not yet deployed** |
| Hosted project         | Created 2026-11-30: `gabes-adventure`, ref `jhnvdtigogfztcxkbldj`, Paris; migrations and function live                           |

**Verified (2026-11-30):**

- vendor limits and prices against official pages;
- the zipline worked example (`zipline_check.py`, pinned in `zipline.spec.ts`);
- lint, tests and build on the five Gabes projects: green. That is 122 domain, 22 data-access (plus 14 integration), 81 feature and 68 schema tests;
- stylelint (strict), `pnpm check:zoneless` and `pnpm nx format:check`: green;
- **on a local Supabase stack** (`supabase start`, Postgres 17), all twenty-one migrations and the seed applied cleanly, and the adapter's integration spec passed 14 of 14:
  - making an account through the Edge Function, and a name already taken;
  - one-time password sign-in;
  - an operator refused the rota and account creation;
  - checks and readings stored once;
  - a re-attributed check refused;
  - a deactivated person refused at their next request;
  - an incident report with its photo stored once, a photo read back through a signed link, an operator refused someone else's report and follow-ups;
  - a rescuer post refused without a rescue certificate, accepted with one, refused again once it was withdrawn; an operator refused recording or withdrawing one;
  - the emergency plan saved by the owner and read back by an operator, who can't save one; a drill stored once, an operator refused logging one;
  - a screening planned by the owner (an operator refused); its door count refused without a licence, stored once with one, refused past capacity; cancelling;
  - system health read by the owner and refused to an operator;
  - the audit log: the owner read who cancelled a show and its name, a page at a time and one table at a time; an operator read nothing;
  - an error report from an operator's phone stored once and read by the owner, not by the operator;
  - the forecast served to staff through `weather-forecast`, and refused (403) with only the public key;
- **in the browser against that stack:**
  - the owner signed in and made an account on the Staff screen;
  - the new person signed in with the one-time password and had to choose their own;
  - they saw only the board, with the gust and fault buttons;
  - their fault landed in the database under their name;
  - incidents: the owner reported an equipment fault at the zipline with a photo (a 3000 px PNG left the phone as a 1600 px JPEG); it reached the server with its photo, the detail page showed the photo through a signed link, a closing follow-up closed it, and the failed check that closes the activity was stored;
  - qualifications: the owner recorded a rescue certificate for a local test person; on the rota only they could be picked as rescuer, and every other name read "(no certificate)"; the rota saved; once the certificate was withdrawn, the board said "On duty without a valid certificate: Rescuer.";
  - emergency plan: the editor refused empty sections and numbers, then the owner saved a section and a number; the plan page showed the number as a tap-to-call link and the section; the phone kept a copy; a drill logged through the form appeared, newest first;
  - movie nights: a show planned for tonight without a licence had no door counter; with a licence added, two taps reached its capacity of 2, "+1 in" turned off and said it was full, and the database held 2 inside;
  - system health: the owner saw the local stack's real figures (the last backup from the backup script's run, 14 MB of database, the incident photos' size) and "Nothing waiting" for the phone;
  - audit log: a capacity changed on the Movie nights screen appeared at once as "Changed: Movie night · Browser test film, Capacity: 2 → 3" under the owner's name; roles and kinds read by name; in Arabic the name and date keep their order;
  - weather forecast: the local function fetched MET Norway's real forecast for Gabès once (79 steps, a week ahead) and answered the next call from the table in 100 ms, without calling MET Norway again for 3 hours. **The answer had no gusts**: outside the Nordics MET Norway forecasts only the mean wind, so the outlook rests on it (see ADR-0034). The screen showed tomorrow's archery and zipline over their limits from 18:00 and 23:00 "to the end of the day", and a whole day over as "all day". Checked in Arabic on a phone (no sideways scrolling, °C reads right) and in English on desktop;
  - error tracking: an uncaught error thrown in the running app, with an email and a phone number in it, reached the server as "TypeError: Browser test: rota failed for [email] at [number]" on `/rota`; the database held no email or number; the health page showed it grouped and asked for a look;
- the backup script's dump, check and log steps, inside the stack's Postgres 17 container;
- the Gabes look and the equipment, inspection, incident, qualification, emergency, movie night, health, audit, error and forecast screens in the browser:
  - light and dark;
  - English, French and Arabic (right to left);
  - phone (375 px), tablet (768 px) and desktop;
  - no sideways scrolling, and no tap target under 24 px;
- earlier: the demo flows in the browser (checklists offline, gusts, rota, clearing).

- **on the hosted project** (`jhnvdtigogfztcxkbldj`):
  - the twenty-one migrations applied (the incident, qualification, emergency, movie night, health, audit, error and forecast ones on 2026-11-30 and 2026-12-01, each after a dry run);
  - `staff-accounts` deployed;
  - with only the public key, every table answers 401 (permission denied), `whoami()` is refused, the `incident-photos` bucket lists nothing (`qualification`, `emergency_section`, `emergency_contact`, `drill`, `screening` and `door_count` too answer 401, `system_health()` is refused, `audit_log`, `error_report` and `weather_forecast` answer 401, `claim_weather_refresh` is refused, and `save_emergency_plan` is refused), and the function answers 403 "not-allowed" (its own whoami check turned the request away);
  - the production build points at it.

**Not verified yet:**

- the `weather-forecast` function on the hosted project: it isn't deployed yet (the CLI asks for the owner's go-ahead), and it needs the `MET_USER_AGENT` secret with the owner's contact;
- a signed-in session on the hosted project (no owner exists yet);
- the backup workflow on GitHub (it needs the owner's secrets), and a full restore into a fresh project;
- service worker registration (the browser pane blocks it for every app);
- the health page against the hosted project with a real backup in its log (no backup has run there yet; it will say so until the owner sets backups up);
- two phones counting at two doors at once against the real server (the database locks the screening row, so it can't go over capacity; tested one phone at a time);
- the emergency plan opening from the phone's copy on a real phone with no signal (covered by a test; in the browser the kept copy was checked, not a real loss of signal);
- taking an incident photo with a real phone camera (tested with a generated image), and a report sent from a phone that was offline against the real server (offline sending is covered by tests and the demo);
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

**Restarting the local stack after `link`:** `link` saved the hosted project's service versions in `apps/products/gabes/supabase/.temp/`, and `start` then asks for a PostgREST image (`v17.1`) that isn't published. Move `.temp/rest-version` aside for the `start`, then put it back; the other versions (database, auth, storage) must stay, or storage refuses the database it already migrated.

## 6. Next step

The hosted project exists. These were done on 2026-11-30:

- the project was created by the owner's CLI (the owner typed the database password; keep it in a password manager);
- the folder was linked (`--workdir apps/products/gabes`);
- the six migrations were pushed;
- `staff-accounts` was deployed;
- the production build was wired.

Left, in order:

1. **Auth settings: done 2026-11-30**, with the owner's go-ahead. `config push` applied the five settings in `config.toml`:
   - sign-up off;
   - email confirmation off;
   - 15-minute tokens;
   - the site address;
   - the API serving `public` only.

   `config diff` now shows nothing to change, and a sign-up with the public key is refused (`signup_disabled`).

2. **The first owner, by hand** (the owner sets the password). See the schema README, "Accounts".
3. **The park's activities.** The first owner adds them on the **Activities** screen (built 2026-11-30): names in three languages, posts, and wind limits set with the inspector. Until a limit is set, a wind-sensitive activity stays closed. Then they write each activity's checklists on the **Checklists** screen.
4. **`GABES_APP_ORIGINS`** on the function, once the app has its address. Until then it allows `http://localhost:4316` only. The deploy target waits for the venue's domain.
5. **Backups.** See `gabes-backup.yml`. `GABES_DB_URL` is the project's **session pooler** string, with the database password.

Built since: the equipment register (10), the inspection planner (11), incident reports with photos (9), staff qualifications (3), the emergency plan with the drill log (14), movie nights (18), the system health page (22), the audit log (23) error tracking (24) and the weather forecast for planning (the rest of 12), all live on the hosted project except the forecast's function (next). The V1 "Must" features in `features.md` are now built, apart from the parts listed next.

**Before the park opens with the app**, the owner:

- records everyone's certificates on the **Qualifications** screen. Until then, every post that needs one stays empty and its activity stays closed;
- writes the emergency plan and its numbers with the inspector (**Emergency**, then **Edit the plan**). The demo's plan is a placeholder, and the app suggests no procedure or number;
- has each staff phone open the **Emergency** page once with a signal, so it keeps a copy;
- sets each movie night's capacity from the venue's own safety limit for the screening area, and notes its screening licence. The app suggests no capacity, and without a licence the door counter stays off.

**Next: put the forecast live**, with the owner's go-ahead:

1. the contact MET Norway's terms ask for, as a secret: `npx -y supabase@3.1.0 --workdir apps/products/gabes secrets set MET_USER_AGENT="GabesAdventureOps/1.0 <the owner's website or email>"`. Without it the function never calls MET Norway, and the screen says the forecast isn't set up;
2. `npx -y supabase@3.1.0 --workdir apps/products/gabes functions deploy weather-forecast` (the CLI asks for confirmation; in agent mode, only after the owner says yes);
3. optional: `GABES_PARK_LAT` and `GABES_PARK_LON` as secrets for the park's own point (default: Gabès, 33.8815, 10.0982).

Then the remaining V1 "Must" items:

- prices, opening hours and texts in the admin panel (the rest of 6);
- a version stamp in each build, so an error report says which build it came from;
- email alerts for errors, if wanted (Sentry's free plan, which needs the owner's own account).

Still open with the owner:

- the ground height at the palm;
- the rope and brake details;
- whether one person can hold two zipline posts (today it's "no");
- which certificate each post needs. Today it's fixed in code and in the database: tower and landing operator need a zipline operator one, rescuer a rescue at height one, first-aider a first aid one, and an instructor the one for their activity; a host needs none. If the venue wants it different, it becomes a setting;
- whether the 30-day "expires soon" warning is the right lead time;
- accounts made through the Staff screen show in the audit log as made by "the system", because the Edge Function writes with the service key; passing the caller to it would name them;
- whether the forecast's "near the limit" from 80% is the right lead. MET Norway gives no gusts for Gabès, so the outlook rests on the mean wind, which gusts never fall below: it can say "over" or "near", never "clear";
- whether error reports are enough on the health page, or should also send an email (that needs an account with an error service);
- whether refused items on a phone should be clearable from the health page. Today they stay, on purpose: a refused failed check still closes its activity on that phone;
- the EN 15567 text.
