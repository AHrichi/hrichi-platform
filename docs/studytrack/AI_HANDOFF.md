# AI handoff: Study Track (hrichi-platform)

A briefing for whichever AI agent picks up Study Track, the owner's study plan tracker. It assumes no memory of earlier sessions. [AGENTS.md](../../AGENTS.md) has the protocol, [ADR-0034](../adr/0034-study-track.md) the decisions.

Last updated 2026-12-08: **The app, its sync and its tests are on the branch `feat/studytrack`. It waits for the owner's review; no PR is open yet.** Nothing is deployed. Merging to `main` deploys it through CI's `affected -t deploy`, to `product-studytrack.ahmed-hrichi.workers.dev`, and redeploys `sync-edge` with the new app and origins.

## 0. Resume in five minutes

1. **Branch:** `feat/studytrack`, from `main` at `f66177e`. Check `git worktree list` first: one agent per checkout.
2. **Install:** `pnpm install --frozen-lockfile`.
3. **Check it's green:**

   ```bash
   pnpm nx run-many -t lint test build -p "product-studytrack*" sync-edge --output-style=static
   pnpm exec stylelint "libs/products/studytrack/**/*.scss" "apps/products/studytrack/**/*.scss"
   CI=1 pnpm exec playwright test -c apps/products/studytrack/web-e2e/playwright.config.mts --reporter=line --trace off
   ```

   The e2e builds the app and serves it on :4316 under its real CSP. The sync server is a `SyncService` in the test process, so no Worker is needed. Free :4316 first.

4. **See it:** run `pnpm nx run product-studytrack:serve-static`, then open `http://localhost:4316`. For real sync locally, also run `sync-edge` on :8789; `libs/platform/sync/README.md` has the steps.

## 1. What this is

The owner's 37-week plan, from 7 Dec 2026 to 22 Aug 2027: Python backend, then LLM apps, then agents, then SAP. It is ported from a single-page tracker he used in a Claude artifact.

- **Today:** the plan's hours with one-tap logging, what to study from, a session form, to-dos (carried over from earlier days), and the milestones in reach.
- **Week:** each day's logged and planned hours, materials, the week's hours (Ramadan and holidays), habits and milestones.
- **Learn:**
  - by month;
  - the Fluent Python chapter plan, with ticks;
  - every material by phase;
  - add your own.
- **Plan:**
  - phases with skills, estimates, Mark done, milestones and gate checks;
  - settings: hours, study days, end-date mode, referrals;
  - backup and restore (the single-page tracker's backups work);
  - **Your devices**, which is device sync.
- **Progress:** KPIs, the burn chart, gates, and the end date with its history.
- **Jobs:** applications, the interview rate, and the odds of an offer by Gate 4.

## 2. Status

| Slice                                            | State                                 |
| ------------------------------------------------ | ------------------------------------- |
| Domain: data, model, state, sync records         | **Built, tested, waiting for review** |
| Feature: store, outbox, six screens, sync panel  | **Built, tested, waiting for review** |
| App: PWA on :4316, icons, service worker, deploy | **Built, tested, waiting for review** |
| `sync-edge`: `STUDY_SYNC` in `SPECS`, origins    | **Built, tested, waiting for review** |
| Portfolio catalog card                           | Not started (owner's call, §6)        |

**Verified (2026-12-08):**

- Unit tests:
  - domain, 21: the 885-hour plan, data integrity, the model, odds, backups, and record round trips and deletions;
  - feature, 16: the outbox (it acknowledges only the version sent), stamps, `queueAll`, actions with undo, and the screens through the router with keyboard shortcuts and folding;
  - `sync-edge`, 15, unchanged.
- Lint, strict stylelint, `check:zoneless`, and the production build (initial 675 kB raw, 162 kB transferred).
- End to end, 5 of 5:
  - two devices link by code;
  - B gets A's session;
  - A gets B's to-do;
  - A's deletion reaches B;
  - A removes B, and B keeps its tracker;
  - a `#link=` code fills in and waits;
  - the tracker survives a reload;
  - a single-page tracker backup restores;
  - all six views are axe-clean at 390 px (light) and 1280 px (dark), with no sideways scroll and no CSP errors.
- Screens checked by eye at 1440 px in light and dark, and at 390 px.

**Not verified yet:**

- Sync against the deployed `sync-edge`; only the in-process `SyncService` has been tried.
- The PWA installed on a real phone, and offline after install.
- Lighthouse; there is no `lighthouse` target yet.

## 3. Code map

| Where                                                  | What                                                                                    |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------- |
| `libs/products/studytrack/domain/src/lib/plan.data.ts` | Skills, phases and gates, milestones (append only: ticks use the index)                 |
| `…/domain/src/lib/materials.data.ts`                   | 72 materials, main per phase, optional ones, Fluent Python chapters                     |
| `…/domain/src/lib/model.ts`                            | `trackModel`: fill, pace, gates, end, series; standings                                 |
| `…/domain/src/lib/state.ts`                            | `TrackState`, the single-page tracker's shape; `normalizeState`, `parseBackup`          |
| `…/domain/src/lib/sync.ts`                             | `STUDY_SYNC`, `studyParts`, `changedParts`, `applyParts`                                |
| `libs/products/studytrack/feature/src/lib/state/`      | `StudyLocal` (localStorage, stamps, outbox), `StudyStore`, `StudyActions`, `StudyPrefs` |
| `…/feature/src/lib/shell/`                             | Header, metro line, tabs, theme menu, toast, `provideStudySync`                         |
| `…/feature/src/lib/screens/`                           | The six views                                                                           |
| `…/feature/src/lib/styles/study.scss`                  | Shared `st-` classes and the phase colours, loaded by the app                           |
| `apps/products/studytrack/web`                         | The app; `web-e2e` its Playwright suite                                                 |

## 4. Hard rules

- The platform's rules apply:
  - tokens-only `.scss` and logical properties (strict stylelint);
  - no `innerHTML`, no `@angular/animations`, zoneless;
  - axe-clean.
- Milestones and gate checks are stored by index: add new ones at the end, never in between.
- Every change goes through `StudyStore.commit`, which saves, queues sync and records the projected end. Never write localStorage from a screen.
- A new kind of data needs a record kind in `STUDY_SYNC`, a case in `applyParts`, and a test.

## 5. Commands and gotchas

- The e2e forces reduced motion for axe: a view fading in measures as low contrast.
- In this cloud sandbox, Playwright's Chromium build differed from the installed one, so the runs used a symlinked browser folder (`PLAYWRIGHT_BROWSERS_PATH`). CI installs its own.
- The study plan's dates are fixed in `dates.ts` (`START`, `TARGET_END`). The tests that depend on dates use explicit days, not the real date.

## 6. Next step

1. **The owner reviews `feat/studytrack`**, then opens a PR. Merging deploys the app and the new `sync-edge` config.
2. **On two real devices**, turn on sync on one, link the other from Plan → Your devices, and check that a session logged on the phone shows on the laptop.
3. **The owner's calls:**
   - a card for Study Track in the portfolio's Apps catalog (a key in `app-visibility.ts` and copy in five languages);
   - a `lighthouse` target like BARQ's;
   - a FastAPI version of the sync server as a Phase 1 exercise, speaking the ADR-0032 protocol.
