# Gabes Adventure: AI hand-off

## 0. Where things stand (2026-12-27)

**No branch is waiting** (only this note's own, `docs/gabes-nudge-team-live`).

**Branch `feat/gabes-nudge-team`** (PR #166, merged 2026-12-27, squash `51e329e1`, live the same day, [ADR-0068](../adr/0068-gabes-nudge-the-whole-team.md)): the owner said yes to a button that nudges the whole team at once. **One migration (`20270104120000`) and one new title in the `notices` function, both on hosted since 2026-12-27.** PR #165 (notes only) was in it, and is closed.

- **Database:** `nudge_team(kind, words)` writes one `private.nudge` a person with the same `round`, to everyone else whose role opens the app; once a minute, and one of the sender's forty an hour (`private.nudges_this_hour`, now used by `send_nudge` too). `my_nudges()` made again with `round`, and fifty times nudged instead of fifty rows. PGlite `nudge-team.spec.ts`.
- **App:** the 📣 button at the top of Teammates opens `NudgeDialog` with `'team'` in place of a person; `TeammatesStore.reachable` is who it goes to. `nudgeRounds` and `byAnswer` (domain) make it one line in "Nudges today", with the names under each answer. The bar says "to the whole team".
- **Also fixed:** the demo's forecast skipped up to five hours before its six-hour steps, which failed `tasks.spec.ts` between midnight and 06:00.
- **Help lines** are at most 17 words a step (`build-sync.spec.ts`).

**Branch `feat/gabes-own-nudges`** (PR #164, merged 2026-12-26, squash `449e713a`, live the same day, [ADR-0067](../adr/0067-gabes-own-nudges.md)): the owner asked for the app to be called "Gabes Adventure" on the phone, and for the team to "create their own nudge list like come to the park or emergency meeting". **One migration and a change to the `notices` function, both on hosted since 2026-12-26.**

- **Name:** the manifest, the iPhone title, the icon script and the words that say where to look in the phone's settings. A phone that has the app may keep "Gabes" until it is removed and added again.
- **Database:** `20270103120000_own_nudges.sql`: `private.nudge_words` (80 characters, twenty a person, `everyone` needs `staff.manage`), `my_nudge_words`, `add_nudge_words`, `remove_nudge_words`, `nudge_with_words`; `private.nudge.words` keeps a copy of what was said; `my_nudges()` made again with `words`. PGlite `own-nudges.spec.ts`. `functions/notices/messages.ts` says the words as written.
- **App:** `NudgeDialog` lists the team's and one's own under the five, and writes one; `NudgeWordsList` on the page adds and deletes; both use `NudgeWordsForm`. `TeammatesI18n.said()` is the one place that turns a nudge into a picture and words.

**Branch `feat/gabes-nudge-team-map`** (PR #162, merged 2026-12-26, squash `a4be89f9`, [ADR-0066](../adr/0066-gabes-teammates.md)): the owner asked to "ping other users with a notification like a poke or nudge" and for a "map and gps too so we know each team member place". One page, **Teammates** (`/today/teammates`), for everyone who works in the app. Two migrations and a change to the `notices` function, **live since 2026-12-26** (function, then migrations, then the merge). No new event kind. Two fixes on `fix/gabes-teammates-map-note` (PR #163), each with an e2e test: **on a phone nothing led to Teammates** (its menu lists areas, not pages; the owner couldn't find it), so Today now has a card for it; and the map's note covered its credit on a narrow map. A page added to the Today area must be linked from `build-home.html`.

- **Rules that are part of the feature, not settings:** a place is shared only by the person, from their phone, for 1, 4 or 8 hours; one row each, the last place, never a path; seen by holders of `team.locate` (owner and supervisor to start with), who are named to whoever shares; every page says it while it is on, with Stop. **The app can't read the GPS when it is closed or the phone is locked:** the map then shows the last place with its age.
- **Database:** `20270102120000_team_locate_permission.sql`, `20270102120100_teammates.sql` (`private.nudge`, `private.staff_place`, 7 functions, the topic `nudges`, `push_notice.person`; `save_push_device`, `claim_notices` and `i_am_here` replaced). Every device with notifications on gets `nudges` too. PGlite `teammates.spec.ts`. `functions/notices` words the topic, in three languages.
- **Domain:** `teammates.ts` (kinds, answers, how old a place is, `worthSending`, `nearestLandmark`, `atThePark`, `spreadOut`, `initials`); `TOPIC_RIGHT` may be null: a topic for everyone.
- **Data access:** `teammates/` (`TeammateRemote`, Supabase and the demo, whose people walk about and answer after 4 seconds).
- **Team app `build/teammates/`:** `TeammatesScreen`, `TeamMap`, `NudgeDialog`, `TeammatesBar` (in the frame: a nudge waiting, the place being shared), `TeammatesStore`, `PlaceSharing` (GPS only while the app is in front and sharing is on; goes on after a reload; a Stop with no signal is sent later). `shared/map-layers.ts` holds the map sources the plan used alone.
- **Notifications** is open to the whole team (it needed `bookings.manage`), and a phone set up before nudges existed starts listening for them (`Kept.knew`).
- **Someone whose role has no pages in the app** (operator, supervisor today) is listed as such, with no Nudge.

**Branch `feat/gabes-howto-videos`** (PR #160, merged 2026-12-26, squash `e0641346`, live the same day, [ADR-0065](../adr/0065-gabes-howto-videos-in-the-app.md)): the owner wants the thirty how-to videos "on the platform". They play inside the team app now. No migration, no new event kind.

- **The files** are in the release `gabes-howto-videos-2026-12-26`, published 2026-12-26. Don't delete it: every deploy of the team app downloads them from it and stops if it can't.
- **Team app `build/howto/`:** `HowtoScreen` has two tabs, ours first (`AppVideoList`) and `?tab=build` for the YouTube ones; `WatchScreen` at `/guides/howto/:id` (language, Play, progress, Cancel, what it says to read, previous and next). `fetchVideo` gets the whole file and it plays from memory: the hosting doesn't serve parts of a file, which an iPhone needs. `VIDEOS_OF_PAGE` (`app-video.model.ts`) is what the "?" of each page offers; the search finds them too.
- **Written by a tool, not by hand:** `app-videos.ts`, `app-video-words.ts`, `tools/gabes-demo-videos/published.json` and the pictures in `ops/public/videos/howto/`: `publish.mjs`. `host.mjs` puts the files in the build, in the `deploy` target.
- **In the demo and the e2e** the files aren't there: Play says so and opens the words. `node tools/gabes-demo-videos/host.mjs dist/e2e/gabes-ops --from dist/gabes-demo-videos` puts them in.

**Branch `claude/gabes-adventure-demo-videos-5ae46c`** (PR #159, merged 2026-12-26, squash `b740c70c`, live the same day): the owner asked for a series of demo videos on how to use the app, "specially the parts related to the visitors site", then for "the other lang version" and for the bug found while filming to be fixed. Thirty captioned MP4s, ten each in English, French and Arabic, filmed from the demo builds; and a fix in the team app. No migration, no new event kind.

- **The tool:** [`tools/gabes-demo-videos/`](../../tools/gabes-demo-videos/README.md): `record.mjs` films, `episodes.mjs` is what the hand does, `words.en.mjs`, `words.fr.mjs` and `words.ar.mjs` are everything said and typed. The voice is Windows' own, Chrome encodes: nothing is sent or paid. `--dry` tries every click in seconds, so it also says when a page has changed under a video.
- **Arabic has no voice yet:** this computer has none, and installing one is the owner's to do (the README says how). Its videos are drawn from right to left, with captions that stay long enough to be read and a silent sound track.
- **The videos** go to `dist/gabes-demo-videos/<lang>/`, which git ignores: make them again with the README's commands. Not the same thing as `tools/scripts/gabes-tour-videos.mjs`, the short silent clips inside the app's tour.
- **Demo website only:** `demo-site-api.ts` also takes the films from `localStorage['gabes-site.demo-published']`, and their chairs from its content, as it already did for the texts and the open day.
- **The fix (team app):** on Public website, the bar with Save draft and Publish (`.savebar`) stuck at 0 and slid under the app's header, which sticks too. It now sticks at `--shell-header`, and what sticks or scrolls under it (the page builder's preview, the ticket's, a part of the guide, a field to fix) starts below both: the page measures the bar and gives its height as `--savebar-room`. On a phone the bar is shorter and Undo is an arrow, its word kept for screen readers. The same mistake is fixed on the action log's days, the walls and the sign editor. **Anything new that sticks starts at `var(--shell-header, 4.5rem)`, never at 0.**

**Branch `feat/gabes-conflicts`** (PR #147, from main `691caf82`, [ADR-0057](../adr/0057-gabes-conflict-checks.md), **phase 4 of the owner's plan**): the app says what clashes in the plan before anyone is on site. No migration, no new event kind: `WorkTask` gains three optional fields (`work`, `needs`, `agreed`) and the rest is worked out. **To merge at the owner's yes.**

- **Domain `build/task-checks.ts`:** `taskChecks` (every conflict, by task), `conflictsOf` (one task being written), `planConflicts`, `clashDays`, `busyPeople`, `freeStart`, `weatherGap`, `canAgree`, `GUIDE_WORK` (only what a guide's own "before you start" asks). Clashes: person, place, tool, order, weather. To sort out first: material, permit, palm, closed element.
- **Team app `build/tasks/`:** `PlanChecks` (the service), `ga-task-conflicts` (the lines), in the form (busy names, "Before you save", "Start at HH:MM instead"), on cards, on Today and before a guide's steps. It never blocks saving or starting.
- **Design system:** `ah-check-item` keeps its real checkbox inside the row (`position: relative`): in a dialog that scrolls, the focus landed off screen. `ah-number-field`: a unit no longer touches the border in Arabic. `fix.spec.ts` waits for what it checks instead of 120 ms.
- **e2e:** `tasks.spec.ts`, on a phone and a desktop.

**Branch `feat/gabes-courses`** (PR #143, live 2026-12-23, squash `aba5f0f9`, [ADR-0056](../adr/0056-gabes-courses.md)): the owner asked for courses (safety, first aid, working at heights and whatever comes next), managed in the team app and requested from the website. Settled with the owner: planned dates **and** asking without one; people **and** groups on one form; prices per course (empty = on request); a certificate of attendance only. The `notices` function and both migrations went to hosted on 2026-12-23, before the merge.

- **Nothing about a real course is in the repo.** A kind of course is a row the owner writes (`/courses/course/new`); the demo's are named "Démo · …" and say so. No price, length, instructor or approval was invented.
- **Database:** `20270101120000_course_permission.sql` (`courses.manage`), `20270101120100_courses.sql` (4 tables, `request_course` behind the form guard, `add_course_request`, `plan_course_request`, `give_course_certificates`, `order_courses`; `public_site`, `request_status`, `park_calendar` and `move_planned` now wrap the ones in `private`). PGlite `courses.spec.ts`. The `notices` function words the new `courses` topic.
- **Domain:** `courses.ts` (the team's), `site/courses.ts` (what visitors get, checks and totals), `courseJsonLd` and `coursesJsonLd` in `site-seo.ts`, `course` in `calendar.ts`.
- **Team app:** `build/courses/` (`CoursesScreen`, `SessionScreen`, `CourseEditor`, `CourseStore`), under Visitors; on the calendar, Today, search and notifications; help in three steps and one tour step.
- **Website:** `/formations` with `?c=<slug>` (`courses-page.ts`, `course-detail.*`, `course-form.*`), linked only once a course is on show; the check page answers a course's reference. With the Courses link the header needs 1180 px (`.header.full`): the menu button stays below that.
- **Site forms:** `gs-option-cards` (options that need a line or two, with a badge), `gs-choice-group` `hideLabel`.
- **e2e:** `courses.spec.ts`; 8 team and 3 site addresses in `pages.spec.ts`.

**Branch `fix/gabes-desktop-frame`** (PR #142, merged 2026-12-23, squash `d573eb67`, from #140's last commit `84a52157`): the owner's screenshot of Notifications on a desktop showed the side menu's line stopping under its last icon, and asked for a check of the UI. All 44 pages were measured and looked at, at 1920 px (Arabic, menu folded) and 1440 px (English, menu open). No migration, no new event kind.

- **The frame:** `--shell-header` (4.5rem) on `gabes-shell` is the one header height, read by the menu, the sticky calculator and the calendar. The menu's line is the frame's (`.frame::before`), so it runs down the whole page. The open menu is 16.5rem from 64rem up; the password and signing out are rows like the others, and icons when it is folded.
- **A page outside the frame** (`/sign-in`, `/no-access`, the first `/password`) had no margins at all: the shell gives them back unless the route says `data: { frame: true }` (`framed` in `gabes-shell.ts`). `/account/password` and `/tour` (`OWN_PAGES`, `account/own-pages.ts`) now open inside the frame for whoever has work there (`hasWork` in `park/guards.ts`), and bare for the others.
- **Menu:** `litBy(page)` in `app-areas.ts` lights a page exactly when another page's address is under it (Team stayed lit on the Action log). `team` is a name badge and `stock` a rack: they looked like `visitors` and `park-3d`.
- **Pages:** Notifications in two columns, no empty Level panel, Stock's Add beside its field, `span.muted` without a paragraph's margin, "Asks for 1 night" in sentence case, the password rules not ticked before anything is typed.
- **Arabic:** `isolate()` (`i18n/isolate.ts`) keeps a Latin name's direction in text built in code, `<bdi>` in a template. A film's name was pulling its date apart in Requests; `dir="auto"` turned each line of the action log round on a Latin name.
- **Tests:** `checkFrame()` in e2e `pages.spec.ts` measures every team page (margins; the frame reaches the window's bottom; the menu sits right under the header after a scroll), and "the side menu, folded to its icons".

**Branch `feat/gabes-team-log-and-sessions`** (PR #140, merged 2026-12-23, squash `3efcacbf`, ADR-0055): the owner asked for an action log, better password management, who is signed in, and a resources page. One migration, `20261231120000_team_sessions.sql`, pushed to hosted 2026-12-23 at the owner's yes, after #137's `20261230120000`. No new event kind.

- **Database:** `private.staff_seen`; `i_am_here(device)`, `team_sessions()`, `sign_out_staff(target, one_session)`, `note_password(target, how)`, and `system_health()` with tables, buckets, connections, counts and version. PGlite `team-sessions.spec.ts` (7); the stand-in has `auth.sessions` and `auth.refresh_tokens`.
- **Domain:** `team-log.ts` (`LOG_AREAS`, `logVerb`, `logDays`, `periodStart`), `sign-ins.ts` (`isOnNow` 5 min, `HERE_EVERY_MS` 2 min, `isQuiet` 30 days, `oneTimeTooOld` 7 days), `passwordChecks` / `passwordAllowed` in `access.ts`, `ServerHealth` extended.
- **Data access:** `auditLog(before, limit, AuditFilter)`, `signIns`, `iAmHere`, `signOut`, `notePassword`, in Supabase and the demo (its log has visitors', sign-in and password lines).
- **Team app:** `build/admin/` (`LogScreen` at `/team/log`, `ResourcesScreen` at `/team/resources`, `ADMIN_COPY`), `park/presence.ts` (started by the frame), `account/password-screen.*` for both the first sign-in and `/account/password` (`data.change`), Team's "Signed in now", devices, sign-outs, one-time password age, reset that asks and signs out, Copy. The menu fold button keeps 44 px in a long menu (`flex: none`, also on #139).
- **Design system:** `ah-progress-bar` `hideLabel`.

**Branch `feat/gabes-tasks`** (PR #137, merged 2026-12-23, squash `d45c90f3`, ADR-0054, **phase 3 of the owner's plan**): tasks, approved by the owner on 2026-12-23 with their new kind of record. Migration `20261230120000_build_tasks.sql` pushed to hosted 2026-12-23, before the merge (it only widens what is allowed; without it the server refuses the new events and the phone marks them refused).

- **Domain `build/tasks.ts`:** `WorkTask` (`task.saved`, the owner's) and `TaskProgress` (`task.progress`: started, done, stuck with a note, reopened; in `CREW_KINDS`), `taskViews` (planned, waiting, started, stuck, done, late), `tasksOn`, `openTasks`, `isFor`, `nextSteps`, `taskProblems` (no wait on itself or in a circle), `taskEnd`. `foldBuild` gives `tasks` and `taskProgress`; `recordKey` checks two plans of one task, never two steps.
- **Team app `build/tasks/`:** `TasksScreen` at `/today/tasks` (`?day=`, `?who=mine|all`; the owner sees everyone first, the crew their own), `TaskForm` (in `ah-modal`), `TasksToday` ("Your tasks" at the top of Today), `TaskInRunner` (the runner's `?task=`: the task's name, back to Tasks, "Mark the task done" at the end), `TasksI18n` (words, staff names, durations). `BuildStore.taskViews`.
- **Tests:** domain `tasks.spec.ts` (14), PGlite `security.spec.ts` "lets the crew take a task forward" (1), feature `tasks.spec.ts` (6), e2e `pages.spec.ts` `/today/tasks`.
- **Checked 2026-12-23** on the demo build: planned a task as the owner (time, length, person, guide, place), started it with the guide, walked the guide to its end and marked the task done from there; a phone in Arabic (form, card, no overflow); axe clean apart from the demo banner; no console errors.

**Branch `feat/gabes-site-films-and-filters`** (PR #139, merged 2026-12-23, squash `1d8c9db1`): the owner's screen recording and five asks. No migration, no new event kind.

- **Side menu folds to icons** (`build-layout.*`): a button at its top, `gabes-menu-narrow` in `localStorage`; names stay for screen readers (`.name` visually hidden) and show on hover (`title`). Account and sign-out show only when wide.
- **Navigation bug (Requests and tickets):** the chair tickets view showed under whatever tab was picked. `show(view)` puts it away; it renders only under Cinema tickets.
- **Seats count (one number everywhere):** the live film lets in 50 people (`screening.capacity`) on a plan of 70 chairs, and the built page kept the build day's count ("15 places left"). Domain `nightPlacesLeft(plan, taken, capacityLeft)` is the smaller of the two; the site's programme (asks `taken_seats` per bookable night, says nothing until it knows), the seat page's "N places left" and each zone's "N free" all use it. The team's chair screen frees an expired or lapsed booking's chairs (`holdsSeats`, as the server does) and says the film's limit when it is lower than the free chairs.
- **Ticket filters:** `ticketState(b)` in data access (`to-pay`, `paid`, `booked` = pay at the park, `used`, `cancelled`, `expired`); `ah-filter-chips` with counts and a search (name, phone from 3 digits, code) on the Cinema tickets tab; requests already had their status segments.
- **Website films:** the site already listed every published film not cancelled (on 2026-12-23 the other two films were cancelled, so one showed). Now each night says Tonight, Tomorrow, This week or Soon (`filmSoon` in `page-kit.ts`, home too), and the programme switches between List and Calendar (`ui/film-calendar.ts`: Monday first, a dot on a phone and titles on a big screen, the chosen day's films under the grid).
- **Fixed on the way:** "✓ paid" and "to pay" on a ticket were fixed palette colours, unreadable on the dark theme (axe 2.03:1); the Arabic "places left" now agrees with its number.

**Branch `fix/gabes-field-alignment`** (PR #138, 2026-12-23): the owner's screenshot showed the open day's name box lower and taller than the phone box beside it, and asked for other misaligned boxes to be found. No migration.

- **Cause:** a `.field` that is a grid stretched when its neighbour had a note under it; a label on two lines pushed its own box down; number boxes, steppers and plain inputs were 44, 45, 46 and 48 px high.
- **Design system:** `styles/_field-row.scss`, class `ah-field-row` on the grid that holds the fields (story "Forms/Fields side by side"): labels, boxes and notes each on one line, through `subgrid`. `--field-row-gap`, `--field-row-end`; a component with a `.field` inside joins with `ah-field-host` on its host (`gs-number-stepper` does). `ah-number-field` and `ah-stepper` are 44 px high, like `ah-select`.
- **Both apps:** every grid of fields has the class; plain inputs of the team app are 44 px high. The website's error messages were grey (`.field small` won over `.error-text`): red again. A count that may be 0 shows 0.
- **The check:** `uneven()` in `e2e/src/pages.spec.ts` runs on every page of both apps, with all that folds open, then with each form sent empty. More forms are opened (`tap`, `?new=`), and the open day's sign-up (`publishOpenDay`). The task form's tools row (#147) has the class too, with its remove button on the line of the boxes, and is added in the test (`also`).
- **Traps:** `product-gabes-site` reads style files of the design system that Nx can't see: they are `implicitDependencies` now, or the cache keeps an old build. The e2e reuses a server already running, whatever code it serves: `GABES_E2E_PORT=4351` when another copy is testing.
  **Branch `feat/gabes-site-films-and-filters`** (2026-12-23, from main `88e5662f`, PR open): the owner's screen recording and five asks. No migration, no new event kind.
  **Branch `feat/gabes-tasks`** (2026-12-23, ADR-0054, **phase 3 of the owner's plan**): tasks, approved by the owner on 2026-12-23 with their new kind of record. Migration `20261230120000_build_tasks.sql` pushed to hosted 2026-12-23, before the merge (it only widens what is allowed; without it the server refuses the new events and the phone marks them refused).
  **Branch `feat/gabes-team-log-and-sessions`** (2026-12-23, from `feat/gabes-site-films-and-filters` at `63d2f236`, ADR-0055): the owner asked for an action log, better password management, who is signed in, and a resources page. One migration, `20261231120000_team_sessions.sql`, pushed to hosted 2026-12-23 at the owner's yes, after #137's `20261230120000`. No new event kind.
  **Branch `fix/gabes-desktop-frame`** (2026-12-23, from #140's last commit `84a52157`): the owner's screenshot of Notifications on a desktop showed the side menu's line stopping under its last icon, and asked for a check of the UI. All 44 pages were measured and looked at, at 1920 px (Arabic, menu folded) and 1440 px (English, menu open). No migration, no new event kind.
  **Working branch `feat/gabes-courses`** (2026-12-23, from main `7d10ec75`, [ADR-0056](../adr/0056-gabes-courses.md)): the owner asked for courses (safety, first aid, working at heights and whatever comes next), managed in the team app and requested from the website. Settled with the owner: planned dates **and** asking without one; people **and** groups on one form; prices per course (empty = on request); a certificate of attendance only. PR #143, open. The `notices` function and both migrations went to hosted on 2026-12-23 at the owner's yes; **the merge still needs its own.**

**Branch `fix/gabes-menu-under-banner`** (PR #134, merged 2026-12-23, squash `8c837740`): the owner's screenshot showed the website's phone menu covering its own close button while the open day's countdown banner was on. The menu now hangs from the header (`position: absolute`, `inset-block-start: 100%`) and `--menu-top`, measured when it opens, gives its height. e2e: "leaves its close button in reach under a countdown banner"; the demo site takes what is "published" from `localStorage['gabes-site.demo-published']`.

**Branch `feat/gabes-first-glance`** (PR #135, merged and live 2026-12-23, squash `88e5662f`, ADR-0052, feature 38): the owner asked for the best practices of similar admin dashboards, "tooltips info less click and scrolls", and that anyone understands a page at first glance; they approved the plan in five steps and left the names and order to us. No migration.

- **Areas:** Today, Visitors (new), Site, Guides, from `app-areas.ts` (`group`, `at`: pages that moved keep their address). `/tools` redirects to `/guides`. The side menu folds (`gabes-menu-open`); the tally of who waits is on Visitors.
- **Today:** `VisitorsToday` ("Needs you" with Confirm, WhatsApp, Undo; "On today"; "Coming up"), then the building work.
- **A page's words:** `build/help/i18n/page-help.*`: one line (12 words at most) and three steps for each page; `<ga-lead page="…" />` under every h1, `ga-page-help` behind the "?". `build-sync.spec` checks the lengths and that no page lacks them.
- **Design system:** `ah-hint` (ⓘ), `ah-tips` (the name of icon buttons on hover), `ah-fold-section [summary]`.
- **Shorter pages:** `inParts(list, step)` with `<ga-more>`; camping settings, team, weather, library, signs, knots, how-to videos, season dates. The website's eleven tabs are in four groups (`website/website-tabs.ts`). `ga-rescue-rules` opens on every rescue knot.
- **One page per film:** `build/film/` (`FilmScreen` at `/screenings/:id`, `NightWebsite`, `NightBookings`, also used by Requests) and `screenings/screening-form.ts`; domain `filmLeft`. The website's Cinema tab only lists the nights; publishing the site no longer saves a night's unsaved words (they have their own Save, next to them). `?edit=1` opens the facts, `?back=<day>` returns to the calendar, `/screenings?edit=<id>` still works.
- **Save before leaving:** `ga-unsaved` and `askBeforeLeaving` (`build/shared/unsaved.ts`) on `/website`, `/screenings/:id` and `/camps`: a new page with a Save bar needs both. The page checks its own `dirty` first.
- **Quick search:** `build/search/` (`QuickSearch`, `SearchSheet`), domain `search.ts` (`searchScore`, `searchIn`; `foldForSearch` moved there). `[gaRef]="code"` on a booking's card answers `?find=<code>`: a new kind of booking card needs it.
- **Fixed on the way:** Requests showed an internal number as the name of a film over for two days, first in the list; a guide or a film page kept its old content when only its address changed; "Not paid" on a button that marks a ticket not paid read like a status.
- **The rules (`e2e/src/pages.spec.ts`, `AT_FIRST`):** on a phone, 170 words at most in the first screen, something to do there, one main button, seven screens at most, Save in view.
- **Checked 2026-12-23:** unit (team app 338, domain 597, design system 166), Storybook 867, and every browser test (599, 7 skipped) on a phone, a tablet and a desktop.

**Branch `feat/gabes-calendar`** (PR #133, merged 2026-12-23, squash `9f7f519e`, ADR-0051, feature 37): the owner asked for "a calendar to manage everything like movies reservation camping and other events", the experience first and the interface right in every edge case. Live, with migration `20261229120000_calendar.sql` on hosted. On 2026-12-23 the published site has camping and one open camp; its phone, WhatsApp and email are still empty.

- **Domain `calendar.ts`:** `CalendarItem` (film, camp, visit, event, openday), `readParkCalendar`, `itemsOn`, `flagsOf` / `toLookAt`, `canMove`, `parkEvents` (weekly copies), `teamBookingInput`. `ReservationRequest` has `phone: string | null`, `agreedTime`, `source`; `dayAndTime` words a day with its hour.
- **Database:** see `supabase/README.md`, "The calendar". `request_status` also returns `time` (the visitor's check page says it).
- **Data access `calendar/calendar-remote.ts`:** `SupabaseCalendar`, and `DemoCalendar`, which reads the demo's own films, camps, requests and open day.
- **Team app `build/calendar/`:** `CalendarStore` (months in memory, `need`, `refresh`, `run`, `opened` when a page shows it), `CalendarScreen` (views, address, sheet), `CalendarDay`, `CalendarItemLine`, `CalendarSheet`, `CalendarMove`, `CalendarBooking`, `CalendarEvent`, `CalendarAdd`, `VisitorsToday` (on Today, ADR-0052), `CalendarBack` / `CalendarReturn` (`?back=<day>` on Movie nights and Camping). Opening a sheet is one step in the history (`state.sheet`); closing goes back, so the phone's Back works. The frame gives `/calendar` 90rem (`is-wide`).
- **Design system:** `ah-month-grid`, `ah-filter-chips`, the `special` tone, `data-autofocus` in `ah-modal`. Prettier adds a trailing comma to arrow functions in template events: use methods.
- **Tests:** ui `month-grid.spec.ts` (17) and `filter-chips.spec.ts`, domain `calendar.spec.ts`, PGlite `calendar.spec.ts` (12), data access `calendar-remote.spec.ts` (3, and 4 on a real local stack: `GABES_SUPABASE_URL`, `_ANON_KEY`, `_SERVICE_KEY`), feature `calendar.spec.ts` (26), e2e `calendar.spec.ts` and the page checks.

**Branch `feat/gabes-camping`** (PR #132, merged 2026-12-22, squash `14738406`, ADR-0050): camping as an activity, the camping site's settings, and what it takes to organise a camp. Live, with migrations `20261228120000_camp_permission.sql` and `20261228120100_camps.sql` on hosted. On 2026-12-23 the published site still had no camping: the owner has to publish it.

- **After it is live, the owner:** Website → Activities → "+ Camping", then Publish (the published site was saved before camping's texts existed); Camping → The camping site: capacity, tents, prices, then "Show camping on the website".
- **Domain:** `site/camping.ts` (settings, public camps, booking, `campTotal`; both apps), `camps.ts` (tents `placeEveryone` / `tentProblems`, supplies, roll call, `nightsWeather`, `campTodos`), `camp-plan.ts` (the ready-made plan in three languages).
- **Database:** `camp_site`, `camp`, `camp_booking`, `camp_roll_call` (append-only), `save_camp_plan` (version check), `add_camp_booking`, `camp_from_request`, `book_camp` (anon, guarded). `public_site()` is now a wrapper: **edit `private.public_site()`**; `private.public_camping()` adds `camping`. `private.request_reservation` takes `nights`. References are unique across the three forms (`private.new_reference`).
- **Team app `build/camps/`:** `/camps`, `/camps/:id`. `CampStore.changePlan(id, change)`: `change` may run again on a newer plan, so find rows by id. The printed sheet is `camp-sheet.ts` (print only). Requests: "Make their camp". Website → Activities: `readyActivities()` offers any built-in activity the site lacks.
- **Website:** `pages/camping-block.*` on the activity page of kind `camping`, words in `i18n/camping-copy.ts`; the booking form asks for nights when camping is chosen.
- **Tests:** domain `camps.spec.ts` (25), PGlite `camps.spec.ts` (17), feature `camps.spec.ts` (22), e2e `camping.spec.ts` + the page checks.

**Branch `feat/gabes-push-and-icon`** (PR #131, merged 2026-12-22, squash `4da448c9`, ADR-0049, feature 17 for bookings): the owner asked for the app's icon to match the logo, and for a notification when someone books. Live, with migration `20261227120000_push_notices.sql` and the Edge Function `notices` on hosted. With a local stack running, the Supabase CLI talks to that one unless told `--remote`.

- **Icon:** `node tools/scripts/gabes-icons.mjs` draws every icon of both apps from the logo (cream paper, the logo as large as a round mask allows). File names end in `-v2`: raise `VERSION` with a new drawing, so installed phones notice. An installed iPhone app keeps its old icon until it is removed and added again; Android takes a day or two; desktop Chrome never updates one.
- **Database:** `push_device` (own rows only, never the keys), `save_push_device`, `private.push_setup` (token, keys, the function's address), `private.push_notice` (what waits). Triggers `tell_team` on `reservation_request`, `cinema_booking` (online), `open_day_signup`; errors are swallowed. `claim_notices` / `finish_notices` / `push_keys` for `service_role` only. A new topic: the two topic checks, `push_topic_right`, a trigger, `messages.ts`, `domain/notifications.ts` and the copy.
- **Supabase's API roles refuse an update or delete without a WHERE** (`safeupdate`, error 21000); PGlite doesn't. Found by running on a real stack; `notices.spec.ts` now reads the migration for it.
- **Function `functions/notices/`:** `index.ts` (nudge, `key`, `test`), `deliver.ts`, `messages.ts` (three languages, no name or phone), `web-push.ts` (a copy of `libs/shared/push-sender`).
- **Team app:** `/notifications` (`build/notifications/`), the invitation on Requests, `?view=` on Requests, `TeamNotifications.keep()` once a day, `ParkSession.onSignOut`.
- **Tests:** PGlite and pure `notices.spec.ts` (21), feature `notifications.spec.ts` (13). Checked end to end on 2026-12-22 on a throwaway Supabase stack with real Chrome and Google's push service: a visitor's request reached the browser in 0.75 s. Not tried on a phone.

**Branch `feat/gabes-form-protection`** (PR #128, merged 2026-12-22, squash `3bcad846`, ADR-0048, feature 35): the website's three public forms need a solved puzzle and room left for the connection. Live, with migration `20261226120000_form_protection.sql` pushed after the deploy.

- **Database:** `form_challenge()` (anon) hands out a signed sha256 puzzle (20 min, `max` from `private.form_guard.hardness`, 100,000). `book_seats`, `request_reservation`, `sign_up_open_day` moved to `private` unchanged; public wrappers with `proof jsonb default null` call `private.guard_form` (proof: `check-failed`; then `private.limit_client`: `too-many-tries`, limits in `private.form_limit`: 10 per 10 min, 40 a day, 4 bookings a night per connection). Connection = HMAC of `cf-connecting-ip` / first `x-forwarded-for` / `x-real-ip`, kept a day in `private.form_hit`. pgcrypto in `extensions` (PGlite loads `contrib/pgcrypto`). Edit the forms in `private.*` from now on.
- **Website:** domain `site/form-proof.ts` (`solveChallenge`, `FormProver`, `sendWithProof`); `LiveSiteApi.guarded` sends with the proof, retries a refused one once, sends without on 404/no puzzle; pages call `api.prepareForm()` after first render; error kind `tries`.
- **Tests:** PGlite `public-site.spec.ts` "protection on the public forms" (6; puzzles made easy with `hardness = 1` and `PROOF` for the other tests), domain `form-proof.spec.ts` (9). Checked once on `supabase/postgres:17.12.0.002` + PostgREST v16.5 in throwaway containers (404 `PGRST202` for an unknown argument, solved proof 200, replay `check-failed`, `x-forwarded-for` counted).

**Branch `feat/gabes-ticket-print`** (PR #130, merged 2026-12-22, squash `fe4c2934`; ADR-0046 addendum): the owner printed a visitor's ticket (PDF) and asked for it to look more professional. No migration.

- **Every ticket** (`gs-ticket`, so the website, the chair tickets and the designer's preview): a label over each detail (`ticketFieldLabel`), the short details two by two (`DETAIL_FIELDS`), the logo next to the park's name, one 24-hour clock (`ticketWhen`, `payByLabel`), the time kept with its day (`.tail`). The logo sits on a plate on dark paper and is blended into light paper (`darkPaper`). Both apps and the Storybook now bundle Oswald and Nunito (`@fontsource-variable/oswald`, `@fontsource-variable/nunito`, OFL; not Bebas Neue, which has no lowercase) for the `display` and `rounded` lettering: Android has neither, so the owner's print fell back to plain text. The live logo is the owner's uploaded JPG with a white background; removing the upload would bring back the transparent built-in one.
- **The website's printed page** (`TicketCard`, print-only parts): a header (logo, name, "Movie ticket", address and contact), the ticket at its size in a dashed frame, "Good to know" (pay by and how, only while unpaid; the QR code; who to ask), and the ticket's address at the foot. The screen's pay box, the save hint and the buttons are not printed. The price shows '' when a time to pay is set and the total is unknown (callers pass '' for no price).
- **Tests:** domain `ticket-design.spec.ts` (labels, `darkPaper`, `ticketWhen`, the 24-hour pay-by), site-ui `ticket.spec.ts` (12), e2e "prints the ticket as a page of its own" (site), and the chair tickets' labels (team).

**Branch `feat/gabes-ui-pass`** (PR #129, merged 2026-12-22, squash `2dae85ba`): the owner asked for a page-by-page test that the UI isn't breaking, big sections that fold, clear buttons, and one design system. No migration.

- **The check:** `apps/products/gabes/e2e/src/pages.spec.ts` opens every page of both apps (team app 48 visits in fr and ar, website 28 in fr, ar, en, including a made-up address) on a phone, a tablet (new Playwright project `tablet`, 768 × 1024, touch) and a desktop: 366 runs. Each page must have nothing past the screen's edge (`wide`), no text cut by its box (`cut`) or spilling out of a button, link, tab, chip or heading (`spills`), no tap target under 32 px on a touch screen (`small`; 24 px inside `[data-dense]`, a cinema's seats; skipped for inline links in a sentence and for `[data-equivalent]` shortcuts), no button the browser drew (`unstyled`), and axe WCAG 2.2 AA. It also reports, without failing, an h2 section outside a fold that stays over 1.5 screens (`long`). `GABES_PAGES_OUT=<folder>` writes a full-page screenshot and the findings per page. Visits can make an item first (`make: 'tap' | 'form'`) and follow links (`pick`). The e2e config blocks service workers: on localhost Angular's holds every request until the whole app is cached, and each test is a new browser, so a tap's lazy page could time out (CI's one retry hid it).
- **Design system (`@ah/ui`):** `.ah-back-link` (← or → in Arabic, 44 px) and `.ah-text-link` (32 px, 44 px on touch), story "Actions/Links"; every back link of the team app uses it. Segments are 44 × 44 on touch; `summary` is 44 px on touch and has a pointer; the badge wraps to a rounded box instead of cutting its text; the reorder list's rows can't widen the page.
- **Folded:** the station badges' stations and pictures, the Website page's Dates and page builder, the walls' hold library and videos (folded by default; `/site/walls#library` opens it). The public website's marketing sections (activities, groups, an offer's activities) stay open on purpose: visitors scroll a public page, and folding what the park sells hides it.
- **Fixed on the way:** sign editor had no h1 and its reorder rows widened the phone; Website season dates scrolled a tablet sideways (container query now); the website's footer and language links, the check and arrow links are 44 px on touch; axe label-content-name-mismatch on the plan's north button, video posters and the ticket designer's block buttons; decorative material pictures no longer claim to be images; ticket labels in the accent colour failed contrast (they stay in the ink); seat numbers pick dark or white ink on the zone's colour; grey text on the seats page; the seats page's date kept its time on the same line.

**Branch `feat/gabes-tickets-per-film`** (PR #127, 2026-12-22, ADR-0046 and ADR-0047; auto-merge on at the owner's word, after #126): the owner asked for a ticket per film, prints at the ticket's size, a ticket that fits its content, the park's logo, folding sections, a calmer Website page, and problems that lead to their field. No migration.

- **A ticket per film:** content `tickets.films` (`{ film, design }`, ≤ 40, keyed by `filmKey(title)`); `designFor`, `filmTicket`, `withFilmDesign` in `domain/site/ticket-design.ts`. The designer's "Ticket for" lists the default and the nights' films (the Tickets tab now loads the nights); "Give this film its own ticket", "Use the film's poster", "Back to the default ticket". Each night on the Cinema tab says which ticket it prints and opens it ("Design its ticket"). The site's `TicketCard` and the chair sheet use `designFor`.
- **Size:** `gs-ticket` no longer has a fixed `aspect-ratio`: the paper's shape is its least height (`--h-per-w`), and content makes it taller. That fixed the visitor's ticket on phones, which cut the date, the second seat and the code (live bug, screenshot 2026-12-22). The code never wraps and shrinks in the stub. `printedSize()` measures it; `printTicketPages(size)` (site-ui `ticket-print.ts`) prints one ticket a page at that size. The designer says "Prints at W × H mm" and warns when it grew past its paper; the chair sheet prints on ticket-size pages or "A4 sheets, to cut" (`gabes-chair-print-on`).
- **Logo:** the owner's logo, made transparent (house kept white), is `site-ui/src/brand/gabes-adventure-logo.png`, copied to `/brand/` by both apps (ngsw caches it). The site's header and footer, both apps' favicons and PWA icons, the team app's `ga-mark`, and the ticket's logo block (now visible by default; `BUILT_IN_LOGO`, `siteLogo(content)`). `park-mark.ts` is gone.
- **Calmer Website page:** "Write in" (`WebsiteI18n.editLang`, `gabes-site-edit-lang`; default the app's language): one box per text, the other languages as chips (✓ written, ! missing) that open in place. Texts grouped by page part in folds with "n to finish"; questions and reasons fold to one line; search engines folds away. The designer's sections fold with summaries; one block's settings open at a time.
- **Show me the fix (ADR-0047, `@ah/ui` `lib/fix/`):** `FixLocator` (provided by the page), `[ahFixAt]`, `ah-fix-list`, global `styles/_fix.scss`; `ah-fold-section` and `ah-accordion-item` open on `ah-reveal`. The Website page tags its 79 `setAt` fields and list items; `website-fixes.ts` words each problem (where · what); the resolver opens the tab and the film's ticket; "What to fix (N)" sits next to Publish. `ga-loc-field` opens the language a problem is in and marks empty required boxes `aria-invalid`.
- **Tests:** domain per-film and logo (75 in `site/`), site-ui `ticket.spec.ts` (5), ui `fix.spec.ts` (8), feature `website-fixes.spec.ts` (4) and `website-screen.spec.ts` (30: one-language boxes, chips, a film's own ticket, its chair tickets, Show me). e2e: designer folds; "what stops a publish is shown in its box, glowing"; the visitor's ticket has nothing cut off and its code on one line.

**Branch `fix/gabes-picture-previews`** (PR #126, merged 2026-12-22, squash `2f9d2670`): the owner said pictures didn't show after upload. The upload worked; the team app's CSP blocked the picture. Its `img-src` had no `https://jhnvdtigogfztcxkbldj.supabase.co` (the `site-media` bucket), though its `media-src` and `connect-src` had it and the website's `img-src` did. The ops deploy now passes `--img` for it, as the site's does. e2e `hosting.spec.ts` reads both apps' deploy commands: every Supabase project in `--connect` must be in `--img`. (The e2e demo builds keep photos as `blob:` addresses and are served with `--headers-only`, so no browser test could see this.)

**Branch `feat/gabes-gate-scan`** (PR #125, ADR-0045, feature 28): merged (squash `49f2e8a7`) and live 2026-12-22, after #124 merged (squash `62de5149`): movie tickets scanned at the gate, offline first. Not yet tried on a real iPhone. **Hosted database ready:** `20261225120000_ticket_scan_permission.sql` and `20261225120100_ticket_scan.sql` were pushed on 2026-12-22 at the owner's OK (from this worktree, linked by copying `apps/products/gabes/supabase/.temp` from the gabes-season-decor worktree). The live app ignores the new permission until this deploys.

- **Permission `tickets.scan`** (owner, supervisor, operator). Conflicts need `bookings.manage`.
- **Database:** `gate_night(screening)` gives the night's tickets without phones (and frees lapsed ones first). `record_ticket_scan(...)` is idempotent by scan id; it locks the night then the booking; the first scan received uses the ticket (`used`, `used_at`, `paid_at`) and answers `admitted`; later ones are `duplicate`, and cancelled, expired or lapsed ones are `refused`, kept in `ticket_scan`. `scan_conflicts()` / `resolve_scan_conflict(scan, note)`. `screening.ticket_entries` (people let in with a ticket; only a scan changes it) now counts in the door's capacity rule (`private.door_count_allowed` replaced) and on Soirées cinéma (`headcount(id, counts, from)`).
- **Phone:** Dexie v6 (`gateNights`, `scanOutbox`). `ScanOutbox` keeps sent rows so the phone knows what it let in; `CheckSync.saveScan` / `scansOf` / `waitingScans` (queue kind `scan`). `GateStore` lists today's and the next 7 days' nights and downloads each list; lists go 36 h after their night. Domain `gate.ts`: `ticketCodeFrom`, `gateVerdict`, `gateCounts`.
- **Pages:** `/gate` (account menu, `GateScreen`: nights to get ready, "À vérifier" for `bookings.manage`) and `/gate/:screeningId` (`GateNightScreen`: camera with `ga-ticket-scanner`, which keeps reading: `BarcodeDetector` on Chrome for Android, jsQR (`jsqr@1.4.0`, lazy, CommonJS allowed in the ops app) on iPhones and desktops; typed code; a paid ticket comes straight in, an unpaid one shows what to collect first; the list is refetched every minute and after each send). Copy in `build/gate/i18n/gate-copy.{en,fr,ar}.ts`; tour step `build-gate` (77 steps).
- **Demo:** three tickets on `demo-screening-1`: DEMG7TQ2 (paid, 2 people), DEMG4WP8 (unpaid, 12 DT), DEMG9KX3 (cancelled).
- **Tests:** PGlite `public-site.spec.ts` gate (4) + door capacity with ticket entries (1); domain `gate.spec.ts` (11); data-access demo gate + `ScanOutbox`; feature `build/gate/gate.spec.ts` (5) and `ticket-scanner.spec.ts` (jsQR reads a uqr-made ticket QR, light or dark); e2e "movie tickets at the gate", "scanned with the camera" (a canvas stream as the camera, no `BarcodeDetector`, so jsQR reads it) + `/gate` pages fit the screen.
- **Hosted database:** #124's `20261224120000` and the two gate migrations are all pushed (2026-12-22). `gate_night` refuses an anonymous call (42501).

**Branch `feat/gabes-ticket-hold-and-design`** (ADR-0044): a time to pay for website movie bookings, and the owner's ticket design. **Migration `20261224120000_ticket_payment.sql` must be pushed to hosted before the merge deploys** (the team app selects `pay_by`, `paid_at`, `lang`, `pay_within_hours`). The owner chose "pay at the park or by transfer, staff marks paid" and "one design for printed and online tickets".

- **Time to pay:** `screening.pay_within_hours` (Website → Cinéma, per night). `pay_by = least(now()+h, starts_at)`. A lapsed booking (`private.lapsed`) is treated as gone by `booked_people`, `taken_seats` and `get_ticket` (status `expired`). Its chairs are released lazily by `private.release_unpaid` inside `book_seats` and `print_chair_tickets`; there is no cron job (free plan). `set_booking_paid` (bookings.manage) refuses expired or lapsed bookings. Printed tickets are paid at print, and a used ticket is paid at the gate (trigger). The team's list has Mark paid, Not paid and a WhatsApp reminder (`replyPay`, in the visitor's `lang`).
- **Ticket design:** `domain/site/ticket-design.ts`, content key `tickets` ({ payNote, design }), checked by `ticketProblems`: ink contrast ≥ 4.5, used accent ≥ 3, QR or code shown. Receipt rolls print black and white in one column. A shared `gs-ticket` in `site-ui` draws it for the website ticket (`TicketCard`), the chair-ticket sheet and the designer preview. The designer is `ticket-designer.*`, the Website tab "Tickets"; it keeps a `linkedSignal` of the settings so quick edits stack. Storybook: "Gabes Adventure/Movie ticket".
- **Tests:** PGlite `public-site.spec.ts` "a time to pay" (6), domain `ticket-design.spec.ts`, data-access `holdsSeats` and mark-paid, feature designer and mark-paid specs, and e2e: the site's booking shows the 6 h note and "À payer avant"; the team designs the night preset, gets the contrast warning, and the chair sheet prints with the design; the team marks a booking paid.
- **Course station badges (same branch, 2026-12-22, ADR-0035 addendum):** the owner sent the park's round station badges and asked to generate identical ones. `domain/signs/station-badge.ts` + `station-scenes.ts` draw a badge (number, people at once with the next number crossed out, the carabiner disc, the crossing's picture) in a 1000-unit box. `/site/signs/sets/:setId` (`StationBadges`; the park starts with the set `course`, a tour step in the signs chapter points at it) edits the set, takes the owner's pictures per crossing (IndexedDB only), and exports PNG, SVG, a real-size PDF and print. It is stored in a new Dexie v2 table, `badgeSets`. Tests: domain `station-badge.spec.ts` (jsdom: parses every scene), feature `signs.spec.ts` "the course station badges", e2e "the course station badges".
- **Chair-ticket sheet on phones:** the `.chairs`/`.pick` grids had `auto` columns, so a row of chairs widened the whole page. The phone zoomed out and taps landed on chairs instead of the print button. They are now `minmax(0, 1fr)`, the sticky print bar sits above the bottom bar, and the e2e test checks the page doesn't scroll sideways.
- **Found by the Storybook baselines (2026-12-22):**
  - `gs-ticket`'s bites, corners and borders were in `cqi` on the `.ticket` itself. A container can't measure itself, so they followed the page's width, and the bites cut into the chair number. The host is now the size box (`container-type`, `--w-mm`), and the bites sit at the ends of the tear line when the ticket has a stub.
  - In Arabic, a code or chair was a `dir="ltr"` span, which aligned it to the left; it is now a `<bdi>` inside the value.
  - Storybook resolves `@ah/...` paths only for files a tsconfig includes, so site-ui's `tsconfig.lib.json` no longer excludes `*.stories.ts` (as system-design/ui).
- **Axe in e2e:** `expectAccessible` runs finite animations to their end first; the home hero's 0.9 s fade-in made its "Réserver" button fail colour contrast now and then.
- **Also on 2026-12-22:** #122 and #123 merged. The main deploy of #122 failed only on the portfolio worker (Cloudflare API code 10013 on its assets upload, on Cloudflare's side). A `workflow_dispatch` with `deploy_all=true` redeployed every app (run 50977553991).

**Branch `fix/gabes-site-phone-menu`** (PR #123, merged 2026-12-22): the website's phone menu showed only « Accueil », then the page.

- **Cause:** the header's `backdrop-filter` makes it the containing block of the menu's `position: fixed`, so `inset: var(--header-h) 0 0` measured from the header and the menu was ~132 px tall. The frosted glass now sits on `.header::before` (z-index -1), so the menu fills the screen under the header again.
- **Tests:** `site.spec.ts` "the phone menu": the open menu reaches the bottom of the screen, is opaque, its last link scrolls into view, in fr/ar/en; a link opens its page and closes the menu. Proven to fail before the fix (menu bottom at 132 px of 838). The language-picker test now taps the header's switch (`header .langs a[hreflang="en"]`): the footer's sits behind the open menu.

**CI cause found on #122 (commit `93263aff`):** an earlier site build in the same CI job (not offline) fills `published.json` from the live database, and `GABES_SITE_OFFLINE=1` keeps what the file holds, so the demo site was built with the live films and no open day. `start-demo.mjs` now writes the committed snapshot (`git show HEAD:`) before each build, retries if it was rewritten during the build, and puts the file back afterwards. Reproduced locally with live content in the file: 45 of 46 passed, and the one left was the language-picker test above.

**Branch `fix/gabes-cinema-and-e2e`** (PR #122, merged 2026-12-22): films reach the website, and an end-to-end suite for visitors and staff. No migration.

- **The bug the owner hit ("several films, 0 on the site"):** a film made on Soirées cinéma starts off the site (`screening.published` defaults false). The Website page's Cinéma switch only changed the page; it took that night's "Enregistrer cette soirée" to save, Publier ignored it, and leaving the page lost it. Now:
  - the switch saves at once (`setNightOnSite`), with "« … » est maintenant sur le site" and a count "n soirée(s) à venir sur le site, sur m";
  - Publier also saves any night edit still waiting (poster, story, trailer);
  - the Cinéma tab reloads its nights each time it opens;
  - Soirées cinéma has a "Mettre sur le site" switch when planning or editing (on for a new film; an old one keeps its state), and each coming film shows "Sur le site" / "Pas sur le site" with a link to its poster and trailer.
- **Demo:** `DemoSiteAdmin(now, parkNights)` lists the demo park's own films, as the real database does (one `screening` table seen from both pages). `SITE_ADMIN` passes them in.
- **Site fixes found by the e2e tests:**
  - after a refused send, the booking form now scrolls to the first thing to fix (it ran before Angular drew the errors, so nothing moved on the first try); `afterNextRender` also for the scroll to the top after sending;
  - the home page's map link is named with the text it shows (WCAG 2.5.3);
  - grey text (`rgb(36 21 44 / 55–65%)`) on the check, ticket and info pages, the hours table and cards failed contrast; now `color-mix(in oklab, var(--ink) 80%, transparent)`.
- **Demo site preset:** the demo site reads `localStorage['gabes-site.demo-published']` (a `public_site()` answer) so a test or the tour can show an open day or offers; the demo nights stay.
- **E2E:** new project `apps/products/gabes/e2e` (`product-gabes-e2e`, see its README). It builds both demo apps, serves them under their real headers (site: 404 page and YouTube as deployed), and runs 21 scenarios on a Pixel 7 and a desktop (42 runs). Run: `pnpm nx e2e product-gabes-e2e`. CI runs it through `nx affected -t e2e`.
- **Phone check:** every site page in fr, ar and en at 320, 375 and 768 px: no sideways scroll.

**Branch `feat/gabes-site-forms`** (PR open): the website's form controls are one library, in the Storybook.

- New lib `libs/products/gabes/site-ui` (`@ah/products/gabes/site-ui`, prefix `gs`): `gs-step-card`, `gs-number-stepper`, `gs-choice-group`, `gs-toggle-chips`. They read the site's `--accent`, `--ink`, `--gs-radius`… and fall back to the tokens.
- The booking form (`book-page`) uses all four; the open-day sign-up uses the stepper. Their copied styles are gone.
- Fixes: four time-of-day choices make two even rows on a phone (not three and a lone "Peu importe"); − and + stop at the limits and are read as "One person fewer / One more person" (`ui-copy` `common.onePersonFewer/More`); an emptied people box stays empty.
- Storybook: "Gabes Adventure/Site forms" (6 stories; the lib is in `.storybook/main.ts`, the Storybook's tsconfig and implicit deps). Baselines made with `node tools/scripts/visual-baselines.mjs`.

**Branch `fix/gabes-mobile-headers`** (PR open): phone headers.

- Site: under 30rem the header shows the park's mark alone (name for screen readers), so the menu button no longer sits off a 375 px screen.
- Team app: the bottom bar's columns are `minmax(0, 1fr)`; under 24rem the top bar drops its spacer and tightens, so the language list fits at 320 px. The Website page's two head buttons share one row; the season date rows stack on a phone.
- Checked: no sideways scroll at 320–768 px in fr, ar and en, on 10 team-app pages and 5 site pages.

**Branch `feat/gabes-website-guide`** (PR open): a site guide and tour steps for the Website page.

- `website/website-guide.ts` (+ `i18n/website-guide.{en,fr,ar}.ts`): the Guide tab, 11 parts in the order of a first setup; each opens its tab and has "Show me" (`WizardService.startAt(stepId)`).
- The Website page opens a tab from `?tab=<id>` (the guide's links, the tour's steps).
- Tour: the `website` chapter gained 13 steps inside the page (`website-publish` … `website-cinema`, targets `website-savebar`, `website-view`, `website-guide-button`, `website-tabs`, `website-panel`, `website-builder`) and `requests-tabs`. The whole tour is 75 steps now (`tour-screen.spec.ts`). No demo videos for the new steps yet.

**PR #117** (`feat/gabes-offers-open-day`, merged): part 4 of 4, [ADR-0043](../adr/0043-gabes-open-day-countdowns-bundles.md): an open day with sign-up, countdowns, and bundles (offer price, saving, last day).

- Domain `promos.ts` (+ `promos.spec.ts`); `SiteContent.openDay` / `countdowns`; `SiteOffer extends OfferDeal`; sections `openday` (under hero) and `soon`; `shownOffers(c, now)` hides ended offers.
- Migration `20261223120000_open_day.sql` (table `open_day_signup`, `sign_up_open_day`, `request_status` and `public_site` replaced, `openDayTaken`). Pushed to hosted 2026-12-21 (owner's OK); live `public_site` returns `openDayTaken`.
- Team app: Requests "Open day" tab (came/cancel/restore, WhatsApp); Website tab "Open day and coming soon"; offer price fields.
- Site: `/fr|ar/portes-ouvertes`, `/en/open-day` (`open-day-page`), `gs-countdown` (ticks in the browser only), the banner line with the countdown, home sections, deal on `gs-site-card` and the offer page (ended note), check page label.
- Preview with a sample open day: copy a partial `published.json` with `openDay` / `countdowns` / offers by slug, build `-c demo` offline, then `git checkout` the file. Never commit it.

**Branch `fix/gabes-cancel-button-check-camping`** (on main after #115): fixes the owner asked for from a screenshot on 2026-12-21. No migration.

- **Cancel button:** `button.danger[ahButton]` in `build/build.scss` was filled red, and Requests and tickets' own `.danger { color }` made it red on red (blank). It is now outlined: red text and border, a light red on hover, on every screen that uses it.
- **Seats as people read them:** `seatsLabel(ids, plan, lang)` in `trailers-tickets.ts`: "A4, A5, A6" in order, zone names only when a booking spans zones; used on the cinema tickets list (was "chairs:A6"). "1 personne" / "1 person" / Arabic dual and plural.
- **Check my booking from anywhere:** the site header has a ticket button to the check page ("Ma réservation" on wide screens, icon on phones), the phone menu a "Suivre ma réservation" link, and the home page's booking band a line "Déjà réservé ? …".
- **Offers name their activities:** `SiteOffer.activities` (slugs, max 12, `MAX_OFFER_ACTIVITIES`); empty keeps the old page. `offerActivities(c, o)` gives the shown ones in order. The offer page shows them under "Les activités de cette offre", and its quote button passes `?k=…&a=slug,slug`, which the form now reads as a list. Team app: chips under each offer (`toggleOfferActivity`). Defaults: team building = ropes, zipline, paintball, cinema, camping; schools = ropes, climbing, archery, camping. Saved content without the field takes the default list for that slug.
- **Camping:** new `SiteActivityKind` `'camping'`, a tent drawing in `activity-art.ts`, and a default activity `camping` (three languages). The live content has its own list, so the owner adds it on Website → Activities (kind Camping) before it shows on the live site.
- Test speed: `guides-hub.spec.ts`'s `until()` with no condition now stops when the page holds still 3 rounds (it ran all 60 every time; the runner tests went past 5 s on slow machines). Those tests now take about 0.5 s each.
- Checked: domain 481, feature 208; lint, stylelint, format; both builds. Browser: Cancel button outlined in light Sand; seats "B4, B5"; team building's activities and the form's pre-picks against the live content; header in fr (wide) and ar (375 px, no overflow); the offer chips toggle.

**PR #114** (`feat/gabes-chair-tickets-trailers`, on main after #113): part 2 of 4. Next: part 3, the design engine (new ADR), then part 4, offers, open day and countdowns.

**Branch `feat/gabes-site-design-engine`** (on main after #114): part 3 of 4, the design engine ([ADR-0042](../adr/0042-gabes-site-design-engine.md)). Next: part 4, offers and bundles, the open day with sign-up and a limit, countdowns.

- **Domain:** `site/site-design.ts`: section looks (tone, width, room, alignment), the owner's sections (`custom-…` ids; layouts text, photo-start, photo-end, banner, cards, quote; a button), six templates, the site-wide font and corners, readers and checks (`bad-link`). `SectionSetting` gained optional `style` and `custom`; `SiteLayout.design`; `pageSections(c)` for the home page. Old content reads unchanged.
- **Team app:** `build/website/page-builder.*` (`ga-page-builder`) replaces the Layout tab's up/down list: palette (drag in or tap), `ah-reorder-list` for the order, a sketch in the season's colours, the picked section's editor.
- **Site:** every home section sits in a `.blk` with data attributes; the styles are global (`styles.scss`); `ui/custom-section.ts` draws the owner's sections; the shell sets `data-font` / `data-corners` on `<html>`.
- No migration: the content stays one document.

**PR #114** (merged 2026-12-21): part 2 of 4, chair tickets and trailers.

- **Chair tickets:** `build/website/chair-tickets.*` (`ga-chair-tickets`), opened from Requests and tickets, Cinema tickets, per coming night. RPC `print_chair_tickets` holds each chair as a `source = 'printed'` booking with no phone (`cinema_booking.phone` is now nullable for printed ones only). `qrPath` moved to the domain (`trailers-tickets.ts`), shared by the site's `gs-qr-code`.
- **Trailers:** `screening.trailer_youtube` / `trailer_video_url`, bucket `site-video` (MP4, 50 MB), `site_storage_used()`; `public_site()` returns `trailerYoutube` / `trailerVideoUrl`. Team side `build/website/trailer-field.ts`; site side `ui/trailer-player.ts` (dialog, loads on tap). `prepare-hosting.mjs` gained `--media <origin>`; the site now passes `--youtube --media <supabase>`, the team app `--media <supabase>`.
- Migration `20261222120000_chair_tickets_trailers.sql`: pushed to the hosted database 2026-12-21 (the owner's OK); `print_chair_tickets` and `site_storage_used` refuse anon.
- Checked: domain 476, data-access 30, feature 208, supabase 100; lint, stylelint, format, zoneless, both demo builds. In the browser: the site's trailer under its real CSP (no YouTube request before the tap, plays, closing removes it); the team app in Arabic: 47 of 50 free, row C picked, 10 tickets with QR codes, print called once.
- Note: a site demo build fetches the live content (version 13 now), which wins over the demo's nights; use `GABES_SITE_OFFLINE=1` to see the demo nights.

**Branch `feat/gabes-site-check-and-nights`** (PR open, on main after #112): the first of four parts the owner asked for on 2026-12-21.

- **Movie nights back** in the live team app: `/screenings` in the account menu (`screenings.manage`), with its tile line, its tour step (`build-screenings`) and a "Plan a movie night" link on the Website page's Cinema tab.
- **Hidden cinema leaves the menus:** `shownSections` (domain) drops the cinema when its section or its activity is hidden; the site's header, phone menu, footer, home page and sitemap use it. The owner had hidden the cinema activity (published version 13) and still saw Cinéma in the header.
- **Check a booking** on the site: `/fr/suivi`, `/ar/suivi`, `/en/check`; migration `20261221120000_request_status.sql` (`request_status(ref)`, no personal fields). **Not pushed to the hosted database yet**; until it is, the page says the server can't answer.
- Offer slugs may not be a page word (`RESERVED_SLUGS`, `site-paths.ts`).
- Checked: domain 472, feature 206, supabase 13, lint, stylelint, format, zoneless, site and ops demo builds; the check page in fr (desktop) and ar (375 px, no overflow), a ticket code opening the ticket, an unknown code; the header with the live content.
- **Next parts (asked 2026-12-21):** (2) per-chair tickets with QR printed from the team app, holding the chairs, and trailers (YouTube on tap, or MP4 up to 50 MB with the storage used shown); (3) a drag-and-drop design engine for the site's sections, predefined and custom (new ADR); (4) offers and bundles, an open day with sign-up up to a limit, and countdowns.

PRs #110 (season decor), #111 (cinema plan element) and #112 (Lighthouse one app at a time) are merged and live.

**Main after PR #109, merged 2026-12-21** (`cdaab503`): **the public website** ([ADR-0041](../adr/0041-gabes-public-site.md)).

- **The site:** a new app, `apps/products/gabes/site` (`product-gabes-site`, port 4319), prerendered in fr, ar and en. It has:
  - the home page in the owner's section order and the season's look;
  - a page per activity and per offer;
  - the cinema programme and the seat booking adapted from the owner's reel (the cinema from above → a zone → seats → a ticket with a QR code);
  - a ticket page, a booking-request form and a practical-info page;
  - hreflang, canonical links, JSON-LD, a sitemap and robots.
- **Run from the team app:** two new pages in the account menu.
  - **Public website** (`/website`, `site.manage`): seasons (New Year, Ramadan, Eid, the Mawlid…), layout and photos, texts, activities, offers, questions, contact and SEO, the cinema plan and the nights. Save a draft, then publish; publishing stays off while anything is missing in a language.
  - **Requests and tickets** (`/requests`, `bookings.manage`): WhatsApp replies in the visitor's language, statuses, the tickets by night.
- **Database:** migrations `20261220120000_site_permissions.sql` and `20261220120100_public_site.sql`, **pushed to the hosted project on 2026-12-21** at the owner's request (a dry run first listed only these two). Checked with the public key: `public_site()` answers (nothing published yet), `site_content` and `cinema_booking` refuse visitors, the `site-media` bucket exists.
- **Cinema seating (2026-12-21):** the park's own cinema is 50 chairs, 5 rows of two blocks of 5 with an aisle. A zone's row is now cut into `blocks` with an `aisle` between, both set on the Website page (steppers, a slider, a live preview); seat ids run across the whole row, and an older `perRow` plan reads as one block.
- **Deploy:** merging deploys the site to workers.dev (the CI's `affected -t deploy`).

**Branch `feat/gabes-cinema-element`** (merged via PR #111): **the open-air cinema as a plan element** (ADR-0037, addendum 2026-12-21). It adds a `cinema` kind with a screen and chairs, drawn to scale on the flat plan and in the 3D park; the chairs are set in the plan's sheet (rows, blocks, aisle, spacing), defaulting to the park's 50. Tests: domain 464 (cinema 6), feature 205. Checked in the ops demo build: placed, three blocks spill out in red, fit grows the ground, and 3D shows the screen and chairs.

**Branch `feat/gabes-season-decor`** (merged via PR #110, `9a169133`, 2026-12-21): **season drawings and particles** (ADR-0041, Seasons).

- A **Christmas** season (Dec 18–26; New Year now Dec 27–Jan 3), with a garland of lights and baubles in the hero.
- **Drawings:** `domain/src/lib/site/season-motifs.ts`, one line set on a 24 grid (fanous, baklawa, sheep, assida, jasmine, pine, bauble, gift…), three per season: by the greeting, over the home titles, a row above the footer.
- **Particles:** `site/src/app/ui/season-particles.ts`, one canvas (snow, sparkles, rising stars, confetti, embers, jasmine, dust). Faint; starts 1.2 s after the page shows; paused while hidden; none for reduced motion or on the booking, seat and ticket pages.
- **Owner settings** on the Website page, Seasons tab, under "Decoration": particles none / a little (default) / more, and drawings on or off, with a preview. Each look card shows its drawing.
- Checked: domain 461 tests, feature 206; every season looked at in the browser (desktop; Christmas in Arabic on a 375 px phone, no overflow).

**Main after PR #106, live 2026-12-19** (`4f587307`; next work: branch
from main): **phase 2, the guides hub** (ADR-0040). `/guides`
searches all 68 guides (29 safety guides, 39 knot and gear cards with steps)
by any word in Arabic, French or English, offers the guide left half done
on this phone, and keeps a tile per kind. `/guides/do/:id` walks any of them:
tick what to wear and the checks before, one step at a time in large type,
the checks after, done; the phone keeps the place (`gabes.guides.runs`), the
screen stays on, drafts say so. New in `@ah/ui`: `ah-check-item`. Nothing is
recorded on the server: that is phase 3 (tasks), which needs a new event
kind and the owner's go-ahead.

PR #104 (Team and access) and PR #105 (areas) merged 2026-12-19 and
**live** (deploy run 50459627539, after a re-run for the portfolio's
Lighthouse timing): on the live site, signed in as the owner, `/` opens
Today with the four areas and Team in the account menu, and `/build/palms`
lands on `/site/palms`.

**PR #105, merged and live 2026-12-19**: **the app rebuilt in four areas** (ADR-0039), on
the owner's word that the park's 19 features aren't what the team wants
now and the build pages and Team stay, reorganised. **Today** (`/today`,
what needs attention, start here, the diary), **Site** (`/site/...`: plan,
3D, elements, palms, tests, walls, paintball, houses, signs), **Guides**
(`/guides/...`: start here, how-tos, safety, knots, library), **Tools**
(`/tools/...`: calculators, measure, stock, weather), and **Team and
access** at `/team` in the account menu. One map, `build/app-areas.ts`,
makes the side menu, the phone bar (four areas and Menu), the area pages
and the tour's targets; every old `/build/...` address redirects. The park's
screens are switched off (`park/park.routes.ts`, focus `park` only), not
deleted. Next phases (owner's plan): 2, one guides hub with steps; 3, tasks
(needs a new event kind: ask the owner first); 4, conflict checks; 5, park
features back one at a time.

**PR #104, merged 2026-12-19** (`671fec71`): **Team and access** at `/build/team` (`/team` after
ADR-0039) for whoever holds
`staff.manage` (the owner): everyone's role and active state, new accounts
with a one-time password, and roles with a switch per permission, new
roles, renaming and deleting; a new `ah-switch` in `@ah/ui`; menus and
overview tiles hide pages a person may not open; overview counts worded
without plurals (ADR-0037, last addendum). No migration.

**Main after PR #101** (merged 2026-12-18, `c7de671f`): the
**3D park drawn from what was recorded** (each palm's height, girth, lean and
direction, crown and fixing height; sizes and turns for towers, platforms,
stairs, ladders and poles; what is only planned see-through; palm
measurements editable from the 3D page), **undo kept for a week after a
reload** (3D park, flat plan, field and house designer; refused if the thing
was changed since), a **ground anchor calculator**, and the tour, build
guide and a new ground anchor how-to updated (ADR-0037, last addendum).

**Main after PR #99** (merged 2026-12-18, `014addc9`; next work: branch from main): the
**flat plan gets the same undo and redo** as the 3D park (arrows over the
map under the north button, Ctrl+Z / Ctrl+Y; every plan change is a step).

Before it, **main after PR #97** (merged 2026-12-18, `fec354d7`).
It stops things moving by accident (in 3D and on the flat plan a drag
moves only what is already selected; anything else turns or pans the
view), adds **undo and redo** to the 3D park and the field and house
designer (buttons and Ctrl+Z / Ctrl+Y), **turning** for anything standing
on its own and **door swing** (hinge side, opening face, drawn ajar in
houses), and **sizes for toilets, kitchens, meeting rooms and gates**,
drawn to size and turned in 3D and on the plan (ADR-0037, last addendum).
Checked in the browser on the demo build; see §6.

Before it, **main after PR #96** (merged 2026-12-17, `de6b5bbc`): fields
and houses drawn to scale on the flat plan, and **houses built from the
same wall kit** (`/build/houses`, `/build/houses/:id`, roofs, house
checks and list; houses in the 3D park).

Before it, **main after PR #95** (merged 2026-12-17, `4f1df931`): the
**paintball field designer** and **the whole park in 3D**:
`/build/paintball`, `/build/paintball/:id` (walls with a door, window,
door and window, shooting slot, half wall, mesh; cover pieces; dragged
from a tray onto the 3D ground, joined end to end, moved and turned as
one), and `/build/park-3d`.

Before it, **main after PR #93.** Look-alikes and folding are live (PR #93,
`e1dde082`, deployed 2026-12-17 by CI). It
added 11 "easy to mix up" cards (baudrier vs harnais, carabiner shapes and
gates, ropes, lanyards, devices…), a Limits list on every gear card, line
sketches and numbered steps, a fold/unfold control (`ah-fold-section` in
`@ah/ui`) on 70 big sections, every construction page in the menus,
overview tiles and tour (checked by a spec), and dragging of items that sit
on a palm or tower on the plan (ADR-0037, last addendum).

Before it, **main after PR #91** (live 2026-12-17, build
`e6857d62`). PR #91 added to the knots page 9 knots and 14 gear cards
(pulleys and hauling, how to wear the harness, helmet and lanyards, how to
use carabiners, descenders, auto-belays…), and a **climbing wall designer**
at `/build/walls`: the wall's size, T-nut grid, holds placed by tap and
drag, routes, the owner's own shapes, a hold library with Commons photos,
checks and a materials list. A wall sits on a tower by default and can
stand anywhere on the plan (ADR-0037, last addendum).

Before it, **main after PR #89.** PR #89 put a **Knots**
page at `/build/knots` (live 2026-12-17, build `1dcbdc21`): 16 knots for
rescue on the course and site work, in en/fr/ar, rescue rules first, each
with when/steps/check/never, credited Commons pictures (offline via the
`knot-pictures` service worker group) and YouTube how-tos; drafts per
language until the owner approves them (ADR-0037, last addendum).

Before it, main after PR #88 (live 2026-12-16, build `f40f3399`). PR #88 (squash-merged once
its checks passed; main's CI deploys it) added a **sign designer** at
`/build/signs` (ADR-0035, last addendum). Not yet opened on the live site:

- signs list and template gallery (by kind, per board activity, per course
  element), editor at `signs/new/:templateId` (a draft until its first
  change) and `signs/:id`;
- tap a part of the sign to edit it; panels for text per language (steps
  reordered with the new `ah-reorder-list`), symbols (own ISO 7010-style
  drawings), layout, size (A5–A1, panels, custom), colours within the norm,
  logo and photo (kept on the phone), language order, norm checks, export
  (PDF, PNG, SVG at real size, design file);
- domain at `@ah/products/gabes/domain/signs` (its own entry point, out of
  the first download); local only (IndexedDB `gabes-signs`), no migration;
- a `signs` tour chapter (no video recorded yet).

Before it, main after PR #86: the app tour (wizard) with
demo videos is **live** (PR #85, then PR #86, deployed 2026-12-16, build
`40fc8726`). PR #86 made the videos seekable on Cloudflare, whose static
assets ignore Range requests (200, whole file): each video is fetched
whole and played from a blob URL (`wizard/tour-video-files.ts`), with
`media-src 'self' blob:` in the CSP (`prepare-hosting.mjs --media-blob`,
Gabes only), and the service worker keeps played videos (lazy group
`tour-videos`).

- `/tour`: the whole tour, or the parts someone picks; each part says
  its length, whether it was seen here, and has "Watch the video".
  Chapters (`wizard/gabes-wizard.ts`): basics, the day at the park,
  information, safety records, incidents, setting up the park, running
  the app, construction. Each person sees only what their role opens; in
  build focus, the basics and construction.
- **Help** in both headers starts the chapter covering the page on
  screen, at its step (`WizardService.startHere`).
- **Floating video** (`ga-tour-video-player`): the step's recorded clip
  on a loop in a corner while the tour runs; bigger, move, close.
- **Videos**: `tools/scripts/gabes-tour-videos.mjs` records every chapter
  in ar/fr/en on the `demo-park` build and writes the step times to
  `wizard/tour-videos.ts`. Re-run it when steps or screens change for good
  (see §3). 9.6 MB in `apps/products/gabes/ops/public/videos/`, fetched
  whole when played and kept by the service worker (lazy) for offline use.
- The shell invites newcomers once (`gabes.wizard` in localStorage).
- No migration. Not deployed: a PR, deployed by main's CI once merged.

**Unfinished, on `claude/gabes-adventure-arch-review-3e5668`** (commit
`35331f7d`, WIP): push notifications for staff (feature 17): Web Push on
WebCrypto, the `push-send` function, a queue with triggers, pg_net/pg_cron,
`push-setup.mjs`, the notifications screen. Verified end to end on the
local stack; not rebased onto main, not on the hosted project (needs the
owner's go-ahead for its migration, function and secrets).

Before this branch:

Working branch: `feat/gabes-palm-delete-fence-gps`, stacked on PR #83's
branch (ADR-0037, last addendum): palm delete with undo
(`BuildStore.deletePalm`), fence close/area/link/corner handles
(`fence.ts`), steadier GPS (`combineReadings`, `mergeFix`, median
`planGeo`, `offFromGps`), element kinds plank-steps, hanging-beams,
hanging-logs, barrel, stairs, trunk-guard, and `attachments`
(`ga-attach-panel`). No migration.

Under it, PR #83:

Branch `feat/gabes-handover-upkeep-diary` (ADR-0037, previous addendum):

- **Element file** `/build/elements/:id/file` (`elementFile`): every record
  of an element on one printable page; "Print or save as PDF" uses the
  phone's print menu. Print CSS hides the shell header and build menus.
- **Upkeep after first load**: `CourseElement.firstLoadOn`, `upkeep.saved`
  (task: first check after N days, then every M, with its source; the app
  never fills them), `upkeep.done` (a failed one doesn't count). Overdue
  closes the element (`BuildStore.closed`, used by plan and home).
- **Site diary** `/build/diary` (`diary.saved` keyed by day,
  `diaryActivity` counts the day's events) and the list of conflicts.
- **Crew**: permission `build.record`, role `builder`; `CREW_KINDS` and
  RLS allow only movements, readings, pours, inspections, upkeep done.
  `BuildStore.canManage`; a refused change shows a notice. `/admin/staff`
  passes the build focus.
- **Conflicts**: events carry `base` (column `build_event.base`);
  `conflicts()` flags two edits from the same version.
- **Fix**: saving an element from its form kept only `at`; it now keeps
  every field the form doesn't edit (towers, GPS, corners, first load).
- **Migrations** `20261219120000_build_record_permission.sql` and
  `20261219120100_build_crew_upkeep_diary.sql` must be pushed to the
  hosted project before the deploy (ask the owner first), or the new
  events are refused and stay on the phone.

Before this branch: PR #82 (pours, cable tension, inspections) merged,
its migration pushed, deployed by main's CI.

## 1. What this is

Ops app for an adventure park in Gabès (zipline, climbing wall, archery, mini golf, movie nights). V1 is team-only; V2 adds bookings, tickets, waivers and payments. Lives in this monorepo ([ADR-0035](../adr/0035-gabes-adventure.md)), on the Greenhouse planner's shape: Angular PWA, Supabase with RLS, Cloudflare, GitHub Actions, a weather API.

## 2. Status

| Step                       | State                                                                                                                                                      |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Architecture review        | Done: [`architecture-review.md`](architecture-review.md)                                                                                                   |
| Owner's plan file          | **None exists.** [`features.md`](features.md) is the starting scope                                                                                        |
| Feature list               | Agreed (priorities confirmed 2026-11-30)                                                                                                                   |
| Repo                       | This monorepo, scope `scope:product-gabes` (ADR-0035)                                                                                                      |
| Scaffolding                | Done (ADR-0035 addendum): demo-first status board, schema with RLS                                                                                         |
| Feature 7                  | Done: opening and closing checklists, offline outbox, admin editor                                                                                         |
| Board inputs               | Done: gust reading (12), today's rota (13), clearing a fault                                                                                               |
| Go-live code               | Done: sign-in, Staff screen, Supabase adapter, Edge Function, backup                                                                                       |
| Activity editor            | Done: add, edit, archive; wind limit only from the venue                                                                                                   |
| Gabes look                 | Done: `data-look="gabes"` from the venue's Instagram; own mark and icons                                                                                   |
| Equipment, inspections     | Done: features 10 and 11; a blocking inspection closes its activity                                                                                        |
| Incidents (feature 9)      | Done: report with up to 4 private photos, offline first; log; follow-ups close it; live 2026-11-30                                                         |
| Qualifications (3)         | Done: certificates with expiry; a post goes only to the certified; board closes otherwise; live                                                            |
| Emergency plan (14)        | Done: plan and numbers kept on the phone for no signal; owner's editor; rescue drill log; live                                                             |
| Movie nights (18)          | Done: film, time, capacity, licence; door counter offline; never past capacity or without licence; live                                                    |
| System health (22)         | Done: last backup, database and files against free limits, this phone's queue and refusals; live                                                           |
| Audit log (23)             | Done: database triggers log every change to settings, plans, rota, certificates; the owner reads it; live                                                  |
| Knots & gear, walls        | Done: 39 knot and gear cards; climbing wall designer and hold library; live 2026-12-17 (PR #91)                                                            |
| Look-alikes, folding       | Done: 11 look-alike cards, limits, sketches; foldable sections; pages in step; plan drag of attached items; live 2026-12-17 (PR #93)                       |
| Guides hub (ADR-0040)      | Done: search in three languages, step runner for 68 guides, place kept on the phone; live 2026-12-19 (PR #106)                                             |
| Tasks (ADR-0054)           | PR #137, live 2026-12-23: plan who does what with which guide; anyone starts, gets stuck, marks done; migration on hosted                                  |
| Conflict checks (ADR-0057) | PR #147: what clashes in the plan, in the form, on cards, on Today, before a guide; no migration                                                           |
| App areas (ADR-0039)       | Branch `feat/gabes-app-structure`: Today, Site, Guides, Tools, Team; one map; park screens off; old addresses redirect (PR open)                           |
| Team and access            | Done: `/team`, roles and permissions with switches, no migration; merged 2026-12-19 (PR #104)                                                              |
| Paintball, park in 3D      | Done: field designer in 3D (wall kit, joins, checks, materials); whole park in 3D; merged 2026-12-17 (PR #95)                                              |
| Houses, fields on plan     | Done: fields and houses to scale on the plan; house designer from the wall kit; roofs; merged 2026-12-17 (PR #96)                                          |
| 3D undo, turns, sizes      | Done: merged 2026-12-18 (PR #97): select-then-drag, undo/redo, turns, door swing, building and gate sizes                                                  |
| Plan undo and redo         | Done: the flat plan's changes are undo steps; arrows over the map; merged 2026-12-18 (PR #99)                                                              |
| 3D data, kept undo, anchor | Done: merged 2026-12-18 (PR #101): 3D from recorded palm and element data, undo kept after a reload, ground anchor calculator                              |
| Error tracking (24)        | Done: errors cleaned on the phone, sent to the venue's project, shown grouped on the health page, each with its build; live                                |
| Weather forecast (12)      | Done: MET Norway's forecast behind a cached Edge Function, a week ahead, per activity; live (function deployed 2026-12-01)                                 |
| Prices, hours, texts (6)   | Done: prices in millimes, the usual week and days that differ, four texts; Park info for staff, today's hours and notice on the board; live                |
| Ride counts (16)           | Done: +1/−1 taps on the board (kept on the phone), two weeks by day and 30-day shares, gear due for a check by rides; live                                 |
| Dashboard (20)             | Done: the owner's 7 or 30 days: rides, movie nights, incidents, safety and what needs a look; takings and visitors marked not recorded yet                 |
| Renumbering (2026-12-08)   | Done: ADR-0034 → ADR-0035, port 4316 → 4317 (Study Track keeps both); hosted Auth and functions updated 2026-12-10                                         |
| Construction (`/build`)    | Done (ADR-0037): library, stock, elements, palms with sign-off, calculators, measuring, weather limits, safety; offline; owner only                        |
| Deploy                     | Done 2026-12-10: workers.dev until the venue's domain; CSP allows the Supabase project (`prepare-hosting --connect`)                                       |
| App tour (wizard)          | Live 2026-12-16 (PRs #85, #86): whole or chosen parts, help on every page, demo videos (ar/fr/en) beside it, seekable on Cloudflare                        |
| Knots                      | Live 2026-12-17 (PR #89, build `1dcbdc21`): 16 knots, rescue rules, credited pictures, videos; drafts until approved                                       |
| Sign designer              | Live 2026-12-16 (PR #88, build `f40f3399`): templates, tap-to-edit editor, live norm checks (guidance), PDF/PNG/SVG at real size; local only               |
| Site films and filters     | PR #139, live 2026-12-23: menu fold, tab fix, one places-left number, ticket filters, Soon + calendar on the site                                          |
| Log, sign-ins, resources   | PR #140, live 2026-12-23 (ADR-0055): action log, who is on now, sign-outs, password change and rules, resources; migration on hosted                       |
| Desktop frame, UI check    | PR #142, live 2026-12-23: the menu's full height, margins on sign-in, password and tour, icons, spacing, Arabic lines                                      |
| Teammates (ADR-0066)       | PR #162, live 2026-12-26: nudges and a map of shared places; function and two migrations on hosted; not tried on real phones yet                           |
| Nudge the whole team       | PR #166 (ADR-0068), live 2026-12-27: one nudge to everyone, one line of answers; function and migration `20270104120000` on hosted                         |
| Own nudges, app's name     | PR #164 (ADR-0067), live 2026-12-26: own words for a nudge, the app called Gabes Adventure; function and migration `20270103120000` on hosted              |
| Courses (ADR-0056)         | PR #143, live 2026-12-23: kinds of course as data, dates, requests from the site, attendance and certificates; migrations on hosted; no course written yet |
| How-to videos, sticky bar  | Ten each in English, French and Arabic (no voice); Save and Publish in reach; PR #159 merged 2026-12-26 (`b740c70c`), live                                 |
| How-to videos in the app   | PR #160 merged 2026-12-26 (`e0641346`), live: their own tab and pages, offered by the "?" and the search, files from a release at deploy (ADR-0065)        |
| Hosted project             | Created 2026-11-30: `gabes-adventure`, ref `jhnvdtigogfztcxkbldj`, Paris; migrations and function live                                                     |

**Verified (2026-11-30):**

- 2026-12-16, the sign designer on `feat/gabes-sign-designer`:
  - lint, tests and build of `product-gabes-domain` (342 tests, 29 for signs), `product-gabes-data-access`, `product-gabes-feature` (141: the screens render, a draft is kept on its first change, undo, tap-to-edit, the checks panel, Arabic right to left, design files, SVG clean-up, copy parity in three languages, every template and symbol named), `design-system-ui` (reorder list), `product-gabes-ops`; stylelint, format, zoneless: green;
  - every template passes its own checks at its default size and distance (checked with a throwaway audit spec);
  - in the browser on the `demo-park` build: list and gallery, editor at 1280 px, tablet (768) and phone (375) in Arabic, French and English; axe clean on the list and on all nine panels (phone, Arabic); no sideways scrolling; no tap target under 24 px; logo upload drawn on the sign (data URL, CSP ok); PDF (803 kB), PNG (3344 × 4735 px for A1), SVG and design file all made;
  - initial bundle 1.099 MB against 1.064 MB on main (+35 kB raw, +7 kB compressed): the editor, copy, domain and jsPDF are lazy; Angular's chunk optimizer hoists the shared `@ah/ui` controls the editor adds (tabs, select, colour swatch, reorder list).
- 2026-12-16, live after PR #85: the site serves build `5a846a9f`, `/tour` and the 24 videos (200). Found there: Cloudflare answers `Range` with the whole file, and a video linked directly stayed unseekable (seekable 0–0) even fully loaded. On the live origin a fetched blob is seekable, but the CSP (no `media-src`, so `default-src 'self'`) blocked it. On `fix/gabes-tour-video-seek`: tests (125), lint, build, stylelint, format and zoneless green; on the demo build under the new headers, the floating player played from a blob at 4.8, 8.5, 12.5 and 16.6 s through the first four steps (each inside its clip), and Watch opened at 0:02, seekable to the end. After the merge, on the live site (build `40fc8726`): the CSP has `media-src 'self' blob:`, ngsw.json lists the videos, and a fetched video loaded and seeked to 12.8 and 16.6 s (seekable 0–60). Not checked: the tour signed in on the live site (the owner's password), and the service worker in the Browser pane (it can't register one on any site, Squoosh included).

- 2026-12-16, the app tour on `feat/gabes-wizard`:
  - lint, tests and build of `product-gabes-feature` and `product-gabes-ops` (124 feature tests: the tour is valid, every step has words in three languages, every target is marked in a template, roles and build focus filter chapters, partial runs keep the app's order, parts are marked seen, help starts at the page's step, the video clips name real steps), stylelint, format, zoneless: green;
  - in the browser on the demo build (build focus): the whole tour (20 steps) walked from the invitation, rings on the build rail and menus; on a 375 px phone in Arabic, Help on the plan started construction at "Site plan" with the ring on the bottom bar's Plan, and the floating video played that step's clip (10–13.9 s), then the palms clip on Next; no sideways scrolling, no tap target under 24 px; "Watch the video" opened the part's video;
  - the recordings: 24 videos (8 chapters × ar/fr/en), every step timed; an Arabic and an English one checked frame by frame;
  - the initial bundle: main was already over the 1 MB warning (1.02 MB); with the tour 1.06 MB (279 kB compressed), the tour's words, host and player being lazy.

- 2026-12-08, after renumbering to ADR-0035 and port 4317: lint, tests and build on the five Gabes projects, stylelint, `pnpm check:zoneless` and `pnpm nx format:check` green; the static build served on `http://localhost:4317` (the `gabes-ops (static build)` preview) with no console errors. Gabes has no Playwright e2e;

- vendor limits and prices against official pages;
- the zipline worked example (`zipline_check.py`, pinned in `zipline.spec.ts`);
- lint, tests and build on the five Gabes projects: green. That is 146 domain, 31 data-access (9 of them against a local stack, skipped without one), 94 feature and 78 schema tests;
- stylelint (strict), `pnpm check:zoneless` and `pnpm nx format:check`: green;
- **on a local Supabase stack** (`supabase start`, Postgres 17), all twenty-four migrations and the seed applied cleanly, and the adapter's integration spec passed (31 of 31 data-access tests with the stack):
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
  - prices, the week, a day that differs and a text saved by the owner and read back as saved (times as `09:00`, money in millimes); overlapping hours refused;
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
  - prices, hours and texts: the owner added a whole-park price (60 DT), opened Wednesday 10:00–18:00 and wrote a notice for the team, each section saved on its own; the database held them, the audit log named each change under the owner's name ("Price · Family pass", "Opening hours, Weekday: Wednesday, Opens: 10:00"), and the board showed today's hours and the notice. Park info showed the week, a holiday and the prices as dinars ("60.000 د.ت."). Checked in Arabic on a phone (no sideways scrolling, no tap target under 24 px);
  - weather forecast: the local function fetched MET Norway's real forecast for Gabès once (79 steps, a week ahead) and answered the next call from the table in 100 ms, without calling MET Norway again for 3 hours. **The answer had no gusts**: outside the Nordics MET Norway forecasts only the mean wind, so the outlook rests on it (see ADR-0035). The screen showed tomorrow's archery and zipline over their limits from 18:00 and 23:00 "to the end of the day", and a whole day over as "all day". Checked in Arabic on a phone (no sideways scrolling, °C reads right) and in English on desktop;
  - dashboard: on the local stack, the owner's dashboard showed the 444 test rides by activity with the busiest day, the incidents, certificates, gear and drill left by the integration runs, a movie night's entries against its seats, and what needs a look first (gear, lapsed certificates, open incidents), each linking to its screen; the 7/30-day switch worked; on a 375 px phone in Arabic nothing scrolled sideways and no tap target was under 24 px. A card whose source fails says so and the others stay (tested);
  - ride counts: with taps over six days in the local database (444 rides), the Rides screen showed two weeks by day with totals and each activity's 30-day share, fitting a 375 px phone in Arabic; a test trolley with a limit of 3 rides read "180 rides since its last check (check every 3)" and was due. On the demo build, a tap on the open zipline took it from 12 to 13 rides and was announced to screen readers; a closed activity showed its count without buttons. The integration spec tapped, undid, was refused an undo below zero, and read the wear;
  - build stamp: a `-c local` build was stamped `d25d8fa 2026-12-01` (the commit and day) before `ngsw-config` ran; an error thrown in that running app reached the database with `build = d25d8fa 2026-12-01`, and the health page showed it under the error and as "this phone runs build d25d8fa 2026-12-01". A build with uncommitted changes is marked `+`;
  - error tracking: an uncaught error thrown in the running app, with an email and a phone number in it, reached the server as "TypeError: Browser test: rota failed for [email] at [number]" on `/rota`; the database held no email or number; the health page showed it grouped and asked for a look;
- the backup script's dump, check and log steps, inside the stack's Postgres 17 container;
- the Gabes look and the equipment, inspection, incident, qualification, emergency, movie night, health, audit, error, forecast, park info, park editor, rides and dashboard screens in the browser:
  - light and dark;
  - English, French and Arabic (right to left);
  - phone (375 px), tablet (768 px) and desktop;
  - no sideways scrolling, and no tap target under 24 px;
- earlier: the demo flows in the browser (checklists offline, gusts, rota, clearing).

- **on the hosted project** (`jhnvdtigogfztcxkbldj`):
  - the twenty-four migrations applied (the incident, qualification, emergency, movie night, health, audit, error, forecast, park info, build and rides ones on 2026-11-30 and 2026-12-01, each after a dry run);
  - `staff-accounts` deployed;
  - `weather-forecast` deployed on 2026-12-01 with the owner's go-ahead, with the `MET_USER_AGENT` secret (`GabesAdventureOps/1.0 github.com/AHrichi/hrichi-platform`, the contact the owner chose); without a token it answers 401, with only the public key 403 "not-allowed";
  - with only the public key, every table answers 401 (permission denied), `whoami()` is refused, the `incident-photos` bucket lists nothing (`qualification`, `emergency_section`, `emergency_contact`, `drill`, `screening` and `door_count` too answer 401, `system_health()` is refused, `audit_log`, `error_report` and `weather_forecast` answer 401, `claim_weather_refresh` is refused, `price`, `opening_period`, `opening_exception` and `park_text` answer 401, `save_prices`, `save_opening_hours` and `save_park_texts` are refused, `ride` answers 401, `ride_totals` and `equipment_wear` are refused, and `save_emergency_plan` is refused), and the function answers 403 "not-allowed" (its own whoami check turned the request away);
  - the production build points at it.

**Not verified yet:**

- the hosted `weather-forecast` fetching from MET Norway: it needs a signed-in staff member, and no owner exists there yet. The first owner's first visit to **Weather** fetches the forecast; the same code fetched it on the local stack;
- a signed-in session on the hosted project (no owner exists yet);
- the backup workflow on GitHub (it needs the owner's secrets), and a full restore into a fresh project;
- service worker registration (the browser pane blocks it for every app);
- the health page against the hosted project with a real backup in its log (no backup has run there yet; it will say so until the owner sets backups up);
- two phones counting at two doors at once against the real server (the database locks the screening row, so it can't go over capacity; tested one phone at a time);
- the emergency plan opening from the phone's copy on a real phone with no signal (covered by a test; in the browser the kept copy was checked, not a real loss of signal);
- taking an incident photo with a real phone camera (tested with a generated image), and a report sent from a phone that was offline against the real server (offline sending is covered by tests and the demo);
- an axe or Lighthouse run;
- the sign designer: a printed sign (PDF/PNG scale and colours at a real print shop), the Arabic sign words (CAUTION تنبيه especially) by a fluent reader, the unconfirmed norm values listed in ADR-0035's signs addendum, the signs tour chapter's video (not recorded: run `gabes-tour-videos.mjs --chapters signs`), and a real phone's file picker and downloads;
- the Arabic copy, which needs a fluent reader;
- zipline safety factor and inspection intervals (paid standards);
- Tunisian rules for ziplines.

## 3. How to run it

```bash
pnpm nx serve product-gabes-ops                               # demo park on http://localhost:4317
npx -y supabase@3.1.0 --workdir apps/products/gabes start     # local stack (Docker)
node apps/products/gabes/supabase/scripts/local-owner.mjs     # first owner on it
pnpm nx build product-gabes-ops -c local                      # the app against it
pnpm nx test product-gabes-supabase                           # schema and RLS on PGlite
python docs/gabes-adventure/zipline_check.py                  # the review's zipline numbers
pnpm nx run product-gabes-ops:esbuild:demo-park              # the park-focus demo, for recording
node tools/scripts/gabes-tour-videos.mjs                      # the tour's demo videos (--langs, --chapters)
node tools/gabes-demo-videos/record.mjs --lang fr             # the how-to videos: en, fr or ar (its README first)
```

The schema README has the rest: accounts, backups, the integration spec.

**Restarting the local stack after `link`:** `link` saved the hosted project's service versions in `apps/products/gabes/supabase/.temp/`, and `start` then asks for a PostgREST image (`v17.1`) that isn't published. Move `.temp/rest-version` aside for the `start`, then put it back; the other versions (database, auth, storage) must stay, or storage refuses the database it already migrated.

## 4. The construction module (ADR-0037)

Built 2026-12-10 with the owner's go-ahead ("approve all advancement until it's fully deployed"):

- **Where:** `/build` in the team app, for the `build.manage` permission (only the owner's role). Code in `libs/products/gabes/{domain,data-access,feature}/src/lib/build/`.
- **Data:** an append-only event log. On the phone it lives in IndexedDB `gabes-build` (events, outbox, photos). On the server it is `build_event`, which accepts select and insert only, plus the private bucket `build-photos`. Migrations `20261217120000_build_permission.sql` and `20261217120100_build.sql` were pushed to the hosted project on 2026-12-10 after a dry run. With the public key, `build_event` answers 401 and the bucket lists nothing.
- **Palms:** every palm is "not verified", and its elements can't be handed over, until a qualified person's sign-off is recorded. The app sums the cable pulls and lists what to bring to the assessment. It never says a palm is strong enough.
- **AI:** profile `gabes-build` on the assistant Worker. It picks only from a fixed list, and the app recomputes. The Worker allows `product-gabes-ops.ahmed-hrichi.workers.dev` and `localhost:4317`.
- **Design system:** `ah-bubble-level` (Storybook "Display/Bubble level", with baselines).
- **Verified:** domain 34 tests; sync and the copy in three languages; the security spec (build log: read and insert only with the permission). A demo build was served with the production headers in Chromium; with the network cut, all ten `/build` screens opened, a palm was saved and shown "Not verified", and the cable calculator ran.
- **Usability pass (2026-12-10, `feat/gabes-build-ux`, ADR-0037 addendum):** the app opens on `/build` (`GABES_FOCUS`, `focus: 'build'` in the environments; set `'park'` to bring the park screens back); a bottom bar on phones and a rail on wide screens; the overview lists what needs attention, then a tile per section. The calculators (`build/calc/`) use `CalcForm` and the field lists in `calc-fields.ts`, `ga-calc-fields`, and one drawing per calculator in `calc/diagrams/` (drag via `gaSvgDrag`, copied from LuxPath); only site geometry starts on an example value. Photos use `ga-camera-view` (`build/shared/camera-view.ts`) in a full-screen dialog; Measure's height can be aimed through the camera, and `distanceFromEyeHeight` gives the distance with no tape. New in @ah/ui: `ah-number-field` (Storybook "Forms/Number field", with baselines). Checked in the Browser pane at 375 px and 1280 px: every calculator tab, the cable verdict and steps with typed datasheet values, the weld verdict with a load, values kept after a reload, the camera dialog (with a canvas standing in for the camera: two photos taken and shown), the sighting maths with simulated sensor events (foot −20°, top 30°, eye 1.6 m: 4.4 m away, 4.1 m high), and the no-camera fallback.
- **Site plan (2026-12-10, `feat/gabes-site-plan`, ADR-0037 second addendum):** `/build/plan` (`build/plan/plan-screen.*`) draws palms and elements by their optional `at` (metres, x east, y north); the maths is in `domain/src/lib/build/site-plan.ts` (`cameraHeading`, `fromSighting`, `spanFromSightings`, `elementPath`, `gpsLayout`, `nextCode`). `ga-sighting` (`build/shared/sighting.ts`) is the camera range finder used by the plan and by Measure → Distance; `ga-ar-tape` (`build/shared/ar-tape.*`) is LuxPath's AR tape. The cable calculator reads `?span=`. Checked in the Browser pane (demo build, 375 px and 1280 px, English and Arabic): dropping games by drag and by tap, placing and dragging palms, a zip line from a palm and one from a tower (it follows the tower), its length opening the calculator at 21.7 m, pan and zoom, and with simulated sensor events: sightings of 4.4 m at 90° and 2.8 m at 180° giving 5.2 m between them, and a palm placed 4.4 m east of another by sighting.
- **Palm, map, guide (2026-12-10, `feat/gabes-palm-guide`, ADR-0037 third addendum):** the trunk estimate is `domain/src/lib/build/palm-capacity.ts` (calculator `palm`, `PALM_FIELDS`, `ga-palm-diagram`; `/build/calc?palm=<id>` fills it from the palm and its saved pulls); the palm page shows the latest estimate and pull test before the sign-off. The map is `planGeo`, `mapTiles`, `tileZoom`, `toLatLon` in `site-plan.ts`, drawn in `plan-screen` (`gabes.build.map` keeps the toggle; ngsw data group `map-tiles`). GPS is `build/shared/gps-fix.ts` (it also ticks the guide's GPS check). The guide is `domain/src/lib/build/build-guide.ts` and `build/guide/` (`guide-state.ts` is shared with the overview card). Themes: `shell/theme-picker.ts` and `shell/gabes-look.ts` (`gabes.look`), looks `sun` and `oasis` in `libs/design-system/tokens/tokens/`. Lines: `fromId`/`toId` on `CourseElement`, `spotPlaces`, `lineEnds`, `connectLine`, `dropLastEnd` in `site-plan.ts`. `ah-number-field` now has a shrinkable column (it pushed calculator panels wider than the page). Checked in the Browser pane (demo build, 375 px and desktop, Arabic and English): the guide and overview card, the theme picker (dark + sun applied and kept), three palms added where I stood with a simulated GPS, the OpenStreetMap tiles under them, a tower, a zip line started on it, the nearest ends listed (28.3 m to P-03), the dashed line following the pointer with its length, the line connected and following the tower when dragged (33.3 m), and the palm calculator opened from a palm's page.
- **Smart inputs (2026-12-11, `feat/gabes-smart-inputs`, ADR-0037 fourth addendum):** field controls, picks and pictures are declared in `calc-fields.ts` (`control`, `picks`, `picture`) and drawn by `ga-calc-fields`; the ⓘ is `calc/info/info-tip.ts`, the drawings `calc/info/measure-pic.ts`; copy under `calc.explain`, `calc.terms`, `calc.issues`, `calc.rope`, `calc.notes`. Domain: `input-rules.ts`, `rope.ts`, `calibration.ts`, `coordinates.ts`, `numbers.ts`, plus the fixes in `zipline.ts` and `calculators.ts`. The phone calibration is `build/shared/phone-calibration.ts` (`gabes.build.phone-calibration`), used by Measure, `ga-sighting` and, through `?bearing=`, the cable calculator. Checked headless in Chromium (demo build, 390 px and 1280 px, English, French and Arabic): every calculator tab with no overflow or console error, the rope estimate (6×36 IWRC Ø10 → 0.404 kg/m), the sag rule, the ⓘ kept on screen, a βw chip, the compass calibrated against the shadow with simulated sensor events (11:00 UTC: shadow 356°, phone read 350°, +6° saved and applied, 356° sent to the calculator), and coordinates pasted with commas and Arabic digits.
- **Plan layout (2026-12-13, `feat/gabes-plan-ux`):** the owner said the plan page meant scrolling up and down and had too many buttons. `plan-screen` measures where the map starts (`--map-top`, re-measured when the page above it changes) and sizes it to the bottom bar, so the page never scrolls. Below 64rem the panel is `.sheet` over the map: closed it is one "Add to the plan" button; it opens on a selection (with ×), and folds away while placing or joining so the map is clear. Each selection shows one main action, "More" for the rest (a plain list), and sighting in a `<details>`. Chips scroll sideways in one row on phones; + and − are hidden on touch screens (pinch zooms); messages are a toast that clears after 6 s; a chip dropped back on the sheet doesn't place. Checked headless (demo build): 390 px English and Arabic, 820 px French and 1280 px English, with no page scroll, and adding palms, a tower and a zip line by tap and by drag.
- **Library, how-to, safety, plan, elements, stock (2026-12-13, `feat/gabes-library-howto`, ADR-0037 fifth addendum):** the owner asked for a better stock page, a material library with pictures, how-to videos (tools, staying safe at height), a complete safety page, more control on the plan (things dropped on each other, real icons, scrolling the add list picked games up), deleting games, and a better elements page.
  - **How-to:** `/build/howto` (`build/howto/`), videos in `domain/src/lib/build/tutorials.ts` (39, each checked through YouTube oEmbed on 2026-12-13; tests check ids, links to guides and items, and the reader's language first). `ga-video` (`build/shared/video-card.ts`) loads nothing from YouTube until play is pressed, then the youtube-nocookie player; the deploy command now passes `--youtube` to `prepare-hosting.mjs` (frame-src). Guides and library items show their videos.
  - **Library pictures:** `build/library/material-pic.ts` draws each of the 38 starter items (an SVG on a 120 × 80 grid, no downloads, the same in every language); an item the owner adds gets its shape's drawing; the owner's photo still comes first on the item page. The list is a picture grid with category chips.
  - **Safety:** tabs (Guides, Emergency, Permits, Talks; `?tab=`); guides filter by topic, six new guides (PPE check, ladder, suspended-casualty rescue, cable puller, torque wrench, chemical anchor), general practice only, no values. Emergency: Tunisia's 190/198/197 as call links marked "check with the local authorities", the site's directions for the ambulance (kept on the phone, `gabes.build.emergency-site`), what to do for someone hanging in a harness, and a daily "before anyone goes up" check list (`gabes.build.before-up`, fresh each day).
  - **Plan:** each kind has a line icon (`build/shared/kind-icon.ts`, also in the tray and on Elements), palms a palm. A drop or drag that would cover something lands beside it (`freeSpot`) and says so. "More" has 50 cm nudges and "Delete this game" (with Undo in the toast; not for handed-over games). The add chips allow sideways panning (`touch-action: pan-x`) and only a mostly vertical move picks one up. `?select=<id>` opens a game or palm.
  - **Delete:** a tombstone, `element.saved` with `deletedAt` (no migration: the event kind is unchanged); `foldBuild` drops it; `deleteElement` also frees lines tied to it. Undo saves the old records again.
  - **Elements:** search, stage chips with counts, kind icon and stage progress per card, materials folded, edit in a dialog (kinds and palms as chips), "Show on plan", delete with a confirm and Undo.
  - **Stock:** summary tiles, kind as buttons, the item chosen from pictures with search, levels as cards with pictures and a low-stock edge, stores folded at the foot, history grouped by day.
  - **Checked headless** (demo build, 390 px English and Arabic, 1280 px French): no sideways overflow or console error on how-to, safety, emergency, elements and stock; a sideways move on a chip picks nothing up; a second tower dropped on the first lands beside it; delete and undo; the edit dialog opens and closes with Escape; a delivery recorded from the picture picker shows in levels and history. Domain 257 tests, feature 99.
  - **Budget:** the initial bundle is now 130 bytes over the 1 MB warning (the error is 2 MB): the build copy in three languages loads at start. Lazy-loading the copy would fix it.
- **Calculators layout (2026-12-13, `feat/gabes-calc-ux`):** the owner asked for a better calculators page. `calc-screen.html` replaces `ah-tabs` with `.picker` (icons in `tabIcons`), adds `.result-bar` (sticky above the bottom bar, hidden from 64rem), makes the first column sticky from 64rem, and puts the maths in a `<details>`. Copy `calc.pick`, `calc.bar`. Checked headless (demo build, 390 px English and Arabic, 1280 px English): no overflow or console error, "Next" focused the first missing field, the grid switched to the timber beam, and the results stayed in view while scrolling.
- **Not verified:** the shadow calibration on a real phone in the sun (and iOS's heading while the phone lies flat); the sensors on a real phone (level, compass, iOS permission prompt); GPS accuracy at the palms on a real phone; the map tiles' offset against the real site (it depends on the palms' GPS); the compass heading while the phone is held upright on an iPhone; the AR tape on an Android phone; pinch zoom with two fingers; the chips' sideways swipe on a real touch screen; the how-to videos playing on the deployed site (CSP); the emergency numbers (check them locally); photos and sighting with a real camera; the AI's answers live (it needs a signed-in owner and the Worker deployed with the new profile); the Arabic copy (needs a fluent reader); the 17 safety guides, which stay drafts until the owner approves each one in each language.

## 6. Next step

**Nudge the whole team (PR #166, live 2026-12-27, ADR-0068):**

1. Done 2026-12-27, with the owner's yes: `20270104120000_nudge_team.sql` pushed, `notices` deployed, then merged and deployed. Checked with reads only: signed-in staff may call `nudge_team`, visitors may not, and the function refuses strangers; signed in as the owner at phone size, the button is on the first screen and its dialog lists who it goes to. Nothing was sent.
2. The owner sends one to the team: does it reach the locked phone, and does the answer come back? Two people work in the app today, both with notifications on.

- **Verified (2026-12-27):** domain 699, data access 57, database 245 and feature 438 unit tests; types, lint (no errors), stylelint, format, zoneless. Looked at the page, the dialog and the answers in Arabic and French (phone), French (tablet, dark) and English (desktop). The whole Gabes e2e on the demo build: 800 passed, 10 skipped, and one test failed on phone and desktop (`tasks.spec.ts`, rain): the demo's forecast left hours out when opened before 06:00, so it failed only at night. Fixed in `sampleForecast`; then every team-app test again, 1 skipped, 608 passed.
- **Not verified:** real phones; the French and Arabic by fluent readers.

**Own nudges and the app's name (PR #164, live 2026-12-26, ADR-0067):**

1. Done 2026-12-26, with the owner's yes: `notices` deployed, `20270103120000_own_nudges.sql` pushed, then merged and deployed. Checked with reads only: visitors are refused by the function and by every new call, signed-in staff may use them; the app from before went on working with the new database; the live manifest says "Gabes Adventure"; signed in as the owner at phone size, Today leads to Teammates and the page shows the new list, empty. Nothing was written to it.
2. On two phones: write "Emergency meeting" for the whole team, send it, read it on the locked phone. The team already used the five on 2026-12-26 (five nudges in the owner's list that evening).
3. A phone that has the app: whether it takes the new name by itself, or needs removing and adding again.

- **Verified (2026-12-26):** domain 696, data access 55, database 232 and feature 433 unit tests; types, lint (no errors), stylelint, format, zoneless. The whole Gabes e2e on the demo build, phone and desktop: 800 passed, 10 skipped, none failed. Looked at the list, the dialog and the form in Arabic (phone), French (tablet, dark) and English (desktop). The migration's dry run on hosted lists only `20270103120000`.
- **Not verified:** a real phone and a real notification; the French and Arabic by fluent readers; how long an installed app keeps its old name.

**Teammates (PR #162, live 2026-12-26, ADR-0066):**

1. Done 2026-12-26: `notices` deployed, `20270102120000` and `20270102120100` pushed, then merged and deployed. Checked with reads only: a visitor is refused by the function and by the new calls, signed-in staff may use them, `team.locate` is with the owner and the supervisor, the three devices with notifications on hear nudges. Signed in as the owner, the live page shows the team, the map and its tiles. The phone's way to it and the map's note (PR #163) merged 2026-12-26 (`7f3dd042`).
2. Then on two real phones, signed in: nudge from one, answer on the other; share a place outside, walk 50 m, look at it from the other, lock the phone and see the age grow; Stop.
3. Tell the team before turning it on: what is shared, for how long, who sees it. The owner should check whether the park has to declare it under Tunisia's law on personal data (2004-63).

- **Verified (2026-12-26):** the database rules on PGlite (222 tests: who may see a place, that it is one row and goes on Stop, at the end and with the person, who gets a nudge's notification, the limits, one answer only); domain 688, data access 52, feature 427; lint (no errors), stylelint, format, zoneless, types. On the demo build with a pretend GPS, on a phone, a tablet and a desktop in French and Arabic: looked at the page, the dialog, the bar and the map, axe clean, and three scenarios in `teammates.spec.ts` (e2e). The whole Gabes e2e suite: 794 passed, 10 skipped, none failed (8.7 min, `--workers=5`), before two last fixes to `place-sharing.ts` that unit tests cover.
- **Not verified:** a real phone, its GPS and a real notification (nobody was nudged and no place shared on the live app); the French and Arabic by fluent readers.
- The desktop app's built-in browser can't start service workers (error NG05604 in its console): an ordinary Chromium does, on the live app.

**How-to videos in the app (PR #160, ADR-0065, 2026-12-26):**

1. Done 2026-12-26: release published, then merged and deployed. The live app (`https://product-gabes-ops.ahmed-hrichi.workers.dev`) serves the thirty videos and their pictures, one compared with the original, and it plays in Chrome under the live security headers.
2. Still to do, signed in: open Guides, How-to videos on the live app and play one, on an iPhone too.

- **Verified (2026-12-26):** on the demo build with the real files, in Chrome: a video plays with its sound and can be skipped through, on a desktop in English and a phone in Arabic, under the live app's security headers. Looked at on a phone, a tablet and a desktop in the three languages: the list, a page, the progress, no signal, the "?" of Public website. Feature 406 tests; the whole Gabes e2e suite: 776 passed, 10 skipped, none failed (8.7 min, `--workers=5`); lint (no errors), stylelint, format, zoneless, types, the team app's production build. The thirty files in the draft release have the sums in `published.json`. `host.mjs` stops with exit code 1 while the release is a draft.
- **Not verified:** an iPhone; the page itself on the live app, signed in. The French and the Arabic of the new words weren't read by someone fluent.

**How-to videos and the sticky bar (PR #159, live 2026-12-26):**

1. Done 2026-12-26: merged and deployed. The live team app serves the new bar. Still to do: scroll Public website there, signed in as the owner.
2. The owner watches the videos (three languages, ten each, 48 to 68 seconds) and says what to change: words are in `words.<lang>.mjs`, clicks in `episodes.mjs`. Someone fluent should read the French and the Arabic.
3. An Arabic voice, if the owner installs one in Windows: put its name in `words.ar.mjs` and film again with `--lang ar`.
4. Done: they live in a release and play in the app (ADR-0065).

- **Verified (2026-12-26):** all the films opened in Chrome: 1920 × 1080, H.264 and AAC, English and French sound even and never clipped, Arabic silent; frames looked at every 4 or 5 seconds. The bar measured under the header at 390, 1280 and 1600 px in the three languages, with a new test in `team.spec.ts` that fails on the old behaviour. On the demo builds: every page of the team app in French and Arabic on phone, tablet and desktop (518 passed, 1 skipped), and the team, calendar, tasks, camping and courses tests (97 passed, 1 skipped). `product-gabes-feature` 395 tests, lint, stylelint, zoneless check, `product-gabes-ops` production build. The first day's run on the website: site, camping, courses, hosting (66 passed, 8 skipped) and its pages in three languages (111 passed).
- **Not verified:** nobody has listened to the voices (levels are measured, how they sound isn't) or proof-read the French and Arabic. The bar was not tried on a real phone, nor on the live app.

**Conflict checks (PR #147, ADR-0057):**

1. Merge at the owner's yes; there is no migration. Then look at `/today/tasks` on the live app, signed in as the owner (reading only).
2. Next is phase 5, the park's features back one at a time: ask the owner which one first ([`pages-map.md`](pages-map.md), "Switched off in this version").

- **Verified (2026-12-23):** domain 680 tests, feature 395, design system 171; lint (no errors), stylelint, format, zoneless, types. The whole Gabes e2e suite: 722 passed, 10 skipped, none failed (9.6 min, `--workers=3`); after the last two wording and padding fixes, `tasks.spec.ts` (6) and every Arabic team page on a phone (79) again. Looked at on a phone, a tablet and a desktop, Arabic and French, light and dark: the form, the cards, Today. axe-clean.
- **Not verified:** the live app with the team's real plan; the weather check on a real forecast that is past a limit; a real phone; the French and Arabic by fluent readers.
- **Left for later:** a notification when a conflict appears (needs a job on the server); the visitors' calendar (it doesn't know who on the team a booking takes).

**Courses (PR #143, live 2026-12-23, ADR-0056):**

1. Done 2026-12-23: `notices` deployed, then `20270101120000` and `20270101120100` pushed. Checked with reads only: the four tables have RLS and are empty, a visitor reaches none of them nor the team's calls, `request_course` refuses a form with no puzzle, `public_site()` still gives the films and prices with `courses` null, both of the team's phones hear about courses. `courses.manage` went to the owner and the supervisor.
2. Done 2026-12-23: merged and deployed. Seen live: the team's Courses page, signed in as the owner, empty and ready for the first one; the site's `/formations` says no course is open and nothing links to it.
3. Signed in as the owner: Visitors → Courses → add a course **with the owner's own text**, a date, "On the website"; ask for it from a phone on the live site; confirm it; check the notification.
4. The site has no WhatsApp number, phone or email (Website → contact and search): visitors can't write to the park, about a course or the open day of 2026-12-24.
5. The owner still has to give: what each course teaches, who gives it, its length, places and prices, and whether anything approves it.

- **Verified (2026-12-23):** domain 648 tests, PGlite 202 (courses 23: what a visitor, the crew and the team may and may not do), data access 46, site forms 15, feature 385; lint (no errors), stylelint, format, zoneless; production builds of both apps, the site's with the live content and no course (no link, not in the sitemap, `noindex`). The whole Gabes e2e suite: 714 passed, 10 skipped, none failed (10.4 min, `--workers=4`), every new page on a phone, a tablet and a desktop in the three languages, axe-clean. The new calls also ran on a real local Supabase stack. Storybook pictures of the new control made in the Linux image.
- **Not verified:** a course added and asked for on the live project (after the merge); a real notification; a certificate on real paper; a real phone; the French and Arabic by fluent readers.
- **Left for later:** checking a certificate's number online; a link to courses from the home page.

**Desktop frame and UI check (PR #142, live 2026-12-23, `d573eb67`):** checked on the live team app, signed in as the owner, Arabic, 1440 × 900: the frame goes from under the header (72 px) to the window's bottom, menu open and folded; the film names in Requests and the lines of the Action log keep their order. Found there: when the menu is longer than the window, Windows' wide scrollbar showed beside it (15 px of the folded menu's 72; headless pictures hide it): thin and in the app's colours since PR #145 (live 2026-12-23, `691caf82`; on the live app the bar takes 10 px). PR #138 (`fix/gabes-field-alignment`, another session) also changes `pages.spec.ts` and this file: whichever lands second merges main and keeps both.

- **Verified (2026-12-23):** feature 361 tests, lint (no errors), stylelint, format, zoneless. The whole Gabes e2e suite with `checkFrame` on every team page: 627 passed, 10 skipped, none failed (9.4 min with `--workers=4`; it took 27 with one). Then the two Arabic fixes, with the pages they touch run again. On the demo build, 44 pages measured at two sizes: the frame reaches the window's bottom, no gap under the header after a scroll, no sideways scroll; looked at on desktop (1165 to 1920 px), tablet and phone, light and dark, in three languages. A scan of the 44 pages in Arabic: no date pulled apart, no line turned round.
- **Not verified:** the camp and element pages' names beside dates with real data (the demo has none there).

- **Left alone:** `ah-fold-section` puts its arrow before the words at the end of its line, so the arrows don't line up on Team, Weather and Climbing walls (a design system change, with new Linux pictures).

**Action log, sign-ins, passwords, resources (PR #140, live 2026-12-23, `3efcacbf`, ADR-0055):** migration `20261231120000_team_sessions.sql` on hosted (2026-12-23). Checked live the same day, signed in as the owner, reading only: Team shows this device under "Signed in now"; `/team/log` lists the day's changes in words; `/team/resources` shows the real sizes, connections and phone errors; `/account/password` opens beside the menu. Still to try, by the owner: change the own password from the menu; on a second phone, sign that device out from Team and see it leave within the hour.

- **Verified (2026-12-23):** PGlite 177 (team sessions 7: devices newest first and owner only, i_am_here for staff only and the private table refused, sign out one then all with the log line, own other devices kept, crew only themselves, password notes, resources); domain 606; data access 42; design system 167 (`hideLabel`); feature 348 (admin 6: the log in words by day with details, filters by kind and the Show everything reset, opening on one person, copy parity; resources; Team: on now, one device signed out, own other devices, reset asks then hands over with Copy and logs `reset`); lint (no errors), ops build. Demo build at 4317: the log in Arabic right to left, Resources in English (the bars named once), Team on a 375 px phone (Signed in now, the one-time password 9 days old with its warning). e2e page checks (size, touch, axe, first screen) on `/team/log`, `/team/resources`, `/account/password`: 18 of 18 on phone, tablet and desktop, French and Arabic. The whole Gabes e2e suite: 619 passed, 9 skipped, none failed (26.8 min).
- **Not verified:** the current-password check with a real account; a device actually signed out on a real phone; the French and Arabic by fluent readers.

**Site films and filters (PR #139, merged 2026-12-23, `1d8c9db1`):** no migration. After the deploy, on the live site: the programme and the seat page say the same places left for Sa7bak rajel (39 on 2026-12-23); on the team app, Requests → Cinema tickets: the chips and the search, Print chair tickets then Open days shows the open days. Tasks (PR #137, merged 2026-12-23, migration on hosted): after the deploy, plan a task on Today → Tasks, start it with its guide and mark it done.

- **Verified (2026-12-23):** domain 598 tests (places left: the limit or the free seats), data access 41 (one state per ticket), feature 338 (website and requests 32: ticket filters and search, chair tickets put away on another tab, the film's limit beside the free chairs); lint (no new warnings; the site has none), builds (ops, site with prerender), stylelint, format, zoneless. Demo builds: site at 4319 in English and Arabic (desktop and a 375 px phone): Soon on the night, "39 places left" on the programme, the calendar and the seat page, "39 free" on the zone, the calendar right to left with one-letter weekdays, no sideways scroll, axe only the open-day banner's `region`. Team app at 4317 in Arabic: chips with counts, Paid left out (3 of 5), the search by name, Show all, the tab fix, the fold on desktop (rail 72 px, kept after a reload) and on a 768 px tablet (page 505 → 681 px), the chips scroll on a phone; axe light and dark: only the demo banner's `region`. e2e (`pages.spec` and `site.spec`, cinema, seats, requests and the home pages in three languages): 50 of 50 on phone, tablet and desktop.
- **Not verified:** against the hosted database (the programme's `taken_seats` calls, read-only and public); a real phone; the French and Arabic of the new words by fluent readers.

**Public website (branch `feat/gabes-public-site`, ADR-0041):** with the owner, in this order:

1. PR #109 is merged (2026-12-21): the Website and Requests pages reach the live team app with the deploy.
2. Put real content in the Public website page and publish: contact details, WhatsApp, prices linked from the park's activities, photos, the Hijri dates for 2027 once announced.
3. Decide the retention term for visitors' data, then schedule `private.forget_old_visitors`.
4. Pick a domain: change `SITE_URL` in `domain/src/lib/site/site-seo.ts`, then submit the sitemap in Google Search Console.
5. Publishing shows at once for visitors, but search engines need a site build after each publish: consider a scheduled CI build.

- **Verified (2026-12-20):**
  - Tests: domain 454, data-access 30 (site admin 4: safe photo names, the demo's draft and versions, marking requests and tickets), feature 204 (website and requests 9, plus build-sync, wizard, tour and frame updated for the two pages), supabase 92 on PGlite (public site 10).
  - Lint: no new warnings. Format: done.
  - Builds: site demo build (56 pages prerendered) and ops demo build.
  - Site demo build at 4319: home with no console errors; the full seat flow on desktop (zone, a taken seat refused, details checked, ticket with QR, ticket page); a phone in Arabic, right to left; the booking form's presets from `?k=&a=`.
  - Ops demo build at 4320, in French and Arabic: the Website page; a fixed season, published as version 1; the activities editor; the cinema plan and the nights. The Requests page: a request confirmed; WhatsApp links in French and in Arabic, each in its visitor's language.
- **Not verified:**
  - against the hosted database;
  - a photo upload to `site-media` (demo only: `blob:` addresses);
  - the booking form actually sent;
  - the site on a real phone;
  - Lighthouse on the site;
  - the Arabic and French by fluent readers;
  - the 2027 Hijri dates (estimates).

**Guides hub (live, PR #106, ADR-0040):** checked live (signed in as the owner, Arabic): "echelle" found the ladder guide and the torque wrench guide; the ladder guide's runner opened with five ticks and Start held, no draft note (approved in Arabic). Still to do on a real phone: search a word in each language, open a guide, tick, put the phone to sleep mid-guide and come back to the same step; check the screen stays on while the runner is open. Then **phase 3, tasks** (branch `feat/gabes-tasks`, ADR-0054; approved 2026-12-23): open the PR; with the owner's OK push `20261230120000_build_tasks.sql` to hosted **before** merging (`supabase db push --remote`, the CLI talks to a local stack otherwise); merge, then on the live site plan one task, start it from a crew member's phone and mark it done. Not verified yet: a real phone; the migration on a real Supabase stack (only PGlite); two phones planning one task at once; Arabic and French by fluent readers; a tour video for the Tasks step. Then **phase 4, conflict checks** on tasks: one person at two places at once, work on a closed element or an unverified palm, the weather over a task's limits.

- **Verified (2026-12-19):** design-system 133 tests (check item 3: named with its hint and ticks, shows what the page keeps, disabled), domain 434 (procedures 5: every guide and card with steps once, search folding, words in any language with title first, the stages there and back, no checks skipped), feature 195 (hub and runner 7: search by a French word and the empty result, Start only once all ticked then each step to done with focus on the heading, checks after for a knot, the step kept after a reload and carry-on on the hub, an unknown id, links from the guide and knot pages, copy parity), lint (no new warnings), ops build (first download 1.08 MB), stylelint, format, zoneless. Demo build at 4317: phone 375 px in Arabic, "سلم" found "استعمال السلّم" (draft badge), the runner's five ticks held Start until all ticked, step 1 of 3 in large type with focus on it, reload came back at step 2 of 3, the hub offered to carry on there; no sideways scroll; axe on the hub and on both runner stages only the demo banner's `region`. Desktop English: "knot" found 12.
- **Not verified:** a real phone (gloves, the wake lock, sleeping mid-guide); the search's Arabic folding read by a fluent reader with real crew words; the knot runner in the browser (spec only).

**App areas (live, PR #105, ADR-0039):** checked live on desktop (Today, the four area groups, Team, `/build/palms` → `/site/palms`); still to do on a real phone: each area's tab and `/team` from the Menu. Then record the tour's videos again from the demo-park build (`node tools/scripts/gabes-tour-videos.mjs --chapters today,site,guides,tools,team`); the old construction chapter's videos were removed. Then phase 2 (the owner's plan): one guides hub where every guide is steps with checks, photos and what to bring, so anyone can do any task; ask the owner which guides come first.

- **Verified (2026-12-19):** domain 429 tests, feature 188 (frame 7: opens on Today with four areas and Menu, side menu groups and Team last, an area page's tiles, `/build/calc?tab=anchor` to `/tools/calc?tab=anchor`, park screens switched off, Team hidden and refused for the crew, no-access page; build-sync 5: routes and the map agree both ways, each page under its area, a tour step per page, names in three languages, old addresses), lint (no new warnings), ops build (first download 1.07 MB, was 1.11 MB), stylelint, format, zoneless. Demo build at 4317: desktop English and French, side menu groups with each area's pages; tablet 768 px, `/build/palms` redirected to `/site/palms` with Palms lit; phone 375 px Arabic, right to left, four area tabs and Menu, Site lit, no sideways scroll, the Menu focuses Team and access; `/emergency` goes to Today. axe on Today, Site, Guides, Tools and the open Menu: only the demo banner's `region`.
- **Not verified:** against the hosted project (sign-in, no-access with a real account with no role); a real phone; the tour walked through end to end in the browser (its targets are checked by the wizard spec); the Arabic and French area names by fluent readers.

**Team and access (branch `feat/gabes-users-permissions`, PR open):** merge it after review and CI; after the deploy, signed in as the owner on the live site: open `/build/team` from the side menu, add a test person with a role, hand over the one-time password and sign in as them on another phone, switch one permission off on their role and check their menus follow after a reload, then deactivate them. Have a fluent reader check the Arabic and French permission names.

- **Verified (2026-12-19):** design-system 130 tests (switch 3: flips, shows only what the page keeps, locked), domain 429 (roles and access 7: role ids, names, last owner, own access), data-access 26 (demo remote roles and permissions 2), feature 180 (team page 8: list and move a person, last owner kept, owner locked and switching another role's permission, a new account's one-time password, a role from another's permissions then deleted, a second tap before losing one's own access, Arabic, copy for every permission; build-sync, tour and copy parity updated), lint (no new warnings), ops production build (first download 1.11 MB; the page loads only on its route), stylelint, format, zoneless, Storybook baselines regenerated in Docker. Demo-park build at 4318: in Arabic the page lists the six demo people right to left; a switch on the supervisor role flipped and said "حُفظ."; axe on the page clean; on a 375 px phone in English no sideways scroll, and Team and access sits in the More sheet with its icon; the overview's tile and reworded counts show.
- **Not verified:** against the hosted database (the RLS and triggers are the ones the Staff screen already uses, but these six calls were not run there); the second-tap confirm and the one-time password in the browser (spec only); a person's menus changing on their own phone; the French and Arabic by fluent readers.

**3D from recorded data, undo kept, ground anchors (merged, PR #101, `c7de671f`):** after the deploy, signed in on a real phone: on `/build/park-3d` give a palm a lean and direction and see it lean that way; set a tower to 6 m and see its lines rise; reload and undo. Have an engineer read the ground anchor calculator (what it leaves out is said on the page) and the new how-to, and the owner approve the how-to per language.

- **Verified (2026-12-18):** domain 422 tests (park model 6 new: palm lean and fixing height, platform on a leaning trunk, sizes for towers, stairs and ladders, planned items; ground anchor 3: lift and drag, weight, buried block needs the soil's weight, a straight pull up), feature 172 (edit history 11: kept after a reload, refused when changed since and the older steps on the same thing dropped, a week's limit, storage full; 3D shapes 3: lean direction, tower size, see-through), lint (no new warnings), ops demo build, stylelint, format, zoneless. Demo build at 4317: on the 3D park, palm P-01 given 12 m, 6° towards 90° and a dead crown from the side panel; after a reload, two undos took off the crown and the direction; after changing P-01's height on its own page, undo in 3D said it was changed since and saved nothing; T-01 set to 7 m showed "Plateforme à 7 m". A wall added in the PB-01 field designer was undone after a reload. Ground anchor tab: 20 kN at 30°, 1.2 × 1 × 0.8 m block at 24 kN/m³, μ 0.5, factor 1.5 gave lift 10 kN, drag 17.3 kN, 2.3 against lifting, 0.38 against sliding, "not 1.5: about 2.58 m³", all as by hand; the cable end moves with the arrow keys. Phone 375 px in Arabic: the calculator, 3D page and plan right to left with no sideways scroll. axe: all 9 calculator tabs clean (after making the handle diagrams groups), the 3D park with a palm, tower and house selected clean, the plan clean.
- **Not verified:** the lean and crown seen closely in the 3D view (the demo palm is small in the browser pane; the direction is unit-tested); dragging the anchor diagram's cable end with a finger; the "From the cable" buttons with a saved cable calculation (none in the demo); undo kept on the flat plan after a reload in the browser (same `EditHistory` as the 3D page, unit-tested); a phone with storage full; the calculator by an engineer; the French and Arabic by fluent readers.

**Undo and redo on the flat plan (live, PR #99):** after the deploy, signed in on a real phone: on `/build/plan` move a palm, drop a game from the tray, delete one, and step back and forth with the arrows under the north button.

- **Verified (2026-12-18):** feature 165 tests, lint, ops build, stylelint, format, zoneless. Demo build at 4317, desktop: CW-01 selected and dragged off its tower ("Il tient seul maintenant."), the arrow undo put it back on the tower, Ctrl+Y moved it again; "Supprimer ce jeu" then the toast's Annuler brought CW-01 back, redo deleted it again, undo restored it; deleting palm P-01 (confirmed) unhooked Z-01 and one undo put both back. Phone 375 px in Arabic: right to left, arrows under the north button and mirrored, no sideways scroll. axe on the plan: nothing new (the zip line's and north button's `label-content-name-mismatch`, the demo banner's `region`).
- **Not verified:** with a finger on a real phone; the GPS and sighting saves as steps (same `put` path, not clicked through); undo across two phones editing at once (each phone's history is its own; an undo saves its own "before" over the other's later change).

**Undo, turns, sizes, no accidental moves (merged, PR #97):** after the deploy, signed in on the live site with a finger on a real phone: on `/build/park-3d` drag round the view over a tower without moving it, tap the tower and then drag it; add a kitchen, turn it so its door faces the path, make it 5 m wide, then undo and redo; on `/build/plan` pan over a palm without moving it; on a house door use the two flip buttons and look at the door in 3D. Have the builder say whether the size bounds and defaults fit real buildings.

- **Verified (2026-12-17):** domain 411 tests (element shape 6: default and bounded sizes, gate depth fixed, turning, turned outline and door point, door hinge and swing and their flips, no hinge on a window), feature 165 (edit history 7: undo and redo a move, undo deletes an added thing and a new change drops redo, one step for several saves, quick edits of one field merged, no empty step, the keys, typing in a field left alone; copy parity in fr and ar), lint, ops build, stylelint, format, zoneless. Demo build at 4317: on the 3D park a toilet from the tray is selected with turn and size controls; a quarter turn and a 4.2 m width, then undo twice, bring back 2.6 m and 0°, and redo does them again with "Rétabli : WC-01 redimensionné."; on the flat plan a real mouse drag starting on the unselected toilet panned the map and left the toilet where it was, a click selected it, and its sheet turns it (90° → 270° with the about-turn) and shows its size, its outline drawn 6 m long and turned; in the two-room house the door's hinge and swing flip, undo and redo step through them, and in 3D the door stands ajar out of the selected wall. Phone 375 px in Arabic on the 3D park: right to left, no sideways scroll, undo bar and size fields fit. axe on the 3D park, the house designer and the plan with the toilet's sheet open: nothing new (the demo banner's `region`; on the plan, the zip line's and north button's `label-content-name-mismatch` are older).
- **Not verified:** dragging a selected thing in the 3D view in the browser (the pane's synthetic drags don't reach the canvas's pointer capture; the rule is a two-line check in `onDown`); select-then-drag with a finger on a real touch screen; a door's swing seen from inside a room; the size bounds by a builder; the French and Arabic by fluent readers. The flat plan has no undo bar of its own yet (its delete keeps its older single undo). The demo browser's WC-01 sits inside PB-01 in that browser's local data only.

**Houses and fields on the plan (live, PR #96):** after the deploy, signed in on the live site: on `/build/houses` start a cabin, drag an inner wall with a door from the tray against a wall with a finger on a real phone, switch the roof, and look at the house and the paintball field on `/build/plan` and `/build/park-3d`. Have the builder read the house checks and list. Then: record clips for the tour's `build-park-3d`, `build-paintball` and `build-houses` steps.

- **Verified (2026-12-17):** domain 405 tests (house 10: defaults, house walls, cabin and two rooms closed and braced, checks, the T-join snap, house room stamp, roof and list, house element on the plan and in the park, placing clear of a field), feature 158 (houses 2: a cabin from the list; the tray without cover or teams, an inner wall added at 2.5 m, the list with roof and floor and no netting), lint, ops build, stylelint, format, zoneless, graph unchanged. Demo build at 4317: two rooms open in 3D with the plot, floor, both rooms, the inner door and a see-through pitched roof; tabs Wall/House/Checks/Materials, "all clear" on Checks, list 28.7 m of walls, 2 doors, 4 windows, floor 36 m², roof 48.2 m²; the flat plan draws the village field (netting line, area, 32 pieces) and both houses' walls; a new cabin lands beside the field, not on it; the 3D park shows the houses with solid roofs and a Houses tray group. Phone 375 px in Arabic: right to left, no sideways scroll. axe on the house designer (all four tabs), the houses list and the plan: nothing new (the demo banner's `region`; on the plan, the zip line's and north button's `label-content-name-mismatch` are older).
- **Not verified:** the T-join drag with a finger on a real touch screen (unit-tested; the pane sends mouse events); the roof in 3D on a low-end phone; the house checks and board count by a builder; the French and Arabic by fluent readers. The demo browser's H-01 (made before the placing fix) sits inside PB-01 in that browser's local data only.

**Paintball fields and the park in 3D (live, PR #95):** after the deploy, signed in on the live site, build a small room on `/build/paintball` with a finger on a real phone (drag walls from the tray, join two ends, turn the room), and look at `/build/park-3d`.

- **Verified (2026-12-17):** domain 395 tests (paintball 15, park model 9), feature 156 (3D and paintball 8: copy parity, start from a template, add a door wall then extend and join it, materials, not found, park list and a palm from the tray; build-sync, tour and sign copy updated), lint, ops build (first download 1.10 MB, as before: three.js and the new pages load only on these routes), stylelint, format, zoneless. Demo build at 4317: the Village template opens in 3D with 29 pieces; a door wall dragged from the tray onto the 3D ground is added and still there after a reload; from above, a wall dragged in the view moves; a copy dragged against its end says "Joined to the wall it touches" and the two then move together; on the park page a palm dragged from the tray is added, a zip line connects to T-01 then P-01 from the list, the field, tower, wall, palm and line all draw. On a 375 px phone in Arabic (right to left) the page has no sideways scroll and a door wall dragged from the sticky tray onto the view is added; tablet (768 px) in French, two columns. axe on the field designer (all four tabs, wall and start box selected), the field list and the park page: nothing but the demo banner's known `region`.
- **Not verified:** dragging with a finger on a real touch screen (the pane sends mouse events); pinch and two-finger pan; the 3D view on a low-end phone (frame rate, the `low` tier without shadows); a phone without WebGL 2 in the browser (covered by the spec, where jsdom has none: the page says so and works from its lists); the stamp of each structure template in the browser (unit-tested); the wall checks and materials by a builder; the Arabic and French by fluent readers.

**Look-alikes, folding, plan drag (live, PR #93):** signed in as the owner, open `/build/knots/mix-harness` and `/build/knots/mix-carabiner-shape` on the live site, fold a section and reload (it stays folded), and drag a wall from its tower on the plan on a real touch screen. Have a rope-access trainer read the look-alike cards and limits, and a fluent reader the Arabic.

- **Deploy (2026-12-17):** the PR's "Lint, test, build, e2e" failed twice, only on the portfolio shell's Lighthouse (it runs because `@ah/ui` changed). The CI reports put `_ah_ui` at 57 ms of script time at most on the home page, and the same build swung from 623 to 1,312 ms of blocking time between runs, so it was runner noise; attempt 3 passed. Main's CI passed and deployed; the live `build-info.json` shows `e1dde082`. The live pages need sign-in, so they were not opened. In the desktop app's built-in browser the service worker refuses to register ("unknown error when fetching the script") although `/ngsw-worker.js` is served 200 as `text/javascript`; likely that browser, not checked on a phone.

- **Verified (2026-12-17):** domain 371 (knots spec 5, tutorials 7), feature 148 (build-sync 4) and design-system 127 (fold-section 2) tests, lint, ops build (first download 1.10 MB), stylelint, format, zoneless, Storybook baselines regenerated in Docker. Demo build at 4317: look-alike cards in French with sketches; on a 375 px phone in Arabic the overview shows 15 tiles and the fold chevrons point the right way; a folded section stays folded after a reload; desktop side-by-side shows three across and the side menu lists How-to. On the plan, wall CW-01 dragged onto tower T-01 said "Fixé à T-01" and, dragged away, "Il tient seul maintenant". axe on 9 construction pages: nothing new (the demo banner's `region`, and the cable drawing's `nested-interactive` on Calculs, are older).
- **Not verified:** dragging with a finger on a real touch screen; a platform dragged between palms in the browser (code path shared with the wall, not clicked through); the look-alike wording by a trainer; the Arabic by a fluent reader; printing a page with folded sections (print CSS shows them; not printed).

**Knots & gear, climbing walls (live, PR #91):** signed in on the live site, open `/build/walls`, make a wall on the tower, add a starter route and print the materials list; open a gear card (`/build/knots/gear-harness`). Have a rope-access or climbing-wall trainer read the gear cards and the wall checks, and a fluent reader the Arabic; the owner approves each card per language. Record clips for the tour's `build-knots` and new `build-walls` steps.

- **Verified (2026-12-17):** domain and feature tests (climb-wall 23, wall and knot pictures 3), lint, ops build (first download 1.09 MB), stylelint, format, zoneless. Demo build at 4317: `/build/walls` list and library, all 18 photos load; the designer places holds by tap, saves and keeps them after a reload; starter route, own shape and checks work; on a 375 px phone in Arabic the editor is right-to-left with no sideways overflow; the plan shows the wall and its "Design this wall" link; the knots list shows 39 cards. axe: no violations on these pages (only the demo banner's known `region`).
- **Live (2026-12-17):** `build-info` sha `e6857d62`; `/build/walls` and `/build/knots/gear-harness` answer 200; wall and gear pictures are served (`image/jpeg`); `ngsw.json` lists `wall-pictures`.
- **Not verified:** dragging a hold with a finger on a real touch screen; a wall dropped on a tower on the plan in the browser (covered by unit tests only); the wall photos offline from the service worker; the pages signed in on the live site; the gear and wall wording by a trainer; the Arabic by a fluent reader.

**Sign designer (merged in PR #88):** check main's deploy finished, open `/build/signs` on the live site and print one sign at its real size. Then record the tour chapter: `pnpm nx run product-gabes-ops:esbuild:demo-park` and `node tools/scripts/gabes-tour-videos.mjs --chapters signs`. Have a fluent reader check the Arabic sign words, and check the ISO 3864-1 Annex A distance factor and EN 15567-1 Annex B against the standards' text before relying on those checks.

**Knots (live, PR #89):** signed in on the live site, open `/build/knots` and check a video plays. Have a rope-rescue trainer and a fluent Arabic reader read the knots; the owner then approves each knot in each language. Record a clip for the tour's `build-knots` step with `node tools/scripts/gabes-tour-videos.mjs`.

- **Verified (2026-12-17):** domain 314 and feature 141 tests, lint, ops build, stylelint, format, zoneless. Demo build at 4318: the list shows 16 knots with pictures (desktop, no overflow); a knot page on a 375 px phone in Arabic is right-to-left with all 5 pictures loaded, credits and 5 videos.
- **Live (2026-12-17):** `build-info` sha `1dcbdc21`; `/build/knots` and a knot page answer 200; the pictures are served (`image/jpeg`); `ngsw.json` lists `knot-pictures`. Signed out, the page goes to sign-in.
- **Not verified:** the page signed in on the live site; the pictures offline from the service worker (the Browser pane can't register one); the knots' wording by a rope-rescue trainer; the Arabic by a fluent reader.

**Now:** the owner, signed in on the live site, runs Help on a page and checks the floating video shows that step. Then rebase the push-notifications WIP (above) onto main and, with the owner's go-ahead, put it on the hosted project.

**Done 2026-12-10:** the hosted Auth site URL is now `https://product-gabes-ops.ahmed-hrichi.workers.dev` (with `http://localhost:4317` as a redirect), and `GABES_APP_ORIGINS` is set to both. The functions read it on each request, so no redeploy was needed.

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
4. **`GABES_APP_ORIGINS`: done 2026-12-10** (workers.dev and localhost:4317). When the venue's domain exists, add it here, in `config.toml`'s site URL, in the assistant Worker's `ALLOWED_ORIGINS`, and as a custom domain on the Worker.
5. **Backups.** See `gabes-backup.yml`. `GABES_DB_URL` is the project's **session pooler** string, with the database password.

Built since: the equipment register (10), the inspection planner (11), incident reports with photos (9), staff qualifications (3), the emergency plan with the drill log (14), movie nights (18), the system health page (22), the audit log (23), error tracking (24), the weather forecast for planning (the rest of 12) and prices, opening hours and texts (the rest of 6), all live on the hosted project. **Every V1 "Must" feature in `features.md` is now built.**

**Before the park opens with the app**, the owner:

- records everyone's certificates on the **Qualifications** screen. Until then, every post that needs one stays empty and its activity stays closed;
- writes the emergency plan and its numbers with the inspector (**Emergency**, then **Edit the plan**). The demo's plan is a placeholder, and the app suggests no procedure or number;
- has each staff phone open the **Emergency** page once with a signal, so it keeps a copy;
- sets each movie night's capacity from the venue's own safety limit for the screening area, and notes its screening licence. The app suggests no capacity, and without a licence the door counter stays off;
- enters the prices, the opening hours and the visitor rules on **Park info**, then **Edit prices, hours and texts**. Until then, Park info says none are set.

**The forecast is live** (2026-12-01). MET Norway sees `GabesAdventureOps/1.0 github.com/AHrichi/hrichi-platform` as the contact; once the venue has its website, set the secret again with it: `npx -y supabase@3.1.0 --workdir apps/products/gabes secrets set MET_USER_AGENT="GabesAdventureOps/1.0 <website>"`. Optional: `GABES_PARK_LAT` and `GABES_PARK_LON` for the park's own point (default: Gabès, 33.8815, 10.0982).

**Next**, with the owner (the app's V1 "Must" list is done, builds included):

- the first owner on the hosted project (§6, step 2), and the park's setup there;
- the venue's own domain on the deployed Worker (step 4);
- on `/build`: find an arborist or structural engineer for the palms, read and approve each safety guide in each language, and enter the datasheet values (cable MBL, timber grade, weld metal) and the limits for each kind of work;
- email alerts for errors, if wanted (Sentry's free plan, which needs the owner's own account);
- the rest of the "Later" features in `features.md` (ride counts, 16, and the dashboard, 20, are built), in the owner's order. Walk-in sales and takings (19) need the owner's answer first: how walk-in tickets are sold and cash recorded today (`features.md`, open question 2);
- each piece of gear's ride limit, from its maker's manual, on the **Equipment** screen.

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
