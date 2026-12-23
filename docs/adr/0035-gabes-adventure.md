# ADR-0035: Gabes Adventure, an ops app for an adventure park, in this monorepo

- **Status:** Accepted. Scaffolded 2026-11-30 (see the addendum).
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

  | Project                     | Path                              | What it is                                                                       |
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

## Addendum (2026-11-30): the scaffold

- **Built:** every project in the table except `product-gabes-site`, which waits for V2.
- **What runs:** the team app (port 4317) opens on the **status board** (features 8 and 12), with the made-up demo park:
  - in Arabic by default, and in French and English;
  - a fault reported from the board closes the activity until someone clears it.
- **The rules are pure TypeScript** in the domain lib (`activityStatus`), and they fail safe. Any of these keeps an activity closed:
  - no opening check;
  - a failed check that nobody has cleared;
  - an empty post;
  - a wind-sensitive activity with no wind limit set.

  A gust over the limit, or a missing or stale wind reading, pauses it.

- **The zipline maths** (`zipline.ts`) is the review's two-segment model, and its tests pin the numbers of `zipline_check.py`.
- **The database:**
  - roles and permissions as rows;
  - `private.has_permission()` reading the caller's current role and `active` flag;
  - a locked owner role that always keeps an active member;
  - an append-only check log;
  - no public sign-up, and 15-minute access tokens.

  PGlite tests act as each person.

- **Not built yet:**
  - sign-in, and the Edge Function that creates staff accounts;
  - the Supabase adapter;
  - the phone database and sync (Dexie);
  - a deploy target, which waits for the venue's domain.

## Addendum (2026-11-30): checklists, feature 7

- **The rules** (`checklistResult`):
  - every line must be answered;
  - a line that isn't OK needs a note;
  - an empty checklist never completes, so an activity can't open on a list nobody wrote.

  Answers keep the item's words as they were (`check_event.answers`), so a day's sheet still reads right after the list is edited.

- **Offline:**
  - a check is written to IndexedDB first (`CheckOutbox`, Dexie), then sent;
  - `CheckSync` sends after a save, when the network returns, when the app opens, and every 30 s while anything waits;
  - runs never overlap, and a request made during a run gets one more run after it.
- **What a check still on the phone means:**
  - a failure closes the activity at once;
  - a pass counts only once the server has it, so an offline phone records and never authorises (review §3.2).
- **The admin editor** writes each list in Arabic, French and English, and `save_checklist()` replaces it whole in one transaction. Only `activities.manage` may write. In the app, that permission is enforced once sign-in exists.
- **The demo lists are placeholders**, labelled as such; the venue writes its real ones from the makers' manuals, with its inspector.

## Addendum (2026-11-30): the board's inputs, features 12 and 13

- **A gust reading** is an event with an id made on the phone, saved first like a check (`WindOutbox`; the outbox is now generic, `Outbox<T>`, on a second Dexie table). It counts the fail-safe way:
  - a gust over an activity's limit pauses it at once;
  - a calm reading counts only once the server has it.

  The database keeps readings append-only (`wind_reading`), recorded only as yourself with `wind.record`.

- **Today's rota** (`duty`, `save_rota()`) is saved whole, with a connection, by people with the new `rota.manage`: owners and supervisors.
- **One person fills one post per activity.** `missingCrew()` counts people, and the database has a unique key on day, activity and person. This is fail-safe until the owner answers whether one person may hold two zipline posts; a "yes" would become a setting.
- **Clearing a failed check** is a `clearance` check with a required note on what was done. It goes through the outbox, so the activity reopens once the clearance reaches the server.
- **A test keeps the owner holding every permission** as new ones are added. Postgres can't use a new enum value in the transaction that adds it, so `rota.manage` has a migration of its own.

## Addendum (2026-11-30): going live

- **Accounts without email.**
  - Staff sign in with a name; Auth stores it under `staff.gabes.invalid`, a reserved domain that never receives mail.
  - The admin makes accounts on the Staff screen through the `staff-accounts` Edge Function. It checks `staff.manage` by asking the database as the caller, then uses the service key.
  - A one-time password is shown once, handed over in person, and replaced at first sign-in.
- **`whoami()` drives what the app shows.** The policies still decide every read and write. The app keeps the last answer so a phone knows its person offline.
- **A check carries who made it** (`recorded_by`), and RLS requires that to be the person signed in. So a shared phone can't send one person's check under another's login. The app also refuses sign-out while anything waits to be sent.
- **Only active staff hold a post.** Someone deactivated after the rota was set no longer counts as on duty. This was found while checking against the local stack.
- **Builds:**
  - `environment.ts` is the demo;
  - `-c local` targets the local stack;
  - production uses the venue's project, null until it exists.
- **Backups:**
  - a nightly `pg_dump` of `public` and `auth`, encrypted with age and stored on R2, with a weekly check that the latest one opens;
  - each backup recorded in `backup_log`;
  - off until the owner's secrets exist.
- **Checked end to end on a local Supabase stack**, in the browser and by an integration spec: sign-in, making an account, first password, permissions, writes landing under the right person, deactivation.

## Addendum (2026-11-30): the activity editor

- **The admin keeps the park's activities** (Activities screen, `activities.manage`):
  - kind;
  - a name in Arabic, French and English;
  - the posts to fill before it opens;
  - whether wind decides, and the limit set with the inspector.
- **The rules, in the app (`activityProblems`) and in the database:**
  - a name in every language;
  - at least one post, since nobody required would mean open with nobody there;
  - a wind limit above 0 and up to 200 km/h, or none. With none, a wind-sensitive activity stays closed. The app never suggests a value.
- **Archiving (`activity.active`)** takes an activity off the board and keeps its checks and readings; it can be restored. Nothing is deleted.
- **The migration is applied** on the local stack and the hosted project.

## Addendum (2026-11-30): the Gabes look, the equipment register and the inspection planner

- **The look follows the venue's Instagram** (@adventuresgabes: a sunset sun behind palms, oasis greens, sand). It's a design-system look, `data-look="gabes"` (`libs/design-system/tokens/tokens/look.gabes.*.json`):
  - sunset-orange accent;
  - sand surfaces by day, desert night after dark;
  - oasis green for focus and OK.

  It passes the token build's contrast gate in both themes.

- **The mark and the activity icons are drawn for this app** (`ga-mark`, `ga-activity-icon`). The venue's logo and photos stay out of the public repo; a private brand pack can carry them later, as Greenhouse's does.
- **Equipment (feature 10, EN 15567-2 §4.2 c):**
  - Each item has a tag, a check interval and an optional last day of use, the last two from the maker's manual.
  - Only `ok` gear may be used. Gear is out of use when it's never been checked or its check is due, when a check failed (until one passes), past its last day, or retired.
  - Anyone with `checks.record` checks gear, as themselves. The new `equipment.manage` keeps the register.
- **Inspections (feature 11, §10):**
  - Each plan has a kind (routine, operational, periodic, tree assessment, other), what it covers, an interval from the standard and the inspector, and whether an inspection body does it.
  - A plan's state is never done, ok, due soon (14 days), overdue or failed.
  - **A plan set to block opening closes its activity on the board unless it's up to date**, with the inspection named in the reason.
  - The new `inspections.manage` plans and records them; records can't be dated in the future.
- **Online only for now:** gear checks and inspection records, unlike activity checks. A schema test keeps the app's permission list equal to the database's enum.

## Addendum (2026-11-30): incident reports, feature 9

- **A report is an event** (EN 15567-2 §4.2 b, accident report sheets): kind (injury, near miss, equipment fault, other), where, when in park time, what happened, who was involved, first aid, and whether emergency services were called. It is written once and never edited. Follow-ups are notes under it, added by the new `incidents.manage`; one of them closes it.
- **It works with no signal.** The report and its photos wait on the phone (`IncidentOutbox`, a third Dexie table) and are sent like checks: the report first, then each photo, each stored once, so a resend after a dropped connection is harmless.
- **Photos are made safe on the phone:** at most four, shrunk to 1600 px and re-encoded as JPEG, which drops EXIF and the GPS position. They sit in a private bucket and are shown through signed links that expire after an hour.
- **A report can name a person, so few people read it:** its writer and `incidents.manage`. The storage policies follow the same rule for its photos.
- **Reporting at an activity offers to close it.** That records a failed check through the normal path, so the activity stays closed until someone with `checks.clear` clears it. The report alone never opens or closes anything.
- **Live:** the two migrations are applied on the hosted project after a dry run. Checked on the local stack end to end, photo included.

## Addendum (2026-11-30): staff qualifications, feature 3

- **A certificate is a record** (EN 15567-2 §4.3, proving staff competence): who, which kind (zipline operator, rescue at height, first aid, archery instructor, climbing instructor), its first and last valid day, issuer and number. It is never edited or deleted; one revoked or entered by mistake is withdrawn, for good.
- **Each post needs a set certificate**: tower and landing operators a zipline operator one, a rescuer a rescue one, a first-aider a first aid one, an instructor the one for their activity, a host none. The table lives in the domain (`requiredQualification`) and in SQL (`private.required_qualification`), and a schema test keeps them equal. It is fixed for now; if the venue wants it different, it becomes a setting.
- **Enforced in three places, fail-safe:**
  - the rota screen marks who lacks the certificate and won't let them be picked;
  - a trigger on `duty` refuses them, whatever the path;
  - the board counts a post held without a valid certificate as not filled, with its own reason, so a certificate withdrawn or lapsed after the rota was set closes the activity.
- **Only the owner records certificates** (the new `qualifications.manage`), so a supervisor who sets the rota can't certify themselves. All active staff can read them.
- **"Expires soon" is 30 days**, a reminder, not a safety limit.
- **Live:** both migrations applied on the hosted project after a dry run.

## Addendum (2026-11-30): the emergency plan and the drill log, feature 14

- **The plan is the venue's** (EN 15567-2 §11): sections in order (raise the alarm, rescue on the zipline…) and numbers to call, each in Arabic, French and English. The owner writes it with the inspector on the **Edit the plan** screen (`activities.manage`); saving replaces the whole plan at once. The app suggests no procedure and no phone number; the demo's plan says it's a placeholder, and its only number is not a real one.
- **It must open with no signal**, so the page is in the first bundle and the last plan loaded stays on the phone (`localStorage`). It holds procedures and the venue's numbers, nothing personal, so it stays after sign-out. With no signal the page says it's showing the phone's copy.
- **Numbers come first**, as tap-to-call links, then the plan.
- **The drill log** records each rescue or evacuation drill as an event: date, where, what was practised, who took part (checked against the team), how long the rescue took, and notes. The new `drills.record` (owner and supervisors) logs them, online only like inspections. There is no drill interval in the app: the standard and the inspector set it, and it can become an inspection plan if the venue wants the board to enforce it.
- **Live:** both migrations applied on the hosted project after a dry run.

## Addendum (2026-11-30): movie nights, feature 18

- **A screening** has a film, a start, a capacity and a screening licence reference. Owners and supervisors plan them (the new `screenings.manage`). A show is cancelled, never deleted.
- **The capacity is the venue's**, from its own safety limit for the screening area. The app suggests none, and the demo's is marked as a placeholder.
- **No licence, no audience.** Showing a film to the public needs the right to screen it, so the door counter stays off until a licence reference is noted, and the database refuses counts without one.
- **The door count is events**, +1 and −1, saved on the phone first (a fourth outbox) so a tap never waits for the network. The phone adds its unsent counts to the server's.
- **Never over capacity, fail-safe:** the screen turns "+1 in" off at capacity, and a trigger refuses a count past it. The trigger locks the screening's row, so two phones at two doors can't both let the last person in. A count the server refuses stays on the phone, shown with the reason.
- **Live:** both migrations applied on the hosted project after a dry run.

## Addendum (2026-11-30): the system health page, feature 22

- **The owner sees the server part** (`system_health()`, `staff.manage`): the last backup, the database's size and the files' size, each against the free plans' limits as checked in the review (500 MB, 1 GB, 10 GB on R2). The limits are counted in decimal units, the smaller reading, so a warning comes early.
- **Levels are reminders, not safety limits:** usage looks at 80% and is urgent at 95%; the backup is fine within 36 hours, late within a week, urgent after (a free project with no activity for a week is paused, and the backup's connection is activity).
- **Everyone sees their own phone's queue:** how much waits and since when, and what the server refused, with its reason. Refused items stay on the phone on purpose; clearing them is left to the owner's decision, since a refused failed check still keeps its activity closed on that phone.
- **R2 use is an estimate** (the latest backup's size times the eleven kept copies), since the app can't read the bucket.
- **Live:** the migration is applied on the hosted project after a dry run.

## Addendum (2026-12-01): the audit log, feature 23

- **The database writes it**, from an after-trigger on every table that can change after it's written. The app, the API and the functions all go through it, so nothing can skip it, and nobody can write, edit or delete an entry.
- **An entry** says who (with their name at the time), when, the table, the row and what it is (its name, title, label, or the person it's about), the whole row for an insert or delete, and only the fields that changed for an update. An update that changes nothing writes nothing.
- **Event tables are left out:** checks, readings, incidents, drills and door counts are never edited and already record who and when.
- **The owner reads it** (`staff.manage`) on the Audit log screen, in words: names for ids, dates as dates, posts, roles and kinds by name, a page at a time, everything or one kind of change. Each value is a bidi isolate so mixed scripts keep their order in Arabic.
- **Known gap:** an account made through the `staff-accounts` Edge Function is logged as made by "the system", since the function writes with the service key.
- **Live:** the migration is applied on the hosted project after a dry run.

## Addendum (2026-12-01): error tracking, feature 24

- **Reports go to the venue's own Supabase project**, not to Sentry as the review suggested: no new account for the owner, no other company receiving data from staff phones, and $0. Sentry's free plan stays an option for email alerts, with the owner's own account.
- **Cleaned on the phone first:** emails, phone-like numbers, tokens, ids, query strings and long codes are replaced before anything is sent; routes keep their shape (`/incidents/:id`), and the device is just browser and system (`Chrome 131 · Android`).
- **Grouped by a fingerprint** (name, message with numbers flattened, where it was thrown), so the same error reads as one line with a count.
- **Bounded at every step:** each kind once per page load and at most 20 per load on the phone; 50 per person per day and 90 days' retention in the database.
- **Both kinds of error are caught:** Angular's `ErrorHandler` and the browser's global error listeners. Reports wait in memory with no signal or before sign-in. Reporting never throws.
- **The owner sees them** on the health page, last 7 days, grouped, with a stack excerpt; any error makes the page ask for a look.
- **Builds:** each report says which build sent it (addendum below).
- **Live:** the migration is applied on the hosted project after a dry run.

## Addendum (2026-12-01): the weather forecast for planning, feature 12

- **MET Norway behind a cached Edge Function**, as decided in the review: phones never call MET Norway. `weather-forecast` keeps one forecast in `weather_forecast` and asks again only after `Expires` and at least 3 hours (MET Norway's rule outside the Nordics), one refresh at a time. $0.
- **The contact MET Norway asks for** is the owner's, set as the `MET_USER_AGENT` secret; until it is set the function never calls MET Norway.
- **MET Norway forecasts no gusts outside the Nordics.** A real answer for Gabès had none, and the data model confirms gusts are Nordic-only. Gusts are never weaker than the mean wind, so the app plans on the mean: above an activity's limit is "over", from 80% of it "near", and anything lower is "gusts not forecast", never "clear". Where gusts are given, they are used and can say "clear".
- **Per activity, a week ahead:** each wind-sensitive activity against its own limit, with the hours over it on the park's clock, cut at midnight ("to the end of the day", "all day"). Sky, temperature and rain per day; hour by hour behind a toggle. The last forecast stays on the phone for use without signal.
- **Planning only:** the screen says so first, and nothing in it opens or closes an activity. The board still decides on the gust measured at the tower.
- **Live** on the hosted project: the table and claim function after a dry run; the function deployed with the owner's go-ahead, with the repo's address as the contact until the venue has a website.

## Addendum (2026-12-01): prices, opening hours and texts, the rest of feature 6

- **What the owner edits** (`activities.manage`): prices per activity or for the whole park; the usual week, up to three periods a day; days that differ (holidays, Ramadan hours); four texts: a notice for the team, and "about", visitor rules and directions for visitors. All in three languages.
- **Money in millimes**, as the review asked: integers, never floats. The app reads "25.5" or "25,500" as 25,500 millimes and shows dinars in each language's own way.
- **History stays true:** each save changes only what changed (upserts, not delete-and-insert), so the audit log reads as what the owner did. A price is retired, never deleted, because tickets and takings will point at it (features 19, 26). Past exceptions stay as they were.
- **Where staff see it:** **Park info** (every staff member, kept on the phone for the gate without signal) has today's hours, the week, the days ahead that differ, prices by activity and the visitor texts. The board shows today's hours and the team's notice. The editor is reached from Park info, so the menu doesn't grow.
- **Hours are information, not a rule:** they don't open or close activities on the board, which still decides on checks, crew and wind. The public site (feature 25) will read the same tables.
- **Live:** the migration on the hosted project after a dry run; the public key reaches none of it.

## Addendum (2026-12-01): each build says which it is

- **Stamped after the build, not configured before it:** the code holds a placeholder; `tools/scripts/stamp-build.mjs` replaces it in the built files with the commit and day (`efdb672 2026-12-01`, `+` when the working tree had changes) as part of the `build` target, before `ngsw-config` hashes the files. Every build path gets it with no flags, and the build fails if the placeholder is ever lost. `GABES_BUILD` in the environment overrides it (for CI). Dev servers and tests read `dev`.
- **Error reports carry it** (`error_report.build`, short and plain by a check). The health page lists the builds each error was seen in and says which build this phone runs, so "is it fixed in the new version?" has an answer.
- **A cached build keeps its stamp:** if Nx restores a build whose code didn't change, it keeps the stamp of the commit that built it, which is the same code.
- **Live:** the column on the hosted project after a dry run.

## Addendum (2026-12-01): ride counts, feature 16

- **Counted on the board, one tap per ride:** staff with `checks.record` tap +1 on an activity that is open (−1 to undo). Taps are events saved on the phone first, like door counts, so the tower needs no signal; the database stores each once and refuses an undo below zero for the day.
- **Wear by use:** gear can carry a ride limit from the maker's manual (a trolley, a brake). It falls due for a check when the rides on its activity since its last passed check reach it, as well as when its days run out. The app suggests no limit; the demo's 500 is a placeholder.
- **Which activities earn their place:** the Rides screen shows two weeks by day and each activity's share of the last 30 days, added up on the server (`ride_totals`).
- **Not done:** rides don't close an activity on the board, and gear isn't tied to the rider who used it. If the venue wants gear due by rides to block opening, that is a later rule, like blocking inspections.
- **Live:** the migration on the hosted project after a dry run.

## Addendum (2026-12-01): the owner's dashboard, feature 20

- **For the owner** (`staff.manage`), at `/admin/dashboard`: the last 7 or 30 days against the period before. Rides by activity and the busiest day; movie-night shows, entries and seats used; incidents by kind and those still open; inspections overdue or due soon, gear needing a check, certificates running out or lapsed, and the last rescue drill. What needs a look comes first, each item linking to its screen.
- **Built from what the app records, in the app:** no new table or function. It reads the ride totals, incidents, screenings, the register and drills the owner can already read, so RLS stays the only gate. Each card stands on its own: a source that fails says so, and the others still show.
- **Facts only:** takings and visitors say they aren't recorded yet (walk-in sales, feature 19; tickets, V2) instead of being estimated from rides. A change in percent is shown only when the period before had something to compare with.
- **Certificates per person and kind:** a lapsed certificate that was renewed isn't counted; a person whose only certificate of a kind lapsed or was withdrawn is.

## Addendum (2026-12-16): the app tour (wizard) and its demo videos

- **On `@ah/platform/tour`**, like SerraCalc's: steps point at `data-tour` marks and open their screen first. Eight chapters cover every page and system, park and construction. A step or chapter can need a permission, so nobody is sent to a page their role can't open; build focus keeps to the basics and construction.
- **Whole or in parts:** `/tour` runs every chapter this person can take, or the ones they tick, always in the app's order. A part counts as seen once all its steps were shown (or the tour was finished). Help in the header starts the chapter covering the page on screen, at its step.
- **Demo videos are recordings of the real app**, not drawings: a script drives the wizard on the demo park (made-up data) at phone size in each language and records it with Playwright, then compresses it with Playwright's own ffmpeg. No new tool or account. The step times it writes let a floating player loop the clip of the step on screen, beside the live wizard. Re-record when the screens change; the spec catches a recording that names a step the wizard no longer has.
- **Videos are fetched whole and played from memory** (a blob URL): Cloudflare's static assets ignore range requests, and a video served without them can't be seeked, even once it has all arrived. A blob is seekable on any host; the CSP gets `media-src 'self' blob:` for Gabes only (`--media-blob`). The service worker keeps each video once played (lazy), so they work offline too. With no signal and no copy, the player stands aside; the tour itself works offline.
- **Weight:** the tour's words, host and player load when a tour starts; the videos (about 400 KB a chapter) only when played.

## Addendum (2026-12-16): the sign designer

- **Where:** `/build/signs`, inside the construction screens, because build focus sends every other route back to `/build`. There is a list of the owner's signs, a gallery of templates, and an editor at `signs/new/:templateId` (a draft, stored on its first change) or `signs/:id`. The menu shows it as a secondary item, and the tour has a `signs` chapter.
- **What a sign is:** a typed `SignDesign` in its own domain entry point, `@ah/products/gabes/domain/signs`. The entry point keeps its tables out of the app's first download.
  - It holds the kind of sign, size in mm, languages in order, text per language, steps (a rules board's steps carry the topic they cover), symbols, theme, logo and photo refs, viewing distance and lighting.
  - `layoutSign` places everything from the design alone, with no hand placement, so a sign keeps its proportions at any size or language.
  - The same SVG is drawn on screen and exported.
- **Templates:** each passes its own checks at its default size and reading distance (3 m for entrance signs, 1.5 m on the course). There is one per kind of sign (23), one per activity on the board and one per course element; with no records, there is one per kind. Their words live in the designer's own copy files, in all three languages. Those files load only with the designer, as the tour's words do.
- **Symbols are this app's own drawings** in the ISO 7010 style. ISO owns its artwork, and the Commons copies carry an uncertain licence. Each symbol notes the ISO 7010 sign with the same meaning, for reference only.
- **Colours within the norm:**
  - Each kind of sign offers only the themes the norm allows.
  - The safety colours use sRGB stand-ins checked against ISO 3864-4's luminance ranges, with the RAL shade to ask a printer for.
  - The venue's own colour is allowed only on boards and directions, and is flagged when it looks like a safety colour.
- **Norm checks, live, stated as guidance and not certification:**
  - what fits;
  - every shown language written;
  - a safety sign has its symbol, of the right frame;
  - symbol size for the distance (ISO 3864-1 distance factor);
  - letter height for the distance (HSE table for warning text; ANSI Z535.2 Annex B, d/300 or d/145 in poor light, for the rest). These are guidance tables, so a short letter is a warning; a symbol too small for the distance (ISO 3864-1) is a failure;
  - signal word present, beside its safety sign, and 1.5 × the message's capitals (ANSI Z535.2 §8.2.3, ISO 3864-2);
  - contrast 4.5:1, or 3:1 when large (WCAG 2);
  - arrow side;
  - the EN 15567-2 topics a rules board must cover (§5, §6.2.3, §6.2.4, §6.3.2);
  - notes for element marking (EN 15567-1), photos on safety signs, and phone numbers.
- **Not confirmed, and flagged in the code:**
  - ISO 3864-1 Annex A's distance-factor values (40 is used, a cautious figure; 100 for escape signs, from EN 1838);
  - the exact proportions of the warning triangle;
  - the content of EN 15567-1 Annex B;
  - the Arabic word for CAUTION;
  - whether Tunisia has adopted ISO 7010.
    Research notes with sources are in the session notes; the clauses' full text should be checked before printing for a certified course.
- **Local first:** designs and images go in IndexedDB (`gabes-signs`), with no migration and nothing sent. The logo and photos stay on the phone and in the files the owner exports. The venue's real logo is never in the repo. A design file (`.sign.json`) moves a sign to another phone.
- **Exports at the real size:**
  - SVG (vector, edit-only marks removed);
  - PNG at up to 300 dpi, capped at 16 Mpx for phones;
  - PDF of one page at the sign's size, with jsPDF loaded only on export.
    The CSP allows `data:` images only, so images and rasterising use data URLs. Text uses the device's fonts; the export panel says so.
- **Weight:** the editor (51 kB), the copy and the domain are lazy. The shared `@ah/ui` controls the editor adds (tabs, select, colour swatch, and the new reorder list) are hoisted into the initial chunk by Angular's chunk optimizer once two lazy chunks share them: +35 kB raw, +7 kB compressed. The error budget is far off.

## Addendum (2026-12-22): the course station badges

- **What the owner asked:** to "generate identical signs" from the park's printed badges, which are round, one per crossing. Each badge has:
  - the station's number on a yellow disc ringed in green;
  - how many people may be on the crossing at once: green rings with a tick for each number allowed, then the next number crossed out in red;
  - "both carabiners on the line", on a yellow disc ringed in red;
  - the crossing itself, in a green ring.
    The climbing wall's badge has no number: its picture is large, with the people limit beside it.
- **A generator, not the board layout:** the badges have no words, so `layoutSign`'s text engine doesn't fit them. `station-badge.ts` (domain, signs entry point) instead holds:
  - a `StationBadge`: number or null, scene, people at once (1 to 3), carabiner disc;
  - a `StationBadgeSet`: name, diameter 150 to 1200 mm, badges, and the owner's pictures by scene;
  - `badgeSvg`, which draws a badge from those fields alone in a 1000 × 1000 box. The parts sit where the printed badges have them, and the colours are the printed ones.
    So every badge of a set matches, and changing one field changes nothing else.
- **Pictures:** each of the 11 crossings has a flat drawing in `station-scenes.ts`, with one climber in the park's look: orange helmet, yellow shirt, blue shorts, a harness. The owner can upload a picture once per crossing, and every badge of that crossing uses it. It stays in the phone's sign database (`images`); the park's own illustrations are not in the repo. A test parses every drawing as SVG: a broken tag makes the browser refuse the image, and the PDF with it.
- **The set:**
  - It starts as the park's printed set: plank bridge, plank steps, net, barrel, hanging discs, hanging logs, swinging steps, sky bike, tube slide and zip line, numbered 1 to 10, then the climbing wall without a number.
  - People at once default by crossing: 2 on bridges and nets, 1 in the barrel, on the bike, the slide, the zip line and the wall.
  - "Make from the course plan" makes one badge per crossing on the plan, in the order of the plan's codes (`SCENE_FOR_KIND`).
  - Two badges with one number are flagged.
- **Where:** `/site/signs/sets/:setId` (`StationBadges`; the park starts with the set `course`, a tour step in the signs chapter points at it), linked from the signs page. It is kept in a new Dexie table, `badgeSets`, version 2 of `gabes-signs`; nothing is sent. Exports are a PNG or an SVG per badge, a PDF of the set with one page per badge at its real size (jsPDF, loaded on export), and the browser's print.
