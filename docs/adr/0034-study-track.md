# ADR-0034: Study Track, the study plan tracker, with device sync on sync spaces

- **Status:** Accepted
- **Date:** 2026-12-08
- **Milestone:** M2

## Context

The owner follows a 37-week study plan from 7 December 2026 to 22 August 2027. It runs from backend core through LLM apps, agents and SAP. The plan has 34 skills in four phases, gates, milestones, 72 materials and a Fluent Python chapter plan.

He tracked it in a single-page HTML tracker that saved to his Claude account. He asked for it to become an app in this portfolio, with device sync.

What the repo already had:

- Sync spaces (ADR-0032): a Worker on D1 with no accounts, where a device joins with a one-use code. The repo also had the client engine (`@ah/platform/sync`) and a recipe for adding an app.
- Render's free hours, which are shared by the lead API and the Orbit API.

## Decision

**A standalone PWA, `product-studytrack`, on the existing sync spaces.**

- The owner had approved FastAPI and Postgres as long as they were free. Once the repo was open, sync spaces turned out to already do the job for $0 and are tested.
- A second sync server would duplicate them. On Render it would also share the free hours that ADR-0032 kept the sync load off.
- A FastAPI server that speaks the same protocol is a possible later exercise for the study plan's Phase 1. It is not needed for the app.

**Three projects, like BARQ (ADR-0033):**

| Project                      | Holds                                                                                                                                                                                                                                                            |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `product-studytrack-domain`  | The plan data (skills, phases, gates, milestones, materials, chapters), day arithmetic, the tracker's state and its validation, the schedule model (filling remaining hours onto days, the 14-day pace, gate and end dates), job odds, the sync spec and records |
| `product-studytrack-feature` | The store, local storage with its outbox, the shell (verdict, metro line, tabs, theme menu, toast) and six screens: Today, Week, Learn, Plan, Progress and Jobs. Also the sync panel, after SerraCalc's                                                          |
| `product-studytrack`         | The app on :4316, its icons, service worker and deploy target (`product-studytrack.ahmed-hrichi.workers.dev`)                                                                                                                                                    |

**Same state shape as the single-page tracker.** A backup copied from that tracker restores here unchanged. The theme and animation choices it carried are ignored, because here they belong to each device.

**Local-first in localStorage.** The tracker is a small JSON document, and each save makes one synchronous write of three things:

- the tracker;
- the time each changed record was edited;
- while sync is on, the outbox.

Nothing is lost between them. Another tab's save reloads this one through the `storage` event.

**Records:** the tracker is split so that edits made on two devices at once both survive.

| Kind          | Key           | Data                                      |
| ------------- | ------------- | ----------------------------------------- |
| `settings`    | `me`          | Hours a week, study days, mode, referrals |
| `week-hours`  | week          | That week's hours                         |
| `habit`       | `week:habit`  | Present while ticked                      |
| `estimate`    | skill         | A changed estimate                        |
| `done`        | skill         | The day it was marked done                |
| `log`         | id            | One study session                         |
| `task`        | id            | One to-do, with its day                   |
| `milestone`   | index         | The day ticked                            |
| `gate-check`  | `phase-index` | The day ticked                            |
| `application` | id            | One job application                       |
| `material`    | material id   | In progress or done                       |
| `my-material` | id            | A material the learner added              |
| `chapter`     | chapter       | The day read                              |
| `history`     | day           | The projected end recorded that day       |

The outbox comes from a diff of the records before and after each change (`changedParts`), so no screen has to know about sync.

**A device joining a space sends true times.** Records it never edited go out as 1970. A fresh phone joining therefore never overwrites the laptop's settings with defaults: the later edit wins, as everywhere in ADR-0032.

**Pulled records are checked as a backup would be** (`applyParts`):

- data that doesn't fit is treated as a deletion;
- unknown kinds are left alone;
- links must be https.

**Device-only choices:**

- the look: the platform's `plain`, `paper`, `greenhouse` and `desert` tokens;
- light or dark, from the platform's `PreferencesStore`;
- animations;
- folded sections.

**Design.** The track is drawn as a metro line: four phase colours sized by their hours, gates as stations, the learner as a train at the plan hours done, and a ring where the plan expects them today. It is all tokens. The phase colours are `--st-p1` to `--st-p4`, named on platform primitives, darker by day and lighter at night. Motion follows `prefers-reduced-motion` and the in-app switch.

## Consequences

- **Zero cost.** The app is static on Cloudflare. Sync shares `sync-edge` and its D1 allowance with SerraCalc.
- **Size.** A year of daily use is roughly 600 sessions, 800 to-dos and 200 history days, well inside a space's 5,000 records.
- **The sync Worker** lists `STUDY_SYNC` in `SPECS`, and its origins in `ALLOWED_ORIGINS`: production and `localhost:4316`.
- **In the portfolio catalog as a standalone-only card:** a `studytrack` key in `app-visibility`, copy in five languages, and a Launch button that opens the standalone app in a new tab, since it has no page in the portfolio. An embedded demo through federation stays possible later.

- **English only.** Like the single-page tracker, which the owner used in English. The app pins `lang="en" dir="ltr"` after `PreferencesStore.restore()`, which would otherwise apply the portfolio's language.
- **Testing:**
  - Domain (21): data integrity, the 885-hour plan, the model, odds, backups and records.
  - Feature (16): the local store and outbox, actions, and the screens through the router.
  - E2e (5): two browser contexts as two devices against the real `SyncService`, linking by code and by link, plus persistence, backup restore, and axe at phone and laptop width in light and dark with no sideways scroll or CSP errors.

## Amendment, 2026-12-09: system design as a fundamental

The plan had system design only as #20, "System design for AI apps", 30 h in phase 3. The owner wants it as a fundamental, learned early. They chose to add hours rather than cut another skill.

- **A new skill, #35 "System design fundamentals"**, 15 h in phase 1. It is studied from the owner's own System Design course on the portfolio: Foundations, Scaling, and Data & Storage. Its milestones:
  - those three modules with their quizzes;
  - the phase 1 API sized on paper;
  - two Design Lab challenges.

  The rest of the course goes to #20, with one more milestone. #35 joins the never-drop list.

- **Numbers stay put.** Logs, estimates, done days and sync records are keyed by a skill's number, so #35 takes the next number and is appended to `SKILLS`. `STUDY_ORDER` (phase by phase, then by number) is what the schedule, the current skill and "next in my plan" follow, so #35 is studied after #8 and before #9. `MILESTONES` stays append-only.
- **The cost:** the skills now add up to 900 h, against the 885 h of the calendar at 25 hours a week. From 9 December with an empty tracker, the projected end moves 5 days later, to 24 August, two days past the target, and each gate about 5 days later. 26 hours a week absorbs it. The calendar (`BASE_HOURS`) is unchanged.
- An older app version rejects #35's records (`isSkill` allows 1 to 34 there), so both devices should be updated before logging #35.
