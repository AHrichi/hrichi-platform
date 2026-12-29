# AI handoff: Code de la Route (hrichi-platform)

A briefing for whichever AI agent or IDE picks up the driving course and simulator. It assumes no memory of earlier sessions. [AGENTS.md](../../AGENTS.md) has the protocol, [ADR-0071](../adr/0071-code-route-driving-simulator.md) the decisions.

Last updated 2026-12-29.

## 0. Resume in five minutes

1. **Branch:** `feat/driving-school`, from `main` at `058534d6`. The owner asked for a pull request to `main` on 2026-12-29; merging it is their decision, and puts the app live.
2. `pnpm install --frozen-lockfile`
3. **Check that it's green:**

   ```bash
   pnpm nx run-many -t lint test build -p "product-code-route*"
   pnpm exec stylelint "libs/products/code-route/**/*.scss" "apps/products/code-route/**/*.scss"
   ```

   Lint through `nx`, not `eslint` from the root: the root doesn't apply this library's own template rules.

4. **See it:** `pnpm nx run product-code-route:build`, then `node tools/scripts/serve-static.mjs dist/apps/products/code-route/web/browser 4321`.

The owner's old app (`code-de-conduit-main`, beside this repo) is the source of the course. Read it, don't change it.

## 1. Where things are

| Part                         | Place                                                                            |
| ---------------------------- | -------------------------------------------------------------------------------- |
| Chapters, questions, exams   | `libs/products/code-route/domain/src/lib/course/`                                |
| Who goes first               | `domain/src/lib/course/priority.ts` (`crossingOrder`)                            |
| 183 signs as shapes          | `domain/src/lib/signs/`                                                          |
| The car, its faults, 13 cars | `domain/src/lib/drive/car.ts`, `vehicles.ts`                                     |
| Lessons, quick decisions     | `domain/src/lib/drive/lessons.ts`, `drills.ts`                                   |
| What is right or wrong       | `domain/src/lib/drive/judgement.ts` (the sums), `judges.ts` (watching a drive)   |
| The demonstration driver     | `domain/src/lib/drive/careful-driver.ts`                                         |
| Keys, touch, game controller | `feature/src/lib/drive/driver-input.ts`                                          |
| 3D                           | `feature/src/lib/drive/scene/`; the map without 3D is `drive/road-map.ts`        |
| Screens, words, progress     | `feature/src/lib/screens/`, `i18n/copy.{en,fr,ar}.ts`, `state/progress-store.ts` |

## 2. Status

Done: the course, tests (practice, exam, against the clock, mistakes, crossroads, sign cards, filmed exams), 13 lessons, ten kinds of quick decision, garage with faults, progress, the portfolio wiring.

**Verified** (2026-12-28):

- The careful driver finished 429 drives (11 lessons × 13 cars × 3 seeds) with no wrong decision.
- A search found a way into the tightest bay of both parking lessons for all 13 cars, with 5 cm to spare. That was a one-off script, not a test in the repo.
- `shell-e2e/src/code-route.spec.ts` (12 tests) under the production security policy: axe on 16 screens (English light at 1280 px, Arabic dark at 390 px), a drive with the keyboard, a test, a crossroads (repeated on 40 random ones), YouTube asked for nothing before play, and the app inside the portfolio. It also passes with the processor held back three times, and the six that click also pass with every action delayed by half a second.
- 103 unit tests (70 domain, 33 feature); the first page downloads 527 kB, and Three.js comes only when driving.

**Page speed, not settled:** `shell:lighthouse` fails on the owner's computer (2026-12-28): phone performance 0.71 to 0.80 against 0.90, everything else passes, and the desktop part doesn't run after that failure. `main` at `058534d6` fails there too, measured in turn with this branch: `/contact` 0.70 to 0.73 on both (5 runs each), `/` 0.68 to 0.70 on `main` and 0.64 to 0.69 here (3 runs each). The same `main` passed on GitHub, so the pull request's checks decide.

**Not verified:** a real phone, a real graphics card (only software 3D), a real game controller, the sound by ear, a screen reader, and the Arabic and French words by a native speaker.

## 3. Things that will bite

- **The parking lessons have no demonstration**: the careful driver can't reverse.
- **A STOP is judged with the eyes to the side.** The drill turns the view; in a drive it's F and G, the edge arrows or the right stick. Traffic must start within 82 m or it is drawn off the land.
- **Asset addresses** use `new URL('drawings/x.svg', import.meta.url)`, so they also load inside the portfolio.
- **Key places, not letters** (`event.code`), so AZERTY works.
- Don't edit a course fact without a source. What was corrected, and why, is in §4.

## 4. Corrections to the old course

- Alcohol limit 0.5 → 0.3 g/L. Motorway sign 130/110 → 110/90 in rain, as chapter 2 says.
- Crossroads `ch5-ps2` and `ch5-ps9`: the order broke the course's own rules.
- Signs B50e and B51 had each other's names; B6b2 is parking by periods, not no stopping.
- Options are shuffled when asked; "all of the above" stays last.
- Chapter 10 (fines, points) could not be confirmed and says so (`checkTheLaw`).

## 5. Next, if the owner wants it

1. A try on their phone, then tune the steering and pedals for touch.
2. A demonstration for parking.
3. Night and heavy rain; a lesson on roundabouts at the wheel.
4. Progress across devices (ADR-0032).
