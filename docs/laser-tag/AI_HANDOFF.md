# AI handoff: BARQ, the laser tag player app (hrichi-platform)

A briefing for whichever AI agent picks up BARQ. It assumes no memory of earlier sessions. [AGENTS.md](../../AGENTS.md) has the protocol, [ADR-0033](../adr/0033-barq-laser-tag.md) the decisions, [poc-plan.md](poc-plan.md) the plan.

Last updated 2026-12-29.

- **Live:** P1 to P6 (the proof of concept, [AHrichi/hrichi-platform#58](https://github.com/AHrichi/hrichi-platform/pull/58)), P7 (the team's areas, the demo, the gear and the 3D studio, [ADR-0069](../adr/0069-lasertag-gear-and-team-areas.md), [#168](https://github.com/AHrichi/hrichi-platform/pull/168)) and the first-visit pages ([#171](https://github.com/AHrichi/hrichi-platform/pull/171)).
- **Live too: P8**, the movable arena, evenings and launch steps ([ADR-0070](../adr/0070-lasertag-movable-arena.md), [#172](https://github.com/AHrichi/hrichi-platform/pull/172)), since 2026-12-28. Notifications are on, and players see the first step only, "Games and their numbers", since 2026-12-29.
- **Live too:** a role given on another device ([#174](https://github.com/AHrichi/hrichi-platform/pull/174)), since 2026-12-29.
- **Live too: two apps**, one for the players and one for the team ([ADR-0072](../adr/0072-lasertag-two-apps.md), [#175](https://github.com/AHrichi/hrichi-platform/pull/175), `be187e57`), since 2026-12-29 and checked that day as a visitor (both demos, old `/staff` links, the passkey file). Signing in to the team's app with a real passkey was not checked. See section 2.
- **Live too: start small** ([ADR-0073](../adr/0073-lasertag-start-small.md), [#176](https://github.com/AHrichi/hrichi-platform/pull/176), `c8326af3`), since 2026-12-29 and checked that day as a visitor: seven stages with the arena sixth, two games first, the place's part of a ticket. See section 2.
- **[AHrichi/hrichi-platform#177](https://github.com/AHrichi/hrichi-platform/pull/177), merged 2026-12-29 (`f8cd6de4`), live and checked the same day: five languages and clearer apps** ([ADR-0074](../adr/0074-lasertag-clear-apps.md)). Migration `0011`, applied by the deploy. See section 2.
- **On the branch `claude/lasertag-blender-prototypes`, no pull request yet: prototypes in Blender** for everything a first evening needs, and the arena's shopping list with the right number of posts. See section 2.

- Players' app: https://product-lasertag.ahmed-hrichi.workers.dev
- Team's app: https://product-lasertag-team.ahmed-hrichi.workers.dev
- Worker: https://lasertag-edge.ahmed-hrichi.workers.dev/health

## 0. Resume in five minutes

1. **Branch:** start a new one from `main`, in `.claude/worktrees/lasertag-p1`, unless `claude/lasertag-clear-app` is still open. Check `git worktree list` first: one agent per checkout.
2. **Install:** `pnpm install --frozen-lockfile`.
3. **Check it's green:**

   ```bash
   pnpm nx run-many -t lint test build -p "product-lasertag*" lasertag-edge shared-site-config shared-push-sender learning-edge design-system-tokens --output-style=static
   pnpm exec stylelint "libs/products/lasertag/**/*.scss" "apps/products/lasertag/**/*.scss"
   CI=1 pnpm exec playwright test -c apps/products/lasertag/web-e2e/playwright.config.mts --reporter=line --trace off
   ```

   The e2e starts its own Worker (fresh local D1, test-only secrets) on :8790 and the production builds on :4315 (players) and :4322 (team). Free the three ports first. On Windows, stopping `wrangler dev` can leave `workerd.exe` holding :8790: stop it by its process id.

4. **See it:**
   1. Copy `apps/lasertag-edge/.dev.vars.example` to `.dev.vars`.
   2. Run `pnpm nx serve lasertag-edge` (migrations, then wrangler dev on :8790).
   3. Run `pnpm nx run product-lasertag:serve-static` for the players' app (`http://localhost:4315`), or `product-lasertag-team:serve-static` for the team's (`http://localhost:4322`).

   Passkeys need a real authenticator. The desktop browser pane has none, so sign up in Chrome or on a phone. The first manager claims the venue in the team's app, on **Venue**, with the code in `.dev.vars`. **Quicker: `/demo` needs no Worker and no account.**

**Private material:** the business case lives in `docs/laser-tag/private/` (git-ignored) on the owner's machine, and in the local-only branch `plan/laser-tag-poc`. Never commit or push it.

## 1. What this is

A player app and venue system for a laser tag business in Tunisia, brand **BARQ** (برق). The plan covers QR badges, guests, stats and heat maps, ranks and badges, clans and transfers, meetings, bookings and fights, themes and coupons. A match simulator stands in for the ESP32 gear until it exists.

## 2. Status

| Slice                                                           | State                                           |
| --------------------------------------------------------------- | ----------------------------------------------- |
| P1 to P6: players, matches, progress, clans, bookings, lobby TV | **Live** (#58, 2026-11-29)                      |
| P7a Demo with no account, guided tours                          | **Live** (#168, 2026-12-27)                     |
| P7b Gear: protocol, firmware, referee, printed shell            | **Built, compiles in CI. Never run on a board** |
| P7c Venue management (hours, prices, kits, team, list)          | **Live** (#168, 2026-12-27); migration 0008     |
| P7d Workshop, Guides, 3D studio with Blender and Claude         | **Live** (#168, 2026-12-27)                     |
| First visit, manager's way in, leaks and speed                  | **Live** (#171), checked 2026-12-28             |
| P8a Movable arena: draw, check, simulate, light, buy, themes    | **Live** (#172, 2026-12-28); migration 0009     |
| P8b Evenings, news on phones, one tournament                    | **Live** (#172, 2026-12-28); migration 0009     |
| P8c Start to finish, launch steps, kits "Not built yet"         | **Live** (#172, 2026-12-28); migration 0010     |
| P9 Two apps, players and team                                   | **Live** (#175), checked 2026-12-29             |
| P10 Start small: seven stages, two games first                  | **Live** (#176), checked 2026-12-29             |
| P11 Five languages, clearer apps, how it all runs               | **Live** (#177), checked 2026-12-29             |
| P12 Prototypes in Blender                                       | **Built on a branch. Never printed or tried**   |

**Prototypes in Blender (2026-12-29):** the owner asked for "new prototypes for everything". Seven scripts in `apps/lasertag-gear/blender/prototypes/` draw, at real size, the first set on a table, a new blaster, the vest, the receiver's box, a charging stand, the arena and an evening. Its [README](../../apps/lasertag-gear/blender/prototypes/README.md) says how to build them; the results go to `apps/lasertag-gear/blender/out/prototypes/`, which git leaves out.

- **They are pictures and printable shapes, not tried things.** Nothing has been printed, wired or worn. The scripts check closed surfaces, the printer's size, parts that touch, and the table's wiring.
- **The app doesn't know them.** Its 3D studio still uses `barq_shell.py`. If the owner likes the new blaster, its sizes have to move into `domain/src/lib/gear/shell.ts`.
- `starter-arena.json` is written by `arena.spec.ts`, so the arena drawn in Blender is the app's Starter arena.
- **Fixed on this branch: the arena's shopping list was short of posts.** `postsOf` in `domain/src/lib/arena/kit.ts` now puts a post on each side of every door; doors in a corner or side by side share one. Starter takes 18 posts (the app said 16), Zigzag 26 (24). Braces, weights, cost and set-up time follow.
- **Now (2026-12-29): the vest comes first.** The owner asked for real building steps, the fabric, how every piece attaches, and budgets (low cost, suitable, comfort), clear enough for them and their partner. Prices stay in the private papers, never in this repository or the apps.
  - **Done: a sewing pattern at full size**, `apps/lasertag-gear/vest/` ([README](../../apps/lasertag-gear/vest/README.md)). `python apps/lasertag-gear/vest/pattern.py` writes one PDF for a home printer (cut list, amounts, ten sewing steps with pictures, a page with the way of every cable) and one A1 sheet. `python apps/lasertag-gear/vest/shapes.py` says if anything sewn on the inside overlaps. Nobody has sewn it.
  - **Done: the vest's circuit board, rev A**, `apps/lasertag-gear/board/` ([README](../../apps/lasertag-gear/board/README.md)): a KiCad 10 project, 70 × 30 mm, two layers, routed, for the vest only. `export.py` checks it and writes the board maker's files. On 2026-12-29: 0 errors in the electrical and the board check, 0 open connections, board equal to schematic. **Never built or measured**: the owner's partner reviews it first. Two things it can't do: with a power bank the program always reports a full battery (the 5 V stays constant), and the ESP32 board must never be joined to a computer while the power bank is plugged in. The tracks came from Freerouting; the KiCad files are now the source, there is no script that draws them again. The owner has a private technical report about it.
  - **Done: the same vest in 3D** (Claude's own 3D Builds, private to the owner): four identical light pods clamped through the cloth, a box of 100 × 66 × 22.6 mm and a power bank in two pockets, about 850 g in all. Its holes, flaps, openings, foam and bolt equal the numbers in `shapes.py` (compared 2026-12-29), so the paper pattern stays as it is. **Known weak point:** by calculation a slanting fall on a pod's edge can crack the clear dome (0.71 where 2 is wanted; a straight fall gives 2.15). More plastic didn't help. Next idea: a dome in soft clear TPU, untested. Its 83 building steps and its try-out page match the final shapes and the circuit board; both replay without errors, nobody has built it. A separate safety review hasn't been done: the owner was asked on 2026-12-29.
  - **Written: a private guide** for the owner and their partner (cloth, attachments, printing, wiring, assembly, shops, budgets, pictures), finished 2026-12-29 and sent as a PDF. Ask the owner for its link.
  - **Written: a private full project report** in Arabic, French and English, finished 2026-12-29 and sent as three PDFs, then made longer the same day at the owner's request: use cases, every page of both apps, the look, gear and board details, a timeline, and money step by step. Ask the owner for its link. Known and not fixed: the players' app calls the hand piece "pistol" in Arabic (`copy.ar.ts`, four places), a risky word beside the rule on toy weapons. The owner was told on 2026-12-29; change it once they say yes.
  - **Not in the app yet:** its parts list, wiring and the English guide `build-vest` still describe the older vest (seven sensors in cups on a sports bib, an 18650 cell). With a power bank the vest can't measure its battery, so the app's level means nothing for it.
  - **Fixed on this branch: the vest could flash too fast.** Quick hits made it flash up to eight times a second; more than three can start a seizure. A hit now lights it white for 350 ms (`HIT_LIGHT_MS` in `firmware/src/vest.cpp`), so quick hits join, and the program doesn't build with a shorter flash that breaks the limit. Keep to three a second in every new light effect. No page tells players yet that the vests flash: that has to come before the first evening.
- **The hand piece waits for the owner's answer.** Claude doesn't take the gun-shaped blaster further: no new shape, grip, trigger or print files. Suggested instead: a hand tagger that doesn't look like a gun, for example a round lamp with a ring handle and a thumb button, with the same electronics.

**Five languages and clearer apps (2026-12-29, [ADR-0074](../adr/0074-lasertag-clear-apps.md)):** the owner asked for all languages, one round of UX based on research, a team app that explains itself, and pages about the app and the project.

- **Players:** `i18n/copy.{en,fr,ar,it,de}.ts` and `evening.*.ts`. English is in the app; the others load when chosen. A game's page starts with the reader's own result (`screens/games/game-screen`), the home with what a player comes back for (`welcome/player-home.ts`), and the five places never move (`shell/open-places.ts`).
- **The team's app is in English only, and a human translator has to change that.** Don't write its words in another language as an agent: the guides are about building and using the gear. `node tools/scripts/lasertag-words.mjs` writes the table to fill in. Each piece is a `Spoken` beside its English file; `team-map.spec.ts` fails if a language lacks one.
- **Words load with their page:** `TeamI18n` holds what every page needs, `GuideBook` the guides' steps, `ArenaWords` the arena tools, `team.pick(…)` a page's own. Don't import `guides.en` or `arena-tools.en` from Today, the frame or the Arena's first page: that puts them back in the first download.
- **Finder** (`team/find/`): `find.en.ts` has `also`, the words people would type, for each page. A new page needs a line there.
- **`/venue/app` and `/venue/project`** (`team/keeping/`). When the free limits are read again, change `CHECKED` in `app-facts.ts`. When something is finished or a new choice is made, change `project.en.ts`.
- **Private notes** (`venue_notes`, `server/src/lib/keeping.ts`): managers only. Amounts, agreements and partners' names go there, never in the code.
- **"Save again"** on the counter: `MatchRunner.saveAgain`, and `sameMatch` in the repository, so a match sent twice counts once.
- **One kit alone:** a vest ignores the blaster with its own number (`vest.cpp`), so the first test on a table needs two different numbers. The range guide and the "Gear test" page say so.
- **Checked on 2026-12-29, before the pull request:** unit tests of the five projects, all 22 end-to-end tests, lint, format, project map, and Lighthouse alone (lowest: team `/arena` at 0.78).
- **Checked live on 2026-12-29:** players' pages in the five languages, the team's new pages through the demo, phone and desktop sizes, no errors; migration 0011 applied; the notes answer 401 without signing in; the 30 Gabes how-to files are served. Not tried: saving notes as a manager, a real phone.
- **Accounts keep three languages:** `accountLang` stores German and Italian as English, so the date in their phone notifications is in English.
- **The Gabes how-to videos** are now asked for with the deploy's own token (`tools/gabes-demo-videos/host.mjs`), so that this repository could become private. The owner wants that; it isn't done. It would also end free unlimited checks and branch protection, and close the field app's download link: ask the owner first.

**Start small (2026-12-29, [ADR-0073](../adr/0073-lasertag-start-small.md)):** there is no budget for an arena yet. The owner wants a prototype first, then evenings with friends at a partner's place, then paid ones, and the arena once people have shown that they want to play.

- `domain/arena/way.ts` has seven stages: `table`, `prototypes`, `friends`, `paid`, `regular`, `arena`, `company`. Steps kept their names, so ticks already given stay. New ones are in `WAY_CHECKS` (`venue-admin.ts`); the table has no list of its own, so there is no migration. **Never reuse a step's name for something else.**
- "Four evenings done" and "A first paid evening" count events with a price that are over.
- `domain/events/launch.ts` has seven steps: numbers, leaderboard, **`modes`** (new), friends and clans, progress, heat map, booking. Until `modes` opens, the counter offers two games and one blaster (`domain/match/first-games.ts`, `match-panel.ts`), and a theme that puts Infection first shows Team match. The server refuses nothing.
- **The heat map comes late because real gear writes no positions.** It needs beacons on the arena's walls: not designed, not in the firmware.
- `EveningNumbers.share` is what the place keeps of each ticket, in percent.
- The plan behind this, with its figures, is private: ask the owner. Never write a partner's name or an amount in this repository.

**Two apps (2026-12-29, [ADR-0072](../adr/0072-lasertag-two-apps.md)):** the owner asked for the team's app and the players' app to be separate.

- `product-lasertag-team` is a new application, with its own Worker, address and icon. The merge creates that Worker. Older notes below say `/staff/…`: that is now the team's app, without the prefix.
- One library, two entries: `LASERTAG_ROUTES` with `providePlayersApp()`, and `TEAM_APP_ROUTES` with `provideTeamApp()` from `@ah/products/lasertag/feature/team`. What differs is the token `BARQ_APP` (`state/barq-app.ts`). A page of the other app is `inject(ADDRESS_IN)(side, path)`, never a `routerLink`.
- `shell/app-frame` is the frame of both; `BarqShell` and `TeamShell` fill it.
- `/staff/**` and `/lobby` in the players' app go on to the team's (`screens/moved`), and hand over what the team kept on the device in the link's `#kept=` (`state/carry.ts`).
- **Passkeys stay with the players' address** (`RP_ID`): changing it locks everyone out. The team's app is allowed through `/.well-known/webauthn` and the Worker's `RELATED_ORIGINS`. `serve-static` serves that file with the wrong type, which doesn't matter on localhost.
- The demo's two sides are two apps with a venue each: a booking on one doesn't show on the other.
- `VenueDesk.recheck()` runs at each page change, so someone added to or removed from the team sees it without reloading.
- The players' app went from 81 script files (2.39 MB) to 37 (1.14 MB), before compression.
- **Speed:** the Arena's first page is in the team app's own code, because loading it on demand took a slow phone three trips (Lighthouse 0.69, the limit is 0.75). `import()`-ing its shared pieces together didn't help: the build wraps them, so the trip stays. Its ready-made arenas are drawn once the first view shows. `/join` is the next closest to the limit, in both apps.
- `headStart` (`shell/head-start.ts`, called in both apps' `bootstrap.ts`) asks for the opened page's code before Angular starts, about 0.4 s earlier on a slow phone.
- Dates, numbers and money go through `dateFormat` and `numberFormat` (`i18n/barq-i18n.ts`), which keep one formatter per language and shape. Making one for each number took a slowed-down phone 100 ms on the Arena page.

**A role given on another device (2026-12-29):** the app kept the roles it learned at sign-in, and only "My badge" asked again. The owner, manager since the day before, read "Only a manager can change this page" on a browser that had signed in earlier; someone added to the team saw no "Venue" tab.

- `BarqSession.refresh()` runs when the app opens (`barq-shell.ts`) and each time the team's desk loads (`VenueDesk.load()`), together with the venue, so no page shows an old role first.
- An answer that comes after a sign-out, or after the demo began, is dropped. Before, it signed the person back in on that device.
- A session that ended shows the sign-in on the team's pages, not the form for the set-up code.
- Tests: `state/barq-session.spec.ts` and "getting into the team's pages" in `team-pages.spec.ts`. The client keeps the `fetch` it starts with: a test that delays answers must stub it before anyone signs in. A test can no longer pretend a role or an age on the phone alone; make it true on the service.

**P8 pieces (2026-12-28):**

- **Domain:** `src/lib/arena/` (drawing, checks, light, trials, filling, what to buy, the way; entry `@ah/products/lasertag/domain/arena`) and `src/lib/events/` (events, launch steps, the sums for an evening; the tournament has its own entry, `…/domain/tournament`, and so do the skill ratings with OpenSkill, `…/domain/rating`). These entries keep the manager's and the service's code out of the players' first download.
- **Server:** `movable-arena.ts`, `events.ts`, `event-repository.ts`, held to one storage contract on both stores. `PHONES_A_CALL` is 8 because of the free plan: the manager's page repeats the call until `done`.
- **Web Push:** `libs/shared/push-sender` signs and sends, for this Worker and the learning one. In the app, `state/push-device.ts`, `phone-flag.ts` and `phone-news.ts`; the last one loads only when needed.
- **Team pages** (`feature/src/lib/team/`): `arena/` (six pages; `ArenaDesk` is one for the whole app), `events/` and `way/`.
- **Players' pages:** `screens/events/`, `screens/soon/`, the install card (`ui/install-card.ts`), and `state/venue-today.ts`, which knows what is open, the theme and the next evening. The guard `opened(feature)` sends a closed feature to `/soon/<feature>`.
- **Looks:** `circus`, `neon`, `space`, `jungle` in the design tokens, beside the four of P5.
- **Where a page opens** (`withInMemoryScrolling` in the app's config, and `shell/keep-place.ts`): at its top; "back" returns to where one was; a link with a section, as `/staff/venue#kits`, shows it. All of it holds for a page that loads late. Before, a page opened as far down as the one before it, on the live site too.
- **"Skip to content"** moves the focus itself. As a plain `#barq-main` link it led to the home page, because of `<base href="/">`.
- **Kits:** `gear.built` in the database; the app says "Not built yet" until someone presses "Kit 01 is built". Tests and the demo start from `WORKING_VENUE_SEED`, the real venue from `FIRST_VENUE_SEED`.

**Verified (2026-12-28, P8):**

- Unit and component tests: domain 180, server 121, app 135, Worker 63, learning Worker 22, push sender 3, data-access and site config 4 each. Lint, stylelint, zoneless and the production build pass, and so do lint and tests of all 72 projects the branch can affect. The first download is 171 kB compressed.
- **Page speed**, Lighthouse with devtools throttling: the sign-up page 79 and 3.9 s, the lobby TV 86 and 3.4 s. The branch had pushed both over the budget (72 and 4.7 s; 75 and 4.5 s). `PreferencesStore` no longer brings the portfolio's texts into every app, the ratings have their own entry, and the TV's page loads in one piece instead of two.
- End to end, 20 of 20, on the production build with a fresh database: the 23-step tour; every team page on a phone in the dark, axe clean; an arena drawn, seen in 3D and played in; an evening from the draft to a player who comes; four kits built before the first session. The leak test now also opens the drawing in 3D and leaves a game half-way.
- **The same 20 on a slower computer** (the processor held back three times; the team's 11 also in slow motion, 400 ms a step), after GitHub failed a test that always passed here:
  - A test pressed a "My games" link while the menu and the home both showed one. It now names the one on the home.
  - A contrast check could read a button half way through its change of colour. `settled()` in `web-e2e/src/support.ts` runs such changes to their end first; use it before every axe check.
  - A real bug, in the shared `libs/platform/tour`: a tour that ended just as its card came up lost the keyboard focus. It now goes back to the button that started the tour, with a test.
- **A real notification**, on 2026-12-28, with the built app, a local Worker with throwaway keys, Google's push service and Chrome 159 on Windows: an evening was announced, a player said they are coming, the manager cancelled it. Chrome showed both messages, each within half a second. A new Chrome takes 5 to 8 seconds to register the first time, so the question says so.
- By eye: every new page on a phone and a desktop, light and dark, the players' pages in Arabic, the tournament board at 320 px, and the install card as an iPhone and an Android phone see it.

**Not checked for P8:**

- **A real phone**: installing the app, a notification that rings, and drawing with a finger.
- **Apple's push service** (iPhones). Google's works, see above.
- Anything about the arena itself: nobody has built one. The light and wind numbers are sums on paper.

**First visit (2026-12-27, [AHrichi/hrichi-platform#171](https://github.com/AHrichi/hrichi-platform/pull/171)):**

- **Home** (`screens/welcome/`): a visitor sees what BARQ is, the demo of either side and a door for the venue's team; a player sees every place as a tile.
- **Manager's way in:** the team's app signs people in on the spot and shows two steps. `/join?next=…` comes back after sign-up; `asks` in `BARQ_APP` lets only that app's own pages through.
- **Menus** (`shell/`, `team/team-frame`): one compact header. On a phone the places sit at the bottom; in the team's app they are its tabs. `details[ltMenu]` closes on Escape and on a press outside.
- **Long pages:** Venue is five folds with a one-line summary each; the counter folds the TV, coupons and recovery. A tour opens the fold it points at (`AH_REVEAL`, in `libs/platform/tour`). Booking starts on the first day with room.
- **"Handle" is "username"** in the English the reader sees. The code, the API and the consent text keep the old word.
- **Leaks fixed:** a closed 3D view stayed in memory whole, for two reasons: `OrbitControls` asks for the root node after the canvas has left the page (`keepRoot`), and three keeps each renderer's listener on its shared lighting table (`sharedTable`), both in `libs/three/engine`. The app frame also kept listening to the router after the lobby replaced it. `/staff` also reloads its data when the signed-in player changes.
- **Measured** on the production build: ten pages opened and closed eight times each leave 0 nodes and 0 listeners (before: 439 nodes a visit in the studio, 53 in the lobby). A running match keeps a slow phone (CPU ÷ 4) busy about 3 % of the time. `team.spec.ts` guards the leaks.
- **Verified:** e2e 14 of 14, app 58 tests, tour 19, 3D engine 22, lint, and the tests of every other project that uses the tour or the 3D engine (shell, Gabes, SerraCalc, the labs). By eye: phone, tablet and desktop, light and dark, in English, French and Arabic.
- **Not checked:** a real phone, and a real passkey on the new way in (the e2e uses a virtual one).
- **Seen, not touched:** `autosphere-3d-scene.ts` makes its own `OrbitControls` and may leak the same way. The "Skip to content" link of the portfolio, the Gabes site, the Gabes team app and Study Track is a plain `#…` link too, and leads home from an inner page (seen on the live sites, 2026-12-28; the team app only read, not tried).

**P7 pieces (2026-12-27):**

- **Team pages** (`feature/src/lib/team/`): `team-map.ts` lists every page; `team-frame` gives the tabs, title, line and "?"; pages in `pages/`; words in `i18n/`.
- **Demo** (`feature/src/lib/demo/`): the real service in the page. **Tours** (`feature/src/lib/tours/`), loaded when one starts.
- **Gear** (`domain/src/lib/gear/`, entry `@ah/products/lasertag/domain/gear`): shot, lines, referee, parts, wiring, shell, guides. `barq_shared.h` is shared with the firmware.
- **`apps/lasertag-gear`**: PlatformIO firmware for the three boards and the Blender script. Its own CI, `lasertag-gear.yml`.
- **App state:** `gear-link.ts` (Web Serial and pretend gear), `match-runner.ts` (`startByGear`).

**Verified (2026-12-27, P7):**

- Unit and component tests: domain 116, server 98, Worker 48, app 50, data-access and site config 4 each. Lint, stylelint, format, zoneless and production builds pass.
- End to end, 12 of 12: the staff story, the 14-step tour, the 3D studio's files and a GLB opened back, a guide and the gear test at phone width. Axe clean, no console errors.
- In CI: the protocol's tests pass, the three boards' programs compile, and Blender 5.1 builds all the shell's parts as closed bodies.
- By eye: the team pages at phone and desktop width, the tour, a full match with pretend gear.

**Not checked for P7:**

- **Any real hardware**: no board, blaster, vest, gateway or print exists yet. Web Serial was only tried through pretend gear.
- Claude changing the shell in Blender through the connector. The owner's Blender 5.2 is connected to Claude Code since 2026-12-27: reading the parts and their sizes works, changing them hasn't been tried.
- The guides' text: a draft until the owner approves it.

**Open:**

- **The players' words for events, tournaments, notifications and "Not open yet" are in English only**, in `i18n/evening-words.ts`, and marked as English.
- **The team pages, guides and team tour have no French or Arabic words.** Those readers get English, marked as English. A person should supply the translations: add `team.fr.ts`, `team.ar.ts`, `guides.fr.ts`, `guides.ar.ts` in `team/i18n/` and name them in `team-i18n.ts`; the tour's words are in `tours/tour-words.ts`. An assistant's attempt at the French was stopped by a safety filter, so don't ask one to try again.
- Decided by the owner on 2026-12-28: the movable arena comes first, a building later.

**P1 pieces:**

| Project                        | What it holds                                                                                                                                                                                                                          |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `product-lasertag-domain`      | Rotating QR badge (HMAC per 30-second step) and its six-digit code; signed sessions; Crockford codes; handles (Latin or Arabic, folded); the age rule per country; venue, map (optional size), gear; check-in rules; the wire contract |
| `product-lasertag-server`      | The service as plain functions over a repository port; passkeys via `@simplewebauthn/server`; memory store; the repository contract (`/testing`)                                                                                       |
| `lasertag-edge`                | The Worker: D1 migrations (first venue: 12 vests, 12 blasters), D1 store, CORS, caps, rate limits, masked logs, daily sweep; `deploy.mjs` skips until the database exists                                                              |
| `product-lasertag-data-access` | API client, passkey wrapper (`@simplewebauthn/browser`), session storage                                                                                                                                                               |
| `product-lasertag-feature`     | Shell, welcome, sign-up (Signal Forms), badge, claim, recovery, staff counter; copy in Arabic, French and English                                                                                                                      |
| `product-lasertag`             | The players' app, a PWA on :4315. Deployed by CI from `main`                                                                                                                                                                           |
| `product-lasertag-team`        | The team's app, a PWA on :4322 with its own icon and Worker. Deployed by CI from `main`                                                                                                                                                |
| `product-lasertag-e2e`         | Playwright with a virtual passkey authenticator                                                                                                                                                                                        |

**P2 pieces (2026-11-29):**

- **Domain** (`src/lib/match/`):
  - the match log, compact events that gear and the simulator both write;
  - the warehouse layout scaled to the map, line of sight, a navigation graph;
  - five weapons with range and precision, and a hit-chance model;
  - a seeded simulator for team match, free-for-all and infection;
  - `summarize`: every slot's stats, score, placement, nemesis and heat map; careers; the upload contract.
- **Server and Worker:**
  - the hub uploads the summary it computed (a free-plan Worker has about 10 ms of CPU, too little to score a log) and the server checks it agrees with itself;
  - slots are named from the session's check-ins, never the hub's labels;
  - the raw log is streamed to R2, unread, capped at 4 MB;
  - migration 0003; My games and career;
  - heat maps are shown only to their owner;
  - claimed guests take their games, except by someone who played in the same game (GUEST_TOGETHER).
- **App:**
  - the counter's match panel (segmented controls and steppers, a live arena map, pause, ten times faster, skip);
  - My games with career tiles; a game page with scoreboard, own stats, hit zones, rivals and the heat map in words;
  - three languages.

**P6 pieces (2026-11-29):**

- **Domain** (`src/lib/venue-screens/`):
  - recap facts and lines, and the `barq-recap` assistant profile (no tools, facts only);
  - the guardian rules (`guardianProblem`, `CONSENT_VERSION`);
  - the lobby's messages and calls (`lobbyCall`).
- **Server, Worker and assistant:**
  - children with recorded consent, a passkey code for the child's phone, the child's games and progress, and erasure (`erasePlayer` clears every table that names the player);
  - migration 0007, held to one storage contract (`runGuardianContract`) on both stores;
  - the assistant Worker serves `barq-recap` to BARQ's origins.
- **App:**
  - the lobby TV (`/lobby`, outside the app frame), opened from the counter, following it over a BroadcastChannel;
  - the recap on the game page (with the AI commentator for adults when `assistantUrl` is set);
  - Family (More → Family);
  - the sign-up page points under-13s to Family.
- **Build:** BARQ is now a plain Angular application, no longer a Native Federation remote. Its routes are in the first bundle and the initial chunk is preloaded. `nx run product-lasertag:lighthouse` checks the pages that open without sign-in.
- **Demo:** [demo.md](demo.md), a 15-minute script on the simulator.

**Verified (2026-11-29, P6):**

- Unit and component tests: domain 84, server 84, edge 43, data-access 4, feature 24, assistant-edge 8. Lint, strict stylelint and the production builds pass.
- End to end, 9 of 9, twice in a row:
  - the lobby TV follows a match from the counter's second window;
  - the recap shows on the game page;
  - a guardian makes a child's account, shows the badge and gets a phone code;
  - all 13 screens open in Arabic at phone width, axe-clean and with no sideways scroll;
  - no CSP violations.
  - The e2e Worker now runs with roomy rate limits (`wrangler.e2e.jsonc`, written by `start-edge.mjs` and git-ignored): every test signs up from one address.
- Lighthouse, devtools throttling:
  - accessibility, best practices and SEO 100 on every page checked;
  - performance 78–86, the largest content in 3.3–4.2 s (it was 10–12 s before leaving federation), no layout shift, no blocking time.
  - The 2-second target is still open.

**Not checked for P6:**

- The AI commentator end to end: it needs the assistant Worker with a model key. The request it sends is unit-tested.
- The lobby on a real TV and second screen, and the screens by eye on a real phone.

**P5 pieces (2026-11-29):**

- **Domain** (`src/lib/booking/`):
  - the calendar and slots on the venue's fixed UTC offset (`FIRST_VENUE_BOOKING` holds placeholder hours and prices), booking rules and quotes;
  - coupons and their rules (`couponProblem`, `priceWith`);
  - clan fights (`proposalProblem`, `clanRecord`);
  - themes by date with limited badges (`THEMES`, `themeOn`, `limitedBadges`).
- **Design system:** four looks, `halloween`, `festive`, `summer` and `ramadan` (accent and focus ring only; contrast gate passed).
- **Server and Worker:**
  - slots, quotes, bookings with invites (friends or clan), cancelling, the counter's day and lookup by code;
  - coupons by managers (hashed, audited);
  - fights with a clan-war booking for both clans, and results by staff;
  - the inbox, fed by friend, clan, meeting, booking and fight events;
  - migration 0006, held to one storage contract (`runBookingContract`) on both stores.
- **App:**
  - Book, My bookings with the counter's QR, and the Inbox;
  - Fights on the clan page;
  - the counter panel (bookings, code lookup, fight results, coupons);
  - the theme look and banner, and limited badges on My progress;
  - the nav keeps four links and puts the rest under More;
  - three languages.

**Verified (2026-11-29, P5):**

- Unit and component tests: domain 77, server 77, edge 40, data-access 4, feature 21. Lint, strict stylelint, the token build and the production build all pass.
- End to end, 7 of 7, twice in a row:
  - the manager makes a coupon at the counter;
  - the player books tomorrow with it, gets the QR, and the counter finds the booking by its code;
  - at phone width, the More menu, the inbox and My bookings work;
  - axe is clean, with no CSP violations.
- Bugs found and fixed:
  - a percentage after an amount took a share of the full price;
  - a campaign code whose dashed form reads as ten valid characters was looked up only as a personal code;
  - the roster's "Release gear" buttons had names that didn't contain their visible text (P1, found once axe ran on the staff page).

**Not checked for P5:**

- The screens by eye in Arabic, and on a real phone.
- Fights end to end in a browser.
- The theme look on a day a theme is on (none is on today; unit tests cover the dates).

**P4 pieces (2026-11-29):**

- **Domain** (`src/lib/social/`):
  - clan names and tags;
  - roles and who may change them (`canSetRole`);
  - transfer windows (weeks 1 and 5 of a season) and the 7-day cooldown;
  - clan history by season;
  - the local moderation floor (`moderate`, `moderateMessage`);
  - the tactic board's ops (`applyOp`) and its signed ticket.
- **Server and Worker:**
  - friends; clans with requests and invites, roles, hand-over and disbanding;
  - clan chat: none for minors, a burst limit, three reports hide a message;
  - meetings with RSVP; friends and clan leaderboards; insulting handles refused at sign-up;
  - migration 0005; the social store, held to one storage contract (`runSocialContract`) on both stores;
  - the live board: Durable Object `BoardRoom` (binding `BOARDS`, created by the wrangler migration, nothing to set up), reached at `GET /v1/meetings/:id/live?ticket=`.
- **App:**
  - Friends;
  - Clan (window, cooldown, invitations, founding, the recruiting board, history);
  - the clan page (members and roles, chat, meetings);
  - the meeting page with the live board (pointer or keyboard);
  - friends and clan scopes on the leaderboard;
  - three languages.
- **Hosting:** `prepare-hosting.mjs` adds the edge's `ws(s)` origin to `connect-src`. Chrome doesn't let an `http(s)` source cover a socket on another origin.

**Verified (2026-11-29, P4):**

- Unit and component tests: domain 64, server 61, edge 34, data-access 4, feature 18. Lint, strict stylelint, the production build, and a wrangler dry run with the Durable Object binding all pass.
- The longest production CSP line is 823 characters (the shell's); the limit is 2,000.
- End to end, 6 of 6, twice in a row:
  - a clan is founded, chats (contact details refused) and plans a meeting;
  - the same player on a second device sees the board change live: add, move, delete;
  - axe is clean, with no CSP violations.

**Not checked for P4:**

- The screens by eye at phone size and in Arabic.
- Joining a clan end to end: it depends on the date falling in a transfer window. Unit and screen tests cover joining with a fixed clock.

**P3 pieces (2026-11-29):**

- **Domain** (`src/lib/progress/`):
  - UTC weeks (from Monday) and 8-week seasons;
  - XP per game, levels at 50·L·(L−1), 20 badges in three tiers, 8 weekly challenges (three a week, the same for everyone);
  - OpenSkill ratings per family, snake-draft balancing, the five-attribute player card.
- **Server and Worker:**
  - every upload re-rates its players and stores each line's skill change;
  - `GET /v1/me/progress`; `GET /v1/venues/:slug/leaderboard?scope=venue|country&period=week|season|all` (top 50 plus your own row);
  - `GET /v1/sessions/:id/skills?mode=` for staff;
  - migration 0004: the `skills` table, the score, tags and rating_delta columns with a backfill, a venue/start index.
- **App:**
  - My progress: level bar, a player card that flips, skill, challenges with progress bars, badges, and a share card (canvas PNG: Web Share, or a download);
  - Leaderboard: two segmented controls, a podium, your place;
  - Skill +N on the game page; a balance-teams checkbox at the counter;
  - three languages.

**Verified (2026-11-29, P3):** domain 51, server 43, edge 23, data-access 4, feature 15 tests; lint and the production build; e2e 5 of 5, twice in a row. The match flow now also opens My progress and the leaderboard, and axe is clean on both. A colour-contrast failure showed up once: axe caught the reward text in the middle of a fade-in. The fade is gone, and the animation now only scales.

**Not checked for P3:** the screens at phone size, by eye, in Arabic. The share sheet on a real phone.

**Verified (2026-11-29, P2):** domain 41, server 39, edge 22, feature 13 tests; lint, strict stylelint, production build (the game screens load on demand, 2–3 kB each), Worker bundle with the R2 binding; e2e 5 of 5, including a match from the counter to the player's My games with axe clean.

**Verified (2026-11-27, P1):**

- Unit and component tests:
  - domain 27, server 30 (including the repository contract), edge 19 (the contract on Node's SQLite, the migration seed equal to the server's, HTTP), data-access 4;
  - feature 11: copy completeness; sign-up through the real service rules; a cancelled passkey; the badge's QR equal to a token the server accepts; Arabic right to left; the staff counter checking a player in by handle and code.
- Lint, strict stylelint, the production build with template type-checking (47 kB transferred on first load), the Worker bundling (wrangler dry run).
- By hand in the browser pane: welcome, Arabic layout, sign-up validation and the under-13 notice.
- End to end, 5 of 5 in Playwright's Chromium (CI=1, a fresh Worker and database, the production build under its real CSP, no CSP violations):
  - passkey sign-up and sign-in with a virtual authenticator, axe clean;
  - the under-13 block;
  - Arabic right to left, axe clean;
  - the counter: the venue claimed once, a session opened, a player checked in by handle and code, a guest by a blaster's label, a duplicate refused in words, a claim refused while the guest plays and accepted after the session closes;
  - the service worker registering.

**Not verified yet:**

- On real phones: camera scanning with BarcodeDetector, and passkeys on Android and iPhone.
- The service worker inside the desktop browser pane (its registration failed there; the e2e checks it in clean Chromium).
- Anything deployed: nothing is.

**Launch blockers (before any real player signs up):**

- A lawyer confirms the minors' rule. Law 2004-63, article 28, asks for the guardian's consent and the family judge's authorisation for anyone under 18; the app's setting is under 13, per the owner.
- A written position from Commerce and Customs on the gear: the toy-weapon ban.

## 6. Next step

**The movable arena (P8) is live.** The owner wants a removable arena first, then demo evenings, then one tournament, with the app's features opened one at a time.

Done on the live site: migrations 0009 and 0010, the notification keys (`tools/scripts/lasertag-push.mjs`, run by the owner; running it again changes nothing), and the first launch step. Checked as a visitor on 2026-12-28 and 2026-12-29.

1. The owner tries it on a real phone: install, sign in, turn news on.
2. The owner creates the first evening in **Venue → Events** and announces it. Don't announce for them: it reaches people.
3. After some evenings, the next step on **Venue → What the app shows**.

The owner's own path is in the app: **Today → From start to finish**. It starts with the two launch blockers above.

New words for players go in five languages, the team's in English. **No price or business figure belongs in this repository.**

**Older next steps**

1. The owner (manager on the live site since 2026-12-28) checks the **Venue** page: hours and prices.
2. The two launch blockers above, **before** any blaster is built or imported.
3. Build **one** kit from the Workshop's guides, measure the range, then decide on the rest.

The MVP plan (online payment, push, the parent view, an Android release) is §5 of [poc-plan.md](poc-plan.md). R2 for raw match logs stays off by the owner's choice (it needs a payment method); see the comment in `wrangler.jsonc`.
