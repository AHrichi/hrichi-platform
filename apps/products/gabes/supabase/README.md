# Gabes Adventure: Supabase

The Postgres schema, row-level security and Edge Function behind the team app ([ADR-0035](../../../../docs/adr/0035-gabes-adventure.md)). The demo build never calls Supabase; the `local` build uses the stack below, and the production build uses the venue's project once it exists.

| File                                                      | What it holds                                                                                                                      |
| --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `migrations/…_gabes_core.sql`                             | Roles and permissions, staff, activities, the check log, `private.has_permission()`, the guards                                    |
| `migrations/…_checklists.sql`                             | `checklist_item`, `save_checklist()`, `check_event.answers`                                                                        |
| `migrations/…_rota_permission.sql`, `…_board_inputs.sql`  | `rota.manage`, `wind_reading`, `duty`, `save_rota()`                                                                               |
| `migrations/…_accounts.sql`                               | `staff.sign_in_name`, `whoami()`                                                                                                   |
| `migrations/…_backup_log.sql`                             | `backup_log`: each nightly backup records itself                                                                                   |
| `migrations/…_activity_settings.sql`                      | `activity.active` (archiving), names, posts and wind-limit rules                                                                   |
| `migrations/…_register_permissions.sql`, `…_register.sql` | `equipment`, `equipment_check`, `inspection_plan`, `inspection_record`; `equipment.manage`, `inspections.manage`                   |
| `functions/staff-accounts/`                               | Edge Function: makes an account or resets a password, with a one-time password                                                     |
| `functions/weather-forecast/`                             | Edge Function: MET Norway's forecast for the park, kept in `weather_forecast`                                                      |
| `migrations/…_camp_permission.sql`, `…_camps.sql`         | Camping (ADR-0050): `camp_site`, `camp`, `camp_booking`, `camp_roll_call`                                                          |
| `migrations/…_course_permission.sql`, `…_courses.sql`     | Courses (ADR-0056): `course`, `course_session`, `course_request`, `course_person`                                                  |
| `migrations/…_calendar.sql`                               | The calendar (ADR-0051): `park_event`, `agreed_time` and `source` on requests, `park_calendar`, `move_planned`, `add_team_booking` |
| `functions/notices/`                                      | Edge Function: notifications on the team's phones when someone books (ADR-0049)                                                    |
| `migrations/…_push_notices.sql`                           | `push_device`, the queue and the triggers behind them                                                                              |
| `migrations/…_park_info.sql`                              | `price`, `opening_period`, `opening_exception`, `park_text` and their saves                                                        |
| `migrations/…_site_permissions.sql`, `…_public_site.sql`  | The public website (ADR-0041): `site_content`, `site-media`, cinema bookings and seats, booking requests                           |
| `scripts/local-owner.mjs`                                 | The first owner on the local stack only                                                                                            |
| `seed.sql`                                                | The demo park's five activities, for local development, with no staff                                                              |
| `spec/security.spec.ts`                                   | The migrations and seed run against PGlite, acting as each person                                                                  |
| `spec/supabase-stand-in.sql`                              | The bits of Supabase the tests stand in for: API roles, `auth.uid()`, storage tables                                               |

## Who can do what

Rights are **rows**, edited in the admin panel: a role has permissions, a person has one role.

| Role       | Permissions                                                                                                                                                              |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| owner      | all of them, and the only one to record certificates. **Locked**: can't be deleted, lose a permission or be left without an active member                                |
| supervisor | record checks, clear a failure, record wind, set the rota, keep the equipment register and inspections, read and follow up every incident, log drills, plan movie nights |
| operator   | record checks, record wind                                                                                                                                               |

- `private.has_permission()` reads the caller's **current** role and `active` flag from `staff`, never from the token. Demoting or deactivating someone takes effect at their next request (architecture review §3.1).
- The check log is append-only: insert and read, never update or delete, for every role. A check's id is made on the phone, so `insert … on conflict (id) do nothing` makes resending harmless.
- A check is recorded only in your own name, and a clearance needs `checks.clear`.
- The anonymous key reaches no table. Someone signed in who isn't active staff sees nothing.

## Checklists

Each activity has an opening and a closing checklist (`checklist_item`), written in Arabic, French and English. Staff read them. Only `activities.manage` writes them, through `save_checklist(activity, kind, lines)`, which replaces one list whole in a single transaction.

A check that comes from a checklist carries its `answers`, item words included, so the day's sheet still reads right after a list changes. Only opening and closing checks may carry answers.

## Wind and the rota

- `wind_reading` is append-only like the check log: a reading is recorded once (its id is made on the phone), only as yourself, with `wind.record`.
- `duty` is the day's rota. `save_rota(day, lines)` replaces one day whole and needs `rota.manage`. One person fills one post per activity (a unique key), until the owner decides otherwise.

## Equipment and inspections

- `equipment` is the register (EN 15567-2 §4.2 c). It is kept by `equipment.manage` and never deleted; items are retired.
- `equipment_check` is append-only. Anyone with `checks.record` checks gear, as themselves.
- `inspection_plan` holds what must be inspected and how often (§10). It is kept by `inspections.manage`.
- `inspection_record` is append-only, recorded by `inspections.manage` as themselves, and can't be dated in the future.
- Intervals and dates come from the makers' manuals, the standard and the inspector; the schema only bounds them (1–366 days for gear, 1–1096 for inspections).

## Qualifications

- `qualification` holds staff certificates (EN 15567-2 §4.3): kind, first and last valid day, issuer, number. Only `qualifications.manage` records one, as themselves, not starting in the future. Only the owner has it, so nobody who sets the rota can certify themselves.
- Active staff read them all: the rota and the board need to know who is certified.
- A certificate is never edited or deleted. It can only be **withdrawn**, once, for good.
- **A trigger on `duty`** refuses anyone without a valid certificate, on that day, for a post that needs one (`not-qualified: …`), whether through `save_rota` or a direct write. `private.required_qualification(activity kind, post)` says which certificate a post needs; a schema test keeps it equal to the app's `requiredQualification`.

## Emergency plan and drills

- `emergency_section` and `emergency_contact` are the plan: sections and numbers, each in three languages, in order. Active staff read them. Only `activities.manage` (the owner) writes them, through `save_emergency_plan(sections, contacts)`, which replaces the whole plan in one transaction. A number holds digits and spaces, with + at the start if needed.
- `drill` is the rescue drill log: append-only, recorded once (its id is made in the app), as yourself, with `drills.record` (owner and supervisors), not dated ahead. Everyone listed as taking part must be on the team.

## Movie nights

- `screening` holds each show: film, start, capacity, screening licence. Owners and supervisors plan them (`screenings.manage`); a show is cancelled, never deleted.
- `door_count` is append-only: +1 or −1, made on the phone with its id, recorded as yourself with `checks.record`.
- **A trigger refuses a count** when the show is cancelled, has no licence, isn't today (park time), would go past capacity, or would go below zero (`door-closed: …`). It locks the screening's row first, so two phones at two doors can't overfill it. A resend of a count already stored passes, so `on conflict do nothing` keeps it once.

## The public website

- `site_content` holds two rows, `draft` and `published`; `save_site_draft()` and `publish_site()` need `site.manage`, and each publish is logged in `site_publish_log` with its version. Visitors read only the published copy, through `public_site()`: no table is open to `anon`.
- `site-media` is a public bucket for the site's photos (JPEG, PNG, WebP, AVIF; no SVG; 5 MB); only `site.manage` may upload or delete.
- A screening is shown on the site when `published` is set (`screenings.manage`), with its poster, story and an optional seating plan of its own.
- `book_seats()` is the only way in for visitors: it takes the seats in one transaction (`cinema_seat`'s key is the seat, so a seat is sold once), checks the night is published, not cancelled, licensed and not past, and caps a phone at 6 bookings a day. It returns the ticket code. `get_ticket()` reads a ticket by its code. Cancelling a booking frees its seats (a trigger).
- `request_reservation()` stores a visitor's request: 5 a day per phone, 300 a day for the park. The team reads and answers them with `bookings.manage`; who answered, and when, is stamped by a trigger.
- `private.forget_old_visitors()` deletes old requests and bookings. It is **not scheduled**: the owner decides how long to keep them.

## Camping

- `camp_site` is one row, the camping site's settings; `camp` holds each camp, and is cancelled, never deleted. Both need `camps.manage`, like everything here. A `group` camp can't be published.
- A camp's programme, supplies, team and checks are one document (`plan`), saved only through `save_camp_plan(camp, plan, version)`: `plan-changed` means someone else saved first.
- `book_camp()` is the visitors' way in: behind the forms' guard, places counted under a lock, 2 bookings a phone for a camp and 5 a day. `add_camp_booking()` writes down someone who called, past the limit if the team says so.
- The price is set by the database (`private.camp_total`), and set again when the party changes, unless the team gave its own price in the same change. Null as soon as one price isn't set.
- `camp_roll_call` is append-only; a trigger stamps who and when.
- `camp_from_request()` turns a group's request into its own camp, once.
- **`public.public_site()` only wraps `private.public_site()`** and adds `camping`: change the private one.

## Courses

- `course` is what is taught, a row the team adds; `course_session` a date; both are put away or cancelled, never deleted. Everything needs `courses.manage`. Whatever a course teaches is the owner's text: the migration adds none.
- `request_course()` is the visitors' way in: behind the forms' guard, places counted under a lock, 5 requests a phone a day. `add_course_request()` writes down someone who called; `plan_course_request()` makes a date for a request and confirms it there, once.
- The price is set by the database (`private.course_total`, the same rule as `courseTotal` in the domain) and set again when the party changes, unless the team gave its own in the same change. Null when no price is set.
- `course_person` never holds more names than the request has people. `give_course_certificates(session)` numbers whoever came, once, from the last day on; someone with a number can't be deleted or moved to another date.
- **`public.request_status`, `park_calendar` and `move_planned` now wrap the ones in `private`** and add the courses, as `public_site()` does: change the private ones.
- **To deploy:** the `notices` function first (it words the new `courses` topic), then the two migrations, together. On hosted since 2026-12-23. From a folder linked to the project, `supabase db push` needs `--remote`: without it, CLI 3 targets the local database. Look at `--dry-run` first.

## The calendar

- `park_calendar(from, to)` answers with every kind the caller's role opens, at most 155 days. A new kind goes here, in `domain/calendar.ts` (the union, `readParkCalendar`) and in the calendar's copy; an app that doesn't know a kind leaves it out.
- `park_event` is read by active staff and changed with `bookings.manage`. A weekly event is stored as separate rows.
- `move_planned(type, item, day, time)` raises `past-day`, `has-begun`, `not-there`, `not-allowed` or `bad-type`; the app words each one.
- `reservation_request.source` is `team` for a booking the team wrote down: no notification goes out for it, and its phone may be null.

## Notifications

- `push_device` holds each device a person turned on: what it wants to hear about and its browser's push address, which must be Google's, Mozilla's, Apple's or Microsoft's. People see and delete their own; nobody reads the sending keys. `save_push_device()` takes any active member of the team who may hear at least one of the topics (ADR-0066).
- A trigger on a new booking request, online movie booking or open-day sign-up writes `private.push_notice` and calls the `notices` function with `pg_net`, after the booking is committed. An error there never touches the booking.
- `notices` claims what waits (`claim_notices`), sends one encrypted message per device whose person may still see it, and reports back (`finish_notices`). `verify_jwt` is off because the database has no JWT: it sends the token kept in `private.push_setup`; a phone's calls (`key`, `test`) are checked with `whoami()`.
- The signing keys are made on first use and kept in `private.push_setup`. There is no secret to set.
- **To deploy a new topic:** `supabase functions deploy notices` first (the old one can't word it), then the migration.

## Incidents

- `incident` is append-only: a report is written once, with an id made on the phone, and never edited. Anyone with `checks.record` reports, as themselves, and not dated more than an hour ahead.
- **Who reads a report:** the person who wrote it, and `incidents.manage` (owner, supervisor). It can name the person involved, so nobody else sees it.
- `incident_note` holds the follow-ups, added by `incidents.manage` as themselves; a note with `closes` closes the incident.
- **Photos** sit in the private `incident-photos` bucket (JPEG only, 5 MB at most) under `<incident id>/<photo id>.jpg`. The phone shrinks them to 1600 px and re-encodes them, which drops their location data. Only the report's writer can upload under its folder, and the same people who read the report read its photos, through links that expire after an hour. Nobody deletes or replaces one.

## Accounts

There is no public sign-up and no email (ADR-0035).

- **Sign-in names.** Staff sign in with a name such as `ines.k`. Auth stores it as `ines.k@staff.gabes.invalid`; `.invalid` is a reserved domain that can never receive mail.
- **Making an account.** The admin uses the app's **Staff** screen. It calls the `staff-accounts` Edge Function, which:
  1. asks the database, as the caller, whether they hold `staff.manage`;
  2. only then uses the service key to create the user and their `staff` row.

  The function also resets a password.

- **One-time passwords.** A new account gets one, shown once and handed over in person. The person must choose their own (10+ characters) at first sign-in.
- **`whoami()`** tells the app who is signed in and what they may do. The app uses it to show screens; the policies still decide.

The very first owner can't come from the app, because nobody can make accounts yet. Create them once, by hand:

1. Dashboard → **Authentication → Users → Add user**: email `<name>@staff.gabes.invalid`, a password, "auto confirm" on.
2. SQL editor (it bypasses RLS):

   ```sql
   insert into public.staff (user_id, full_name, role_id, sign_in_name)
   values ('<the new user id>', 'Full name', 'owner', '<name>');
   ```

On the local stack, `node apps/products/gabes/supabase/scripts/local-owner.mjs` does both. It refuses any non-local URL.

## System health

`system_health()` gives `staff.manage` (the owner) the database's size, the files' total size in storage and the last row of `backup_log`. The app compares them with the free plans' limits (500 MB, 1 GB, and 10 GB on R2 for the kept backups, estimated as eleven times the latest one).

## Audit log

- `audit_log` is written by an after-trigger (`private.audit()`) on every table that can change after it's written: roles and their permissions, staff, activities, checklists, the rota, equipment, inspection plans, certificates, the emergency plan and screenings. No path can skip it.
- Each entry has who (and their name at the time; none for the service key), when, the table, the row and its name, the whole row for an insert or delete, and only what changed for an update. An update that changes nothing writes nothing.
- `staff.manage` reads it. Nobody can write, edit or delete it through the API.
- Event tables (checks, readings, incidents, drills, door counts) aren't audited: they are never edited and already say who and when.

## Error reports

- `error_report` holds errors from staff phones, cleaned on the phone first (no email, phone number, token, query string or long code). Any active staff member sends them, as themselves; `staff.manage` reads them.
- A trigger caps them at 50 per person per day and drops reports older than 90 days as new ones come.
- Each says which build of the app sent it (`build`): the commit and day stamped into the built files by `tools/scripts/stamp-build.mjs` (`efdb672 2026-12-01`, `+` when built with uncommitted changes), or `dev`. Reports from before have none.
- The app sends them with a plain insert: reading back is the owner's only, so an upsert (which reads) would be refused. A resend that finds its id is treated as sent.

## Prices, opening hours and texts

- Active staff read them; only `activities.manage` (the owner) writes them, through `save_prices(lines)`, `save_opening_hours(periods, exceptions)` and `save_park_texts(texts)`. Each save changes only what changed, so the audit log shows what the owner really did.
- **`price`**: money in millimes (1 dinar = 1000; Tunisian dinars have three decimals), 0 to 10,000 dinars, per activity or for the whole park (`activity_id` null), names in three languages. A price is **retired, never deleted**: `save_prices` retires the ones left out, and nobody can delete one through the API. Tickets and takings will point at them.
- **`opening_period`**: the usual week, up to three periods a day, ISO weekdays (1 is Monday); `24:00` closes at midnight. `save_opening_hours` refuses overlapping periods (`overlapping-hours`).
- **`opening_exception`**: a day that differs, closed or with other hours, with a reason in three languages. Only days from today on are edited (`past-exception` otherwise); past ones stay as they were.
- **`park_text`**: `notice` (for the team, on the board, 300 characters), `about`, `rules` and `directions` (for visitors, 2000 each), each in all three languages or absent.

## Ride counts

- `ride` holds the taps (feature 16): +1 for a ride, −1 to undo a mistake, made on the phone with its id and stored once. Anyone with `checks.record` taps, as themselves, not more than an hour ahead; active staff read them. Never edited or deleted.
- **A trigger refuses an undo** that would take an activity's park day below zero (`no-ride-to-undo`), one activity at a time (an advisory lock), and lets a resend of a stored tap pass.
- `ride_totals(from_day, to_day)` adds them up per activity and park day.
- `equipment.check_every_rides` is an optional ride limit from the maker's manual; `equipment_wear()` gives, for each item with one and with one activity, the rides there since its last passed check. The app counts the item due for a check at its limit, as well as by days.

## Teammates

[ADR-0066](../../../../docs/adr/0066-gabes-teammates.md). Both tables are in `private`: the API reaches them only through the functions, for signed-in active staff.

- **`private.nudge`**: `nudge_teammate(target, kind)` (one of five kinds; once every 30 s to the same person, 40 an hour), `my_nudges()` (the last day, one's own only), `answer_nudge(nudge, answer)` (once, by who was nudged). Kept a week. Each is told to that person's phones through `push_notice.person` and the topic `nudges`, which every active staff member may turn on; dropped after an hour unsent.
- **`private.nudge_words`** ([ADR-0067](../../../../docs/adr/0067-gabes-own-nudges.md)): what someone can say beyond the five, 80 characters, twenty a person; `everyone` makes it the whole team's (needs `staff.manage`). `my_nudge_words()`, `add_nudge_words(words, everyone)`, `remove_nudge_words(id)`, and `nudge_with_words(target, words)` to send one. `private.nudge.words` keeps a copy of what was said; both ways of nudging go through `private.send_nudge`. **To deploy:** `notices` first, then `20270103120000`.
- **`nudge_team(kind, words)`** ([ADR-0068](../../../../docs/adr/0068-gabes-nudge-the-whole-team.md)): one of the five or words from the lists, to everyone else whose role opens the app: one `private.nudge` row a person with the same `round`. Once a minute, and one of the sender's forty an hour (`private.nudges_this_hour`). `my_nudges()` gives the `round`, and the last fifty times someone nudged. **To deploy:** `20270104120000` and `notices`, in either order.
- **`private.staff_place`**: one row per person who shares, the last place only. `share_my_place(minutes)` (5 to 720), `here_is_my_place(lat, lon, accuracy_m)` (null once it is no longer shared: the phone stops), `stop_sharing_my_place()` deletes it. Rows whose time is up are deleted whenever anyone's app says it is open (`i_am_here`) or reads the team; someone deactivated loses theirs at once.
- **`teammates()`** lists the active team. Places and when someone was last on go only to holders of `team.locate` (owner and supervisor to start with), and to oneself.
- **On hosted since 2026-12-26**, the `notices` function first.

## Weather forecast

- `weather_forecast` is one row: MET Norway's Locationforecast for the park, a week ahead, cut down to what planning needs (temperature, mean wind, gusts where given, direction, rain, sky). Active staff read it; nobody writes it through the API.
- The `weather-forecast` Edge Function serves it to staff (it reads the row as the caller, so RLS decides). When the kept forecast has expired it claims the row (`claim_weather_refresh()`, service role only, one refresh at a time) and asks MET Norway again, with `If-Modified-Since`.
- **MET Norway's terms** (read 2026-12-01): a `User-Agent` naming the app and a contact, set as the `MET_USER_AGENT` secret; coordinates to 4 decimals at most; never ask again before `Expires`, and outside the Nordics not more than every 3 hours. After an error it waits 30 minutes, after a 403 or 429 three hours. Credit: "Data from MET Norway", CC BY 4.0, shown under the forecast.
- **No gusts for Gabès.** Outside the Nordics the forecast comes from ECMWF's global model, which has no gusts. The function asks for the `compact` product; the app plans on the mean wind, which gusts never fall below.
- Planning only: whether an activity opens is decided on the gust measured at the tower (`wind_reading`).

## Backups

The free plan keeps none. `.github/workflows/gabes-backup.yml` handles it:

- each night, it dumps `public` and `auth` (`tools/scripts/gabes-backup.sh`), encrypts the dump with age, and uploads it to R2;
- each backup is recorded in `backup_log`;
- on Sundays, it opens the latest dump and checks that every park table is in it.

It stays off until the secrets listed at the top of the workflow are set. A full restore goes into a fresh Supabase project: run the migrations there, then `pg_restore --data-only` the dump.

## Tests

```bash
pnpm nx test product-gabes-supabase
```

They need no Docker: PGlite is Postgres compiled to WebAssembly.

## Local Supabase

Needs Docker. Its ports (54331–54334, inspector 8093) differ from Greenhouse's, so both stacks can run at once.

```bash
npx -y supabase@3.1.0 --workdir apps/products/gabes start          # migrations, seed, Edge Function
node apps/products/gabes/supabase/scripts/local-owner.mjs          # the first owner (prints its local password)
pnpm nx build product-gabes-ops -c local                           # the team app against this stack
npx -y supabase@3.1.0 --workdir apps/products/gabes migration up   # new migrations, keeping the data
npx -y supabase@3.1.0 --workdir apps/products/gabes db reset       # start over
npx -y supabase@3.1.0 --workdir apps/products/gabes stop           # stop the stack
```

The adapter's integration test runs against it when pointed at it:

```bash
GABES_SUPABASE_URL=http://127.0.0.1:54331 GABES_SUPABASE_ANON_KEY=<publishable> GABES_SUPABASE_SERVICE_KEY=<secret> pnpm nx test product-gabes-data-access
```

Take the keys from `supabase status`.

Studio is at http://127.0.0.1:54333.
