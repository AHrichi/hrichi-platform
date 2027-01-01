# AI handoff: Study Track (hrichi-platform)

A briefing for whichever AI agent picks up Study Track, the owner's study plan tracker. It assumes no memory of earlier sessions. [AGENTS.md](../../AGENTS.md) has the protocol, [ADR-0034](../adr/0034-study-track.md) the decisions.

Last updated 2027-01-01 (eighteenth session).

**On `main`:**

- the app, its sync, its tests, the portfolio card and the first library, from [PR #62](https://github.com/AHrichi/hrichi-platform/pull/62);
- library 2, from [PR #63](https://github.com/AHrichi/hrichi-platform/pull/63) (merge commit `f25663b`, 2026-12-08): one study session, the Study view, the fuller reader, video resume and detailed StudyLM notes;
- the premium PDF reader, from [PR #64](https://github.com/AHrichi/hrichi-platform/pull/64) (merge commit `d65f604`, 2026-12-09): continuous pages, thumbnails, highlights, notes, bookmarks, search, read aloud (ADR-0036's second amendment);
- the immersive reader, from [PR #65](https://github.com/AHrichi/hrichi-platform/pull/65) (merge commit `241c40c`, 2026-12-09): full screen like ReadEra, a tap for the bars, sheets, a page slider (ADR-0036's third amendment);
- system design as a fundamental, from [PR #66](https://github.com/AHrichi/hrichi-platform/pull/66) (merged 2026-12-09), described below;
- study methods, from [PR #103](https://github.com/AHrichi/hrichi-platform/pull/103) (squash commit `9e6535f`, merged 2026-12-18; CI passed on it), described below;
- Explain, an AI beside what you read ([ADR-0053](../adr/0053-study-track-explain.md)), from [PR #136](https://github.com/AHrichi/hrichi-platform/pull/136) (squash commit `b3a3a585`, 2026-12-23). It brought [PR #108](https://github.com/AHrichi/hrichi-platform/pull/108)'s changes with it, so #108 was closed without a merge: review intervals stay within a year and in order at the cap, tests for `dates.ts` and the review schedule (§2, ninth session), and the away check in Pomodoro and Deep (§2, tenth session);
- two fixes to the reader's panels and to Explain's search for Ollama, from [PR #141](https://github.com/AHrichi/hrichi-platform/pull/141) (squash commit `7d10ec75`, 2026-12-23; §2, eleventh session).

All deployed through CI's `affected -t deploy` to `product-studytrack.ahmed-hrichi.workers.dev`.

Recalculating the plan's dates ([ADR-0058](../adr/0058-study-track-recalculate-dates.md)) is on `main` too, from [PR #148](https://github.com/AHrichi/hrichi-platform/pull/148) (squash commit `8be7f96e`, 2026-12-23). Its button works on the live site (tried 2026-12-24, with a made-up tracker).

The job-first plan ([ADR-0059](../adr/0059-study-track-job-first.md), from the [market review](market-review.md)) is on `main` as well, from [PR #149](https://github.com/AHrichi/hrichi-platform/pull/149) (squash commit `eb4a2290`, 2026-12-24). 42 skills in three tracks (15 in the plan, 3 every week, 24 parked), hours by week, a guide for each skill (what to learn, materials, where to practise, what you should be able to do), a job title for each skill finished, and a Roadmap page drawn with the new `ah-route-map` of `@ah/ui`. The numbers of skills, milestones and gate checks are never reused. What an older version can't read is set aside and put back (`newerParts`, `StudyLocal.mend`), and `sync-edge` deploys before the app.

Websites and StudyLM inside the app ([ADR-0060](../adr/0060-study-track-websites-inside.md)) are on `main` from [PR #152](https://github.com/AHrichi/hrichi-platform/pull/152) (squash commit `9040a265`, 2026-12-24), deployed, and checked on the live site (§2, fourteenth session).

Following job applications up, with the letter, the answers, the ad and the CV of each ([ADR-0063](../adr/0063-study-track-follow-up.md)), and letting Claude read, add and update them ([ADR-0064](../adr/0064-study-track-claude-connector.md)), are on `main` from [PR #157](https://github.com/AHrichi/hrichi-platform/pull/157) (squash commit `b337ba90`, 2026-12-25), deployed, and checked on the live site (§2, sixteenth session).

PR #103's study methods ([ADR-0038](../adr/0038-study-track-study-methods.md)):

- **recall before Log:** Log opens "What do you remember?", kept on the log, and up to five questions to review;
- **review cards on FSRS-5** (`domain/src/lib/review.ts`): a Review view and seventh tab with the due count, a Review card on Today, "I know it / Not sure" before the answer, Again/Hard/Good/Easy, cards synced as the new `card` kind;
- **revisit cards** for each skill marked done (`rv<n>`) and each Fluent Python chapter ticked (`fp<n>`);
- **focus modes** on the study timer: Free, Pomodoro 25 · 5 (15 after four), Deep 50 · 10, Flowtime; breaks, a chime and a buzz;
- **the away check:** leaving the app for over a minute stops the timer where you left, and a dialog asks whether to count the time; "Keep timing when I leave the app" for a paper book or another tab (on by default for the Study view's links);
- **focus lock:** full screen, no header or tabs, leaving the view or closing the tab asks first; the panel points to Android's screen pinning, since a web page can't block other apps.

Don't open a PR or merge without the owner.

PR #66's system design as a fundamental (ADR-0034's amendment):

- a new skill, **#35 System design fundamentals**, 15 h, studied at the end of phase 1, after #8 and before #9. Its number is new, but `STUDY_ORDER` schedules skills phase by phase;
- the owner's own System Design course (44 lessons, on the portfolio) as a material for #35 and #20;
- three milestones for #35 and one more for #20, appended to `MILESTONES`;
- #35 on the never-drop list. The plan's skills now add up to 900 h against the 885 h of the calendar.

## 0. Resume in five minutes

**Working branch:** `feat/studytrack-editable-phases`, from `main`: changing the phases in the app ([ADR-0076](../adr/0076-study-track-editable-phases.md)), set to merge when its checks pass, as the owner asked (2027-01-01).

**Before it:** `feat/studytrack-editable-plan`: changing the skills and the gates in the app ([ADR-0075](../adr/0075-study-track-editable-plan.md)), merged and live as [PR #178](https://github.com/AHrichi/hrichi-platform/pull/178) (2027-01-01).

**Before that:** `feat/studytrack-view-papers`, from `main`: reading the CV and the cover letter in the app (ADR-0063's amendment). It also holds the notes of `docs/studytrack-connector-live`, which needs no PR of its own. Open as [PR #158](https://github.com/AHrichi/hrichi-platform/pull/158) (2026-12-25); the owner decides when it is merged. Everything before it is on `main`, up to following applications up and the connector for Claude (ADR-0063 and ADR-0064, [PR #157](https://github.com/AHrichi/hrichi-platform/pull/157)).

1. **Branch:** start a new one from `main`. The old ones (`claude/study-track-job-tracking-56f52f`, `feat/studytrack-claude-connector`, `claude/study-track-features-d9dbc1`, `claude/project-thread-ryaagm`, `feat/studytrack-explain`, `fix/studytrack-explain-panel`, `feat/studytrack-job-first`, `feat/studytrack-in-app-sites`) hold work that is already on `main`; leave them. The library touches StudyLM too (`libs/products/studylm/feature`), so still check StudyLM with `-p "product-studylm*"`. ADR-0060 also changes how StudyLM and the portfolio are deployed (`--framed-by`), so all three deploy together. Check `git worktree list` first: one agent per checkout.
2. **Install:** `pnpm install --frozen-lockfile`.
3. **Check it's green:**

   ```bash
   pnpm nx run-many -t lint test build -p "product-studytrack*" "product-studylm*" sync-edge --output-style=static
   pnpm exec stylelint "libs/products/studytrack/**/*.scss" "apps/products/studytrack/**/*.scss"
   CI=1 pnpm exec playwright test -c apps/products/studytrack/web-e2e/playwright.config.mts --reporter=line --trace off
   pnpm nx run product-studytrack:lighthouse   # about 9 minutes; reports in dist/.lighthouse/studytrack
   ```

   The e2e builds the app and serves it on :4316 under its real CSP. The sync server is a `SyncService` in the test process, so no Worker is needed. Free :4316 first.

4. **See it:** run `pnpm nx run product-studytrack:serve-static` (or the `studytrack (static build)` launch config), then open `http://localhost:4316`. For real sync locally, also run `sync-edge` on :8789; `libs/platform/sync/README.md` has the steps.

## 1. What this is

The owner's study plan, to 22 August 2027: a full-stack job first (Angular by hand, Java, SQL, a live shop app, AI agents), then growing in it. It began as a single-page tracker in a Claude artifact.

- **Today:** the plan's hours with one-tap logging, the weekly skills beside it, what to study from, a session form, what finishes the current skill, and to-dos (carried over from earlier days).
- **Week:** each day's logged and planned hours, the weekly skills, materials, the week's hours (Ramadan and holidays), habits and milestones.
- **Learn:**
  - skill by skill (`/learn?skill=14#skill`): what to learn in order, where to practise, what it builds on and opens, the finish line, the job title it brings, and every material;
  - by month;
  - the Fluent Python chapter plan, with ticks;
  - every material by phase;
  - add your own.
- **The library (ADR-0036), on each material and skill:**
  - **Add PDF / Read** on books, articles and your own materials. The PDF stays in this device's IndexedDB and is never synced. `/read/:id` shows it with pdf.js, and the page you're on syncs;
  - the reader has the book's contents, a search across it, the PDF's own links, fit width or page, zoom keys, full screen and swipe;
  - **Watch** on YouTube materials: `/watch/:id` plays them in the nocookie player, and a single video picks up where you stopped;
  - **Websites (ADR-0060):** `/site/:id` shows a material's site inside the app, under a slim bar with Explain, a new tab, the timer and a menu. It keeps its place while it is timed;
  - **Study** for the sites that refuse to be shown in another app: `/study/:id` says so, opens the link in a new tab and starts the timer. Material titles open the material in the view that fits it (`MaterialViews`);
  - **one study session** (`StudySession`): opening a book or a site, playing a video or opening a link times it, across every view and a reload. A bar above the other views shows it; **Log** records a session on the material's skill, with the pages read;
  - **Study in StudyLM** on each skill and in the library's views. It opens StudyLM inside the app (`/studylm/:skill`), at its New Subject filled in with detailed notes (the plan, the skill's milestones and gate, the materials in order, where you are), and StudyLM's own AI makes the roadmap, flashcards and quizzes. It works on while you read: StudyLM stays loaded, one for each skill and three at most.
- **Plan:**
  - phases with skills, estimates, Mark done, Park, milestones and gate checks, then the weekly and the parked skills;
  - **the plan is the learner's to change (ADR-0075):** Move a skill to another phase or turn, Add a skill of their own, bring a parked one back into any phase, Move a gate, and "Back to the built-in plan", which keeps everything studied;
  - **and so are its phases (ADR-0076):** Add a phase with its gate date and skills, Change phase (name, turn, date, checks of their own or taken out), and remove one, which moves its skills to the phase beside it;
  - settings: hours (the plan's own weeks, or the same every week), study days, end-date mode, referrals;
  - backup and restore (the single-page tracker's backups work);
  - **Your devices**, which is device sync.
- **Progress:** KPIs, the burn chart, gates, and the end date with its history.
- **Jobs:** what to do next about each application (send it, write to them, answer, prepare, close it), the applications by stage (to send, sent, replies, closed), applications against the plan's, what the numbers say, what to apply for now, the odds of an offer by Gate 3, and "I got the job".
  - **An application's page (ADR-0063),** `/jobs/:id`: its next step with a day and a message to start from (French or English), the cover letter, what was sent, the ad, notes, the CV, who to write to, and its history. Everything syncs but the CV's file.
  - **Reading the CV and the letter,** in a dialog (`st-job-papers`), from the list and from the application's page. On the working branch, not on `main`.
  - **Connect Claude (ADR-0064),** in Your devices, with a link from Jobs: a key for a custom connector in Claude. Claude lists the applications, adds and updates them and saves their texts. It sees nothing else and deletes nothing.
- **Roadmap (ADR-0059):** the plan as metro lines. Choose a stop for its guide, materials and finish line; below, the ladder of job titles, the weekly loop, and what is parked.
- **Explain (ADR-0053), in the reader and the Study and Watch views:** an AI explains the selected text, the page or the section (in Study and Watch, a pasted passage): Explain, Simplify, Go deeper, Give an example, Quiz me, or your own question. It answers from the owner's own Ollama; Online (the assistant's Worker) only when he chooses it. An answer can be saved as the selected text's note.
- **Review (ADR-0038):** today's cards one at a time (say whether you know it, see the answer, grade it), how it's going, add a card, and every card to edit or delete.

## 2. Status

| Slice                                            | State                          |
| ------------------------------------------------ | ------------------------------ |
| Domain: data, model, state, sync records         | **Merged (PR #62), deployed**  |
| Feature: store, outbox, six screens, sync panel  | **Merged (PR #62), deployed**  |
| App: PWA on :4316, icons, service worker, deploy | **Merged (PR #62), deployed**  |
| `sync-edge`: `STUDY_SYNC` in `SPECS`, origins    | **Merged (PR #62), deployed**  |
| QA pass on all six views, desktop and phone      | **Merged (PR #62), deployed**  |
| `lighthouse` target (`lighthouserc.json`)        | **Merged (PR #62), deployed**  |
| Portfolio catalog card (five languages)          | **Merged (PR #62), deployed**  |
| Library: PDFs, reader, Watch, timer (ADR-0036)   | **Merged (PR #62)**            |
| StudyLM: reads the hand-off, fills New Subject   | **Merged (PR #62)**            |
| Library 2: session, Study view, reader, focus    | **Merged (PR #63), deployed**  |
| StudyLM: 2,000-character focus, shown in lines   | **Merged (PR #63), deployed**  |
| Premium reader: pages, marks, search, aloud      | **Merged (PR #64), deployed**  |
| Immersive reader: tap bars, sheets, slider       | **Merged (PR #65), deployed**  |
| System design: skill #35, course, study order    | **Merged (PR #66)**            |
| Recall before Log, FSRS cards, Review (ADR-0038) | **Merged (PR #103)**           |
| Focus modes, away check, focus lock (ADR-0038)   | **Merged (PR #103)**           |
| Review cap fix, `dates.ts` and review tests      | **Live (in PR #136)**          |
| Recalculate the dates (ADR-0058)                 | **Live (PR #148)**             |
| Job-first plan, titles, Roadmap (ADR-0059)       | **Live (PR #149)**             |
| Explain: an AI beside what you read (ADR-0053)   | **Live (PR #136, fixes #141)** |
| Websites and StudyLM inside the app (ADR-0060)   | **Live (PR #152)**             |
| Job applications followed up and kept (ADR-0063) | **Live (PR #157)**             |
| Claude adds and updates applications (ADR-0064)  | **Live (PR #157)**             |
| The plan changed in the app (ADR-0075)           | **Live (PR #178)**             |
| The phases changed in the app (ADR-0076)         | **On its branch**              |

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

**Verified in the second session (2026-12-08):**

- The QA pass, in the browser pane at 800 px and 375 px, fixed:
  - the page following the portfolio's stored or browser language (`PreferencesStore.restore()`), so a French browser marked it `lang="fr"` and an Arabic one turned it right to left. The app now pins `lang="en" dir="ltr"`; an e2e test covers it;
  - the header's "· planned hours per week", which had nothing before it, now reads "at your planned hours a week" / "at your 14-day pace";
  - Week's day labels breaking over two lines on a phone;
  - KPI tiles one a row on a phone, now two;
  - the Progress gates table (407 px) and the Jobs applications table (375 px) scrolling sideways in a 309 px card. Checks and the channel moved under the name. The e2e now adds an application and fails if any `.st-scroll` table is wider than the screen.
- E2e 6 of 6 (the five before, plus the language one); unit tests, lint, strict stylelint, `check:zoneless`, `format:check` and the production build.
- Lighthouse, devtools throttling, 3 runs a view, all assertions pass:

  | View      | Perf  | A11y | Best pr. | SEO | LCP       | TBT        | CLS |
  | --------- | ----- | ---- | -------- | --- | --------- | ---------- | --- |
  | /today    | 85–86 | 100  | 100      | 100 | 3.4 s     | 0–121 ms   | 0   |
  | /week     | 88    | 100  | 100      | 100 | 3.1 s     | 0–44 ms    | 0   |
  | /learn    | 78–80 | 100  | 100      | 100 | 3.7–3.8 s | 194–270 ms | 0   |
  | /plan     | 84–86 | 100  | 100      | 100 | 3.4–3.6 s | 0 ms       | 0   |
  | /progress | 86–87 | 100  | 100      | 100 | 3.2–3.3 s | 73–120 ms  | 0   |
  | /jobs     | 87    | 100  | 100      | 100 | 3.3 s     | 0–45 ms    | 0   |

  The budget is BARQ's (performance 0.75). Learn has the least room, from its long material list.

- Portfolio card: a `studytrack` key in `app-visibility.ts` and copy in en, fr, ar, de and it in `libs/portfolio/feature-apps/src/lib/apps-page.ts`. A card with no `route` gets a Launch button that opens the standalone app in a new tab (`product-studytrack.ahmed-hrichi.workers.dev`, `localhost:4316` locally). Checked:
  - unit tests in five languages;
  - `nx affected -t lint test` (49 projects);
  - the shell's catalog e2e (the link, and axe on `/apps`);
  - Arabic right to left at 375 px, by eye.
- `export-graph.mjs`: no change (115 projects, 333 dependencies).
- Built later the same day:
  - **A new-version notice.** `StudyUpdates` (`feature/src/lib/state/study-updates.ts`, after SerraCalc's) checks for a new build when the tab comes back and every half hour. It shows a banner between the tabs and the view, with Reload and Later; the next view opens in the new version. A broken cache is cleared, and the tracker in localStorage stays. Checked by 4 service tests and a shell test. In the dev server's pane, the banner reads at 16:1 in both themes, its buttons at 5.7:1 or more, and it fits at 375 px. A real update on a deployed, installed copy is not tried yet.
  - **The home graph.** `product-studytrack` (and its feature and domain) open the standalone app in a new tab. Graph links now also follow the node's app switch in `app-visibility.ts`, so a standalone app's link hides with it. Checked by 2 home page tests, `nx affected -t lint test build` (10 projects) and the hero e2e (5 of 5).

**Verified in the third session (2026-12-08), the library:**

- Unit tests:
  - domain, 30: `youtubeEmbed` (every YouTube material in the plan plays; other hosts, `http:` and look-alike hosts are refused), `canAttachPdf`, every skill has a StudyLM domain, the link's parameters and its 500-character cap, and the `place` record (checked, synced, deleted, absent from old backups);
  - feature, 28: `StudyFiles` on fake IndexedDB (keeps, sizes and frees a PDF; refuses a non-PDF by its first bytes, and one over 500 MB), the timer (rounding, clock, Log through the store), `setPage`, and `removeMaterial` also dropping the page;
  - StudyLM feature, 61: `readHandoff` and `subjectFor`.
- E2e 9 of 9: the six before, plus three:
  - attach a 3-page PDF, Next, arrow key, reload onto page 3, a StudyLM link, axe, five minutes logged as "Read …, p. 3", and Remove PDF;
  - the Watch view, with YouTube answered by the test, axe-clean at 390 px and 1280 px, and the reader's empty state the same.

  The first run found a real axe issue: the page area scrolled but couldn't be focused. It is now a focusable, labelled region.

- In the browser pane: a PDF opens with a selectable text layer, arrow keys turn pages, the page survives a reload, and the YouTube player loads under the real CSP with no console errors. StudyLM's static build (`localhost:4307`) opened New Subject filled in from the link and cleared the link; nothing was created.
- Lint, strict stylelint, `check:zoneless`, prettier on the changed files, and the builds of both apps.
- Lighthouse: all assertions pass on the six views (unchanged; the reader and Watch views are not in `lighthouserc.json`).
- `export-graph.mjs`: no change.
- Build and CSP:
  - pdf.js is `pdfjs-dist` 6.5 (Apache-2.0), copied into `pdfjs/` and fetched only when a book opens;
  - the service worker caches `pdfjs/**` lazily;
  - pdf.js 6 has no eval path, and wasm is off, so the CSP gains nothing for it;
  - only `--youtube` adds `https://www.youtube-nocookie.com` to `frame-src`. Study Track's `deploy` and `serve-static` passed it until ADR-0060; they pass `--sites` now. Its longest `_headers` line is 910 characters.

**Verified in the fourth session (2026-12-08), library 2:**

- Unit tests:
  - domain, 33: `studyLmFocus` (what it says, done materials left out, "aim at review", the 2,000-character cap with 40 long own materials on every skill, no heading without its items), `studyLmLink` passing the notes, and `youtubeEmbed`'s start and origin (a bad one is left out);
  - feature, 33: `StudySession` (rounding, the clock, the note it writes, one material at a time, in progress on first start, Log through the store with the pages, pause, discard, a session left running stopped where it was last seen, a bad stored one ignored) and the study panel's choice when another material is timed;
  - StudyLM feature, 61: the 2,000-character cap.
- E2e 11 of 11. The library's five:
  - the reader: contents, the PDF's web link and its link to page 3, a search with 3 matches and highlights, End, axe with the search open, the StudyLM link's notes, and five minutes logged as "Read …, pp. 1–3";
  - the Study view: a title opens it, Open starts the timer and sets In progress, the bar on Today logs 0.15 h, axe on both;
  - a stand-in YouTube player that reports 2:05: playing starts the timer, the reload starts at 2:02, Play from the start drops it;
  - the Watch, Study and empty reader views, axe-clean at 390 px and 1280 px.
- The e2e book (`fixtures/three-pages.pdf`) now has a table of contents and two links. `fixtures/make-pdf.mjs` writes it.
- In the browser pane at 800 px and 375 px: the Study view, the timer bar, and the reader's contents, search, links and phone toolbar.
- Lint, strict stylelint on Study Track, `check:zoneless`, prettier on the changed files, and the builds of both apps. `export-graph.mjs`: no change.
- The toast after logging now shows hundredths ("Logged 0.15 h"), since the timer logs in steps of 0.05 h.

**Verified in the fifth session (2026-12-09), the premium reader:**

- Unit tests:
  - domain, 43: `reader.ts`, which covers `normalizeMarks` (bad entries dropped, bookmarks de-duplicated, the cap), `sortMarks`, `mergeRects`, `findPattern` (case, whole words, spaces across lines), `findMatches`, `snippet`, page labels and `marksMarkdown`;
  - feature, 41: `ReaderMarks` on fake IndexedDB (highlights, notes and bookmarks kept per book across visits, renamed, removed), `ReaderSearch` against a fake book (starts at your page, steps round it, match case, forgets the last book), `textOf`, `linksOf` (only http and https links), `readPrefs` and `speechChunks`.
- E2e 12 of 12, with no retries on the last run: the library's reader test, updated for the continuous layout (and the PDF's links listed in Contents), plus a new one that covers:
  - selecting a sentence and highlighting it green from the selection tools;
  - B to bookmark, a note on the highlight, and the Markdown download;
  - everything still there after a reload;
  - Ctrl+F, Enter and Shift+Enter through the matches;
  - a thumbnail, then Back;
  - page by page, two across, the night theme, all kept after a reload;
  - the shortcuts dialog;
  - axe with the notes, the thumbnails and the dialog at 1280 px, and with the notes at 390 px.
- axe found two real problems, both fixed in the markup:
  - the sticky reader bar covered the study panel's note field. The bar no longer sticks; the pages scroll in a frame that fills the window below it;
  - on a phone, the PDF's own link boxes are a few pixels tall. Links under 24 px are now pointer-only shortcuts, and every link on the page is listed full size under Contents, "Links on p. N".
- Two runs earlier, two tests passed only on retry:
  - the new reader test, because a page turned less than 1.2 s before a reload wasn't saved yet. The reader now saves the page at once when the tab is hidden or closed;
  - the device-sync test in `studytrack.spec.ts`, which this branch doesn't touch. Watch it in CI.
- In the browser pane, with a 20-page book at 800 px, 1280 px and 375 px:
  - only the pages near the view draw: pages 4 to 8 around page 6, with the rest released;
  - search found 480 matches on 20 pages and boxed the exact words;
  - the selection tools appear centred above the text, and the highlight lands on the line;
  - the marks and the chosen view survive a reload;
  - page by page, two across, the night theme, thumbnails and Back all work;
  - nothing overflows sideways on a phone.
- Lint, strict stylelint, `check:zoneless`, prettier and the build. `export-graph.mjs`: no change.

**Verified in the sixth session (2026-12-09), the immersive reader:**

- Unit tests: feature 44 (adds `sectionAt`, the chapter a page is in), domain 43.
- End to end, 12 of 12, with no retries; the two reader tests also passed three times each with `--repeat-each 3 --retries 0`:
  - on `/read/…` the app's tabs are gone; the top bar names the chapter;
  - a tap on the page hides the bars and Escape brings them back;
  - the page slider goes to a page; Next page, the Study session sheet and its Log;
  - Notes from the More menu, Reading settings, and the old checks (highlights, search, thumbnails, themes, links), axe-clean at 1280 px and 390 px.
- In the browser pane at 375 px and 1280 px with a 20-page book: edge-to-edge pages, tap to hide and show, the Contents sheet, the drawer between the bars.
- Lint, strict stylelint, prettier and the build.

**Verified in the seventh session (2026-12-09), system design in the plan:**

- Unit tests: domain 46 (adds #35's place in `STUDY_ORDER`, its schedule between #8 and #9, its milestones, material and never-drop), feature 44. Lint and the build.
- E2e 12 of 12, with no retries.
- The cost, from 9 December with an empty tracker: the projected end moves from 19 August (3 days early) to 24 August (2 days late), and the phase 1 gate from 4 to 9 February. Setting 26 hours a week in Plan absorbs it.

**Verified in the eighth session (2026-12-18), study methods (ADR-0038):**

- Unit tests:
  - domain, 61 (adds 15): the FSRS schedule (90% at the stability, first intervals 1/2/3/16 days, growing gaps, Again < Hard < Good < Easy, a year's cap, the "sure" counts), the interleaved queue, the stats, cards and revisit cards, `normalizeCard`, the recall on a log, and the `card` record's sync, review and deletion. The sync fixture now holds the largest recall and card, in three-byte characters, under 8 KB;
  - feature, 54 (adds 10): Pomodoro blocks ending at 25 minutes even on a late tick, break and its end, Flowtime breaks, the recall step logging recall and cards, the away check (a glance counts, 12 minutes away asks; count, leave out, stop; keep timing outside), a reload after leaving, the lock and its guard, revisit cards for skills and chapters, adding, editing and deleting cards, and the Review view through the router: K, then Good, then the next review.
- E2e 13 of 13, with no retries on the last run. The new test covers:
  - Pomodoro to a break and Skip the break;
  - the away dialog after five minutes hidden;
  - the lock hiding the tabs, Back asking, then Stay;
  - the recall step with a question;
  - the card due the next day on Review, I know it, then Good.

  It runs axe on the break, the away dialog, the lock dialog, the recall step, and the card with and without its answer. Review joined the every-view axe and overflow pass, at 390 px light and 1280 px dark.

- One real bug found by the tests and fixed: the toast was written before the change, so it always said the cards were full.
- Lint, strict stylelint, `check:zoneless`, prettier, and the builds of Study Track, StudyLM and `sync-edge`. The initial bundle is 874 kB raw, 205 kB transferred.
- In the browser pane at 375 px: seven tabs fit, and a due count sits on Review's corner with no sideways scroll (checked by placing a badge in the page; the tracker there wasn't changed). The study panel with focus and lock fits. Review at 1280 px, empty state.

**Verified in the ninth session (2026-12-20), the review schedule and dates:**

- One real bug found and fixed: near the one-year cap, `nextIntervals` gave Good 366 days and Easy 365, so Good passed `MAX_INTERVAL` and was longer than Easy. The intervals now step down from the cap, so Again < Hard < Good < Easy ≤ 365.
- Unit tests:
  - domain, 87 (adds 26). `dates.spec.ts` is new (15): the day-number round trip, month and year ends, leap years with the century rules, `isIsoDay`'s refusals, `localToday` over midnight and the European clock changes, plan weeks before and after the start, and UTC formatting. `review.spec.ts` adds 11: due dates over month ends, 29 February and the new year, the due-day boundary, Again after a long run, late reviews growing stability more than on-time ones, same-day reviews, the cap, ranges after many answers, queue ties, and `normalizeCard`'s refusals, defaults and round trip;
  - feature, 54, unchanged.
- `pnpm nx run-many -t lint test build -p "product-studytrack*"` (the e2e left out: no UI change) and prettier on the changed files.
- The DST tests build dates from local fields, so they hold in any time zone, but they ran only in this machine's zone.

**Verified in the tenth session (2026-12-23), the away check in focus blocks:**

- Two bugs found and fixed in `StudySession`:
  - a Pomodoro or Deep block that ended while the learner was away counted the time to its end and never asked. A block now waits while `awayAt` is set;
  - "Yes, count it" past the end of a block was cut back to the block's length by the next tick. The time is now kept whole and a new block starts.
- Unit tests: feature, 58 (adds 4; three failed before the fix, the fourth covers a glance away as a block ends).
- Lint, test and build of `product-studytrack*`, and the e2e, 13 of 13. Not tried on a real phone.

**Verified in the eleventh session (2026-12-23), Explain (ADR-0053):**

- It changes shared code too: `@ah/shared/assistant` (a profile's `limits`), `@ah/shared/assistant-engine` (`OllamaModel`, the model ranking moved from WhatsApp, Stop), `@ah/platform/assistant` (`LocalAi`, `workerTransport`, `draft`), `@ah/ui` (blocks of code in `RichText`) and `apps/assistant-edge` (the profile and Study Track's origins).
- With the real Ollama (`qwen2.5:7b`) from the built app under its CSP: the section over two pages, first words in 1 to 7 s once the model is loaded, whole answers in 5 to 60 s, at 1280 px and 390 px. The only requests outside the app went to `127.0.0.1:11434`.
- E2e 17 of 17 (adds 4, with stand-ins for Ollama and the Worker): selected text to a saved note; no Ollama, then Online, checking exactly what is sent; a site Ollama refuses; a pasted passage in the Study view. Axe on each, on a phone and a laptop.
- `nx affected -t lint test` against `main`: 73 projects pass.
- The device-sync e2e failed now and then (1 run in 12 with retries off). A removed B while B's sync on opening Today was still under way, so B learned it there, and the "removed" message is kept only until the next page load. The test now waits for that sync (12 of 12). The app still forgets the message on a reload: `SyncEngine.end('removed')` keeps it in memory only.
- Lighthouse failed locally on Learn (0.71) and Plan (0.72) while the laptop was busy (its benchmark index fell from 2,900 to 1,400–2,400); the other four views scored 80–85. `main`'s build and this one, alternated four times each on the same busy laptop: Learn 66 against 68, Plan 78 against 78. So it isn't this change, but watch both in CI.
- Storybook in CI's image (`tools/scripts/visual-baselines.mjs`): 871 checks pass; the new code-block story has its two baselines. A new story or a new link between projects needs that script or `tools/scripts/export-graph.mjs` before pushing: CI refused PR #136 once for both.
- WhatsApp now compiles the shared engine, and it is the one app without `strict`: there `if (!x.ok)` doesn't narrow a union, `x.ok === false` does. CI's build caught it; `nx affected -t build` (22 projects) passes since.
- The first load is smaller, because the reader, Watch and Study load when opened: 216 kB gzip, against 239 kB on the live site that day.

**Verified in the twelfth session (2026-12-23), recalculating the dates (ADR-0058):**

- Domain 114 tests, feature 65, e2e 21 of 21 (adds 3: the dialog on a phone, a tablet and a laptop, with axe; and the device-sync test now moves the dates on one device and finds them on the other).
- Serve the build for e2e with `product-studytrack:serve-static` only. `tools/scripts/serve-static.mjs` alone skips `prepare-hosting.mjs`: no `site-config.json` (Explain's online test fails) and no CSP (that check passes without testing anything).
- Not tried yet: a real phone, and the owner's own tracker.

**After Explain went live (PR #136, squash `b3a3a585`, 2026-12-23), checked on the live site in a clean browser:**

- Online answers there in about a second, at 1280 and 390 px, from the deployed Worker (`gpt-oss-120b`).
- Two problems found there, fixed in PR #141:
  - wider than 700 px, the page's invisible text lay over every drawer of the reader and took its taps (both were at `z-index: 1`). The stage is now its own layer. An e2e at 820 px covers it, and fails without the fix;
  - Chrome asks before a site may reach programs on the device, and `LocalAi` gave up after 5 s with "Ollama isn't running". It now waits a minute (`asking`) and says when the browser refused (`denied`).
- E2e 18 of 18; `nx affected -t lint test build`, 7 projects; no point of the panel is under the page at six widths, 390 to 1280 px.

**After PR #141 went live (2026-12-23, CI run 51384976930), checked on the live site in a clean browser with a short test PDF:**

- No point of the Explain panel is under the page at 1280, 1024, 820, 768, 701 and 390 px, before and after an answer, and "This page" and "This section" both respond. Search, Contents and Reading settings are clear too, at 1280, 820 and 390 px.
- Online answers in 1.2 to 1.4 s at all six widths.
- Without Chrome's permission, the panel says it can't reach Ollama and to choose Allow. With the permission granted, it shows the `OLLAMA_ORIGINS` command, because Ollama still refuses the site.

**Not verified yet:**

- **Explain:**
  - a real book: the section's end depends on headings standing on their own line in the PDF's text. When one isn't found, the whole page is used;
  - the first question while the model is still loading from disk (about 2 minutes), beyond the message shown.

- **The review cap fix:** no e2e or browser check; it changes only the days shown on Hard and Good for cards over about ten months' stability, which no real tracker has yet.

- **Study methods (ADR-0038):**
  - update every device before writing cards: an older version ignores `card` records and may not fetch them again after it updates (as with #35);
  - the chime and the buzz on a real phone, and a block ending while the phone is locked (a background tab ticks late; the block still ends at its length, but the chime waits for the tab);
  - full screen on a phone, and `beforeunload` there (mobile browsers often skip it);
  - the away check on a real phone: switching apps fires `visibilitychange`, but a phone that kills the tab only asks on the next open;
  - a review queue of hundreds of cards (all cards are listed in one fold on Review);
  - Lighthouse on Review (not in `lighthouserc.json`).

- **System design in the plan:**
  - a device still on the old version ignores #35's records (they fail its `isSkill` check) and may not fetch them again after it updates. Update both devices before logging #35.

- **The immersive reader:**
  - on a real phone: the tap timing (it waits 220 ms so a double tap can select a word), the safe-area padding under a notch, and the swipe and edge taps page by page;
  - the chapter name on a real book with a deep outline (the test book has three chapters);
  - right to left: the edge taps turn the other way, untested.

- **The premium reader:**
  - read aloud with a real voice (`speechSynthesis` isn't in the tests);
  - pinch zoom on a real touch screen;
  - a long book of 500 pages or more, for scrolling, memory, and search time;
  - a book with page labels (roman numerals) and one with rotated pages;
  - the reader in Arabic (right to left): the selection tools place themselves from the inline start, but this wasn't tried.

- The YouTube spot against the real player. Only a stand-in that speaks its `postMessage` protocol was tested; YouTube doesn't document that protocol, so check on the deployed app that a video starts where you stopped.
- Full screen and swipe on a real phone or tablet.
- Search on a long book (it reads every page's text once, then keeps it for the visit).
- The detailed notes producing a better roadmap in StudyLM's n8n workflow; only the link was checked.
- Lighthouse on the new views. The six views are unchanged.

- The library on a real phone. Android Chrome with a large PDF (300 MB and up), and whether `navigator.storage.persist()` is granted to the installed PWA.
- A PDF with JPEG 2000 or JBIG2 images. They decode through pdf.js's JS fallbacks, because wasm is off; this is untested.
- The hand-off against the deployed StudyLM. Only the local static build has been tried.
- The reader and Watch views under Lighthouse.

- The PWA installed on a real phone, and offline after install.
- The graph link on the deployed site, and the catalog's axe check in Arabic (the e2e runs in English; Arabic was checked by eye).

**Verified in the thirteenth session (2026-12-24), the job-first plan (ADR-0059):**

- Unit tests: domain 180, feature 94, the route map 23. Three files guard what is saved:
  - `plan.spec.ts` holds every skill, milestone and gate check number from before, and fails if one changes hands;
  - `earlier-backup.spec.ts` restores a backup as the earlier version wrote it, with a record on every number, and loses nothing;
  - `older-version.spec.ts` lets an earlier version save over a new tracker, and finds everything again at the next start.
- E2e 27 of 27 on the production build. New: `roadmap.spec.ts` (the whole map drawn with nothing touching at 390, 820, 1280 and 1600 px, with axe; a skill confirmed, and the title that moves; the details on a phone). The device-sync test also ticks a "can do" item and parks a skill on one device, and finds both on the other.
- Lighthouse, devtools throttling, 3 runs a view, all assertions pass:

  | View      | Perf  | A11y | Best pr. | SEO | LCP       | TBT  | CLS |
  | --------- | ----- | ---- | -------- | --- | --------- | ---- | --- |
  | /today    | 79–81 | 100  | 100      | 100 | 3.8–4.0 s | 0 ms | 0   |
  | /week     | 80–81 | 100  | 100      | 100 | 3.8–3.9 s | 0 ms | 0   |
  | /learn    | 77–78 | 100  | 100      | 100 | 4.2 s     | 0 ms | 0   |
  | /plan     | 78–79 | 100  | 100      | 100 | 4.1 s     | 0 ms | 0   |
  | /progress | 79–80 | 100  | 100      | 100 | 4.0 s     | 0 ms | 0   |
  | /jobs     | 82    | 100  | 100      | 100 | 3.7 s     | 0 ms | 0   |
  | /roadmap  | 79    | 100  | 100      | 100 | 4.1 s     | 0 ms | 0   |

  The limits are 75 and 4.5 s. That morning, with the machine quieter, Learn had 80 and the Roadmap 82. Each view is a few points under the second session's numbers: the first load has grown since. CI's own run last passed for PR #148, before this branch.

  Two problems it found, both fixed: Learn drew every material and chapter on each visit, inside folded cards, and now builds them when a card first opens (`@defer`); the Roadmap loaded on its own, which cost a second trip to the server for 7 kB, and now loads with the other views.

- Storybook in CI's image: all 887 checks pass (axe and pictures), with six new pictures, the route map's, and no other changed. Repeating the new ones found that a map drawn before its web font arrived kept its lines where the stand-in font had put them (1 run in 5, right to left). It now watches its names; compared eight times over since, 96 of 96.
- Every link of the materials opened that day: 116 of 122 answer with the page they name. The other six refuse scripts: five O'Reilly pages (paid, shown only when already in use) and one SAP Community post (a parked skill).
- The screens by eye, 375 to 1600 px, light and dark, and right to left for the map and the materials.

**After PR #149 went live (2026-12-24, CI run 51593688597), checked on the live site in clean browsers, with made-up trackers and sync spaces:**

- **The server:** the deployed `sync-edge` keeps `can-do` and `parked`, a `card`, a log of nearly 8 KB and a milestone, and a second device reads each back unchanged. Just before the deploy it refused the two new kinds as `invalid`, so the check can tell.
- **Two devices** (1280 px, and a phone's 390 px) linked with a code: a "can do" tick and a parked skill cross over, "Recalculate my dates" works and the other device follows, and the cloud copy is deleted from the app.
- **The Roadmap** at both sizes: 19 stops, nothing touching, no sideways scroll, no error in the console.
- **A device that had the earlier version installed,** with a record on every number: it opens straight in the new version (`navigationRequestStrategy` is `freshness`) and loses nothing. It still says that a new version is ready; one Reload clears that.
- **A tab left open in the earlier version** (its real files, from that device's cache): when it saves, it drops the new ticks; the new version puts them back, and keeps the sessions logged in the old tab. Its notice and its Reload button work.
- **A device still on the earlier version, with sync on:** it can't show the new ticks, and fetches them once it updates.
- The portfolio card in the five languages, the route map in the live Storybook, and all 19 sites open without a page error.

**Found there, then fixed in the shared engine (`libs/platform/sync`, so for SerraCalc too):** leaving sync while a sync was in flight. After "Delete the cloud copy" or "Turn off on this device", the reply still on its way saved the old link again, and the device said "Synced", then "This device was removed from device sync". If sync was turned on again before that reply came, the old link replaced the new one, and the device fell out of the new space too. The engine now drops a reply that isn't about the link the device has (`SyncEngine.linkedAs`). Thirteen tests cover it, and each part of the fix fails one when removed. In a browser, with the reply to `/v1/sync` held back, the old code got it wrong in both apps and the new code gets it right.

**Found there, not fixed: two open tabs keep setting off each other's sync** (also in the shared engine, since ADR-0032). Each sync saves the link with a new `lastSyncAt`; the other tab hears that as a `storage` event, and `SyncEngine.reload` starts a sync for it, which does the same back. It goes on until one tab happens to find the other still syncing. Measured on the live pages with a server in memory: two idle tabs, both visible, synced 115 times in 3 seconds in Study Track and 417 in SerraCalc; one tab, none. With the live server's limit of 60 a minute and a delay of 100 ms, they reached the limit in 7 to 8 seconds, and a tab said "Sync will try again shortly." The limit is per address, so other devices at home would wait too.

**Not verified yet, from that session:** a real phone, and the owner's own tracker.

**Verified in the fourteenth session (2026-12-24), websites inside the app (ADR-0060), on the branch:**

- **The sites themselves:** `pnpm check:study-sites` asked all 108 links that aren't videos, in a real browser, on a page with Study Track's address. 45 show and 63 refuse, as the lists say. One of the 63 is the System Design course, whose site needs this branch's deploy. One of the 45 is Angular's live tutorial, whose editor doesn't run in a frame.
- **In the built app, under its real policy,** all 44 outside sites on the list opened at 1280 and at 390 px, with their text there and no sideways scroll. The BBC's page is readable in 3 s but tells the browser it has loaded only after more than 30 s. The view waited for that and kept saying it was opening; it now goes by the page that replaces the frame's blank one.
- **With react.dev,** also by hand: the site has the focus when it arrives, so Page Down scrolls it at once; a link in it moves only the site, Back and Forward step through its pages, and after Today and back it is at the same scroll position. Seen at 390, 768 and 1280 px, light, dark and right to left.
- **StudyLM** (its local build) opens in the app at New Subject, filled in, and its `confirm()` and saved data work there. On a phone its dialog squeezed Cancel to three lines; the buttons now wrap.
- **StudyLM's AI works on while you read.** Going back to the book used to close the page the AI works in, and what it was writing was lost. Checked with the real StudyLM and stood-in n8n answers: a roadmap asked for, back to the course, the answer six seconds later, and the roadmap was there on return. With four skills one after the other, each page loaded once and what was typed in the others stayed.
- **Copies of StudyLM stay in step.** Each saves a whole subject from what it holds in memory, so one kept open could put its older version back over newer progress (two tabs already could). Whoever saves now tells the others. With both apps built and two skills open, a subject made in the second copy was in the first one's list on return, and gone once it was deleted there. Answers inside a lesson aren't passed on: that would reload an open lesson at every answer given elsewhere, so the same lesson open in two copies still keeps the last one saved.
- **Right after the deploy:** a browser that already has StudyLM's service worker, from the version nobody could frame, shows it inside at the first try. Checked with a real service worker, which refused before the change.
- **Hosting:** the files written for all 20 production deploys were compared with `main`'s. Three differ, by one line each: Study Track (`frame-src`), StudyLM and the portfolio (`frame-ancestors`).
- **A new version waits** while a site or StudyLM is loaded. It would have loaded itself at the next change of view, and sent the site back to its first page.
- **StudyLM's notifications:** in a frame the browser reports them as blocked, and the hint pointed to the lock icon, which is Study Track's there. It now says to turn them on in StudyLM's own tab (`@ah/platform/web-push`, so the Learning and Gabes apps would say it too).
- Lint and unit tests pass on the 16 projects `nx affected -t lint test` picks for this branch: Study Track, StudyLM, the portfolio, the two edge Workers, and web-push with the Learning and Gabes apps that use it. New: `sites.spec.ts`, `site-view.spec.ts`, and the site session in `library.spec.ts`. Also fixed, an older bug: opening a book again during a break started its timer while the break went on.
- E2e 33 of 33. New: `sites.spec.ts`, with stand-ins that answer for the sites' real addresses: a course timed across the app and logged; a phone, and Explain with what was copied; a site that refuses; no connection; a page whose trackers never load; StudyLM. axe found two controls that showed the time without having it in their name; both are fixed in the markup.
- The first load is 223 kB compressed, against 218 kB on the live site that day. It gained the lists of sites and the small services that choose a view and keep it loaded. The site view, StudyLM's view and Explain load when they are opened.
- Lighthouse, devtools throttling, 3 runs a view, all assertions pass:

  | View      | Perf  | A11y | Best pr. | SEO | LCP       | TBT    | CLS |
  | --------- | ----- | ---- | -------- | --- | --------- | ------ | --- |
  | /today    | 78–79 | 100  | 100      | 100 | 3.9–4.1 s | 0 ms   | 0   |
  | /week     | 79–80 | 100  | 100      | 100 | 3.9–4.0 s | 0 ms   | 0   |
  | /learn    | 76–77 | 100  | 100      | 100 | 4.3–4.4 s | 0–3 ms | 0   |
  | /plan     | 77    | 100  | 100      | 100 | 4.2 s     | 0 ms   | 0   |
  | /progress | 78–79 | 100  | 100      | 100 | 4.0–4.1 s | 0 ms   | 0   |
  | /jobs     | 80–81 | 100  | 100      | 100 | 3.7–3.9 s | 0 ms   | 0   |
  | /roadmap  | 77–78 | 100  | 100      | 100 | 4.2–4.3 s | 0 ms   | 0   |

  The limits are 75 and 4.5 s. The scores are a little under the thirteenth session's because the computer was slower, not because of this branch: Learn, measured in turns with the build from before it, gave 76, 76, 77 and 77 for both. Learn is the view closest to the limits. CI passed for PR #152; it doesn't print its scores.

**Verified on the live site, after the deploy (2026-12-24):**

- **Headers:** of the 20 deployed apps, only Study Track may show other websites, and only StudyLM and the portfolio let it show them. The other 18 refuse to be framed.
- **`pnpm check:study-sites`:** 46 of the 108 links show and 62 refuse, as the lists say. The System Design course is now one of the 46.
- **In a new browser:** Learn React opens at 1280 and 390 px, is timed, and is at the same place after another view. StudyLM opens at New Subject, filled in, and the System Design course at its first lesson. Data saved in the tab of each was there inside Study Track too.
- **In a browser that had the previous version of the three apps stored:** its first page was already the new version, and a made-up tick was still there. Learn React, StudyLM and the System Design course opened inside at the first try, the last two with the data saved before the deploy.
- **StudyLM's AI is off on the live site,** in its own tab too: its deploy has no n8n address (`n8nUrl` is null). An address typed in StudyLM's settings (the n8n button) turns it on, on that device: typed inside Study Track, it was still there after a reload and in StudyLM's own tab. When that address is on the same computer, the browser has to let Study Track, not StudyLM, reach the local network. Checked with a stand-in server, not with n8n.

**Not verified yet, from that session:**

- a real phone, Safari and Firefox;
- signing in to a site inside the app. The view advises a new tab for it;
- StudyLM's own AI from inside Study Track: only with stood-in answers, never with n8n;
- Chrome's split view, which the Study view mentions for the sites that refuse. The menu entry comes from [Chrome's help](https://support.google.com/chrome/answer/16971124), not from a test.

**Verified in the fifteenth session (2026-12-25), following applications up (ADR-0063), on the branch:**

- **Unit tests:** domain 210, feature 140, `platform-sync` 24, `design-system-ui` 196. The tests and lint of the other users of the sync engine pass too (StudyLM, SerraCalc, `sync-edge`: 16 projects in all).
- **Lint, stylelint, `check:zoneless`, `format:check`,** and the production build.
- **End to end, 38 of 38,** under the real CSP. New: a letter, an ad and a CV are still there after a reload and after sending; a silent company, the message, and Today; the list and the page axe-clean with nothing cut off on a phone, a tablet and a laptop; an application, its letter and the CV's name on a second device, without the file.
- **By eye, with made-up applications** in every status but "Offer": 390 px (dark, and the filter in light), 768 px light, 1280 px dark.
- **Two open tabs:** when sync brings in only a letter, the other tab shows it and doesn't save its older copy over it. Found by reading the code, then a test that failed before the fix: a `storage` event comes only for a key whose value changed, so the store listens to `TEXTS_KEY` too.

**Not verified yet, from that session:**

- a real phone: adding a CV from its files, and opening one there;
- the owner's own tracker.

**Lighthouse on that branch:** every view passed but Learn, whose largest paint had a median of 4.96 s against a limit of 4.5 s (4.37, 5.28 and 4.96). Two changes answer it: an application's page loads when it is opened (`dea80cf1`, on the same branch), and the devices panel after the first screen (sixteenth session). The result with both is below.

**Verified in the sixteenth session (2026-12-25), the connector for Claude (ADR-0064), on its branch:**

- **Unit tests:** domain 210, feature 146, `platform-sync` 26, `shared-sync` 10, `shared-sync-server` 32, `sync-edge` 30. The last include the five tools through the official MCP client, over the Worker's routes and real SQL. SerraCalc and StudyLM pass too.
- **End to end, under the real CSP:** 38 of 41 in the one full run. The three new ones failed on two buttons' hidden names; once those were fixed, the three passed with the sync tests. New, on a phone (dark), a tablet and a laptop: connecting from the Jobs link, the key shown once and kept nowhere, axe-clean with nothing cut off, an application written with the key showing in Jobs with its letter, and removing the key.
- **On the real Worker, run locally** (`wrangler dev`, a fresh database with both migrations): a key made in the built app, then used by the official client and by raw requests in the 2025 version of the protocol. Tools answered in 21 to 36 ms. Refused, as they should be: no key, a wrong key, another website's page, the key on the devices' routes, and the key once removed.

**Verified on the live site, after the deploy (2026-12-25),** with a made-up tracker in two new browsers, its cloud copy deleted at the end:

- an application that is ready to send, and its letter, reach a second device;
- a key made there lists it with its next step, adds another with its letter, notes an interview, and keeps a letter that is already saved. Each tool answered in 214 to 338 ms, and both devices showed what it wrote;
- refused: no key, another website's page, the key on the devices' routes, and the key once removed.

**Not verified yet, from that session:**

- Claude itself: adding the connector on claude.ai needs the owner's account. The steps in the panel come from [Claude's documentation](https://claude.com/docs/connectors/custom/remote-mcp), not from a try;
- a real phone.

**Lighthouse with both changes (three runs a view): every view passes.** Learn is still the closest to the limits, so weigh anything new on its first screen.

| View     | Performance | Largest paint, median |
| -------- | ----------- | --------------------- |
| Today    | 76 to 82    | 3.84 s                |
| Week     | 75 to 81    | 3.82 s                |
| Learn    | 74 to 76    | 4.43 s                |
| Plan     | 79 to 80    | 4.06 s                |
| Progress | 77 to 81    | 3.90 s                |
| Jobs     | 78 to 80    | 3.94 s                |
| Roadmap  | 74 to 77    | 4.34 s                |

The limits are a median of 75 and 4.5 s. Accessibility, best practices and SEO are 100 everywhere, with no layout shift and no blocking time.

**Verified in the seventeenth session (2026-12-25), reading the CV and the letter, on its branch:**

- **Unit tests:** feature 148.
- **End to end, under the real CSP:** all 45 pass, five of them about the viewer or changed for it. On a phone, a tablet (dark) and a laptop: every page of a PDF drawn with its text, made larger without the dialog growing, the letter beside it, axe-clean, Escape back to the button. A Word document and a broken PDF each say what to do. The reader's own tests pass with its page styles moved.
- **By eye:** a real two-page CV and letter, on a laptop and at a phone's size.
- **Lighthouse (three runs a view):** every view passes. Largest paint, median: Jobs 3.46 s, Learn 3.93 s, against a limit of 4.5 s. Accessibility 100.

**Not verified yet, from that session:** a real phone, and the live site.

**Verified in the eighteenth session (2027-01-01), changing the plan in the app (ADR-0075):**

- Unit tests:
  - domain, 236 (adds 26, `plan-edit.spec.ts`): moves and turns, 200 moves into the same gap, moves merged from two devices, hours due with the plan's dates and with moved ones, a skill of their own from adding to removing, checks and main materials that follow their skill, gates by hand, the way back, and a tracker saved by the version before (`SAVED_BY_3`, written by that version) that opens whole and stands where that version had it;
  - feature, 155 (adds 7): every form through the real routes, each view drawn with a skill of their own, and an older tab or device dropping the new records and getting them back.
- The real code of the version before, bundled beside this one: a tracker with a record on all 42 skills gives the same hours, gates, schedule and ends in both; that version takes this one's changes without an error or a loss, and its own edits come back.
- Lint, strict stylelint, `check:zoneless`, and the production build (initial 841 kB raw, 213 kB transferred; the two forms load apart, 5 kB).

- In CI: `plan-edit.spec.ts` of the e2e (the forms at 390 px and 1280 px with axe, the keyboard alone, two devices), and Lighthouse.
- On the live site, 500 px wide, with a made-up tracker and no device linked: move, add, bring back, move a gate, a reload, and the way back.

**Verified in the same session, changing the phases in the app (ADR-0076), on its branch:**

- Unit tests:
  - domain, 268 (adds 32, `phase-edit.spec.ts`): phases added first, between and last, renamed, moved, 80 moves into the same gap, removed into either neighbour, down to one, checks written and taken out, dates recalculated with five phases, records arriving in any order, two devices, and a tracker saved by the version before (`SAVED_BY_4`, written by that version) that opens whole and stands where that version had it;
  - feature, 164 (adds 9): the form through the real routes, each view drawn with five phases, and a tab of the version before saving over the new records.
- The real code of the version before, bundled beside this one: 150 random trackers with their changes give the same hours, gates, schedule and ends in both. That version takes this one's phases without an error or a loss, still has dates, and sends back only its own edits.

**Not verified yet:** `phase-edit.spec.ts` of the e2e, which CI runs first, and the form on the live site.

## 3. Code map

| Where                                                               | What                                                                                                                       |
| ------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `libs/products/studytrack/domain/src/lib/plan.data.ts`              | Skills with their track, `PLAN_ORDER`, phases and gates, milestones (append only)                                          |
| `…/domain/src/lib/materials.data.ts`                                | 122 materials, in the order to use them; paid ones hidden unless in use; the chapters                                      |
| `…/domain/src/lib/model.ts`                                         | `trackModel`: fill, pace, gates, end, series; standings                                                                    |
| `…/domain/src/lib/targets.ts`, `replan.ts`                          | `targetsOf`: the dates in force; `replanAt`, `hoursToEndBy`, `outlook` (ADR-0058)                                          |
| `…/domain/src/lib/tracks.ts`, `hours.ts`                            | The plan as this learner has it: `planSkills`, `skillOf`, `phaseOf`, `trackOf`; `weekHours`: a week's hours                |
| `…/domain/src/lib/plan-edit.ts`                                     | Every change to the plan: `withSkill`, `withOwnSkill`, `withGates`, `withBuiltPlan` (ADR-0075)                             |
| `…/domain/src/lib/phases.ts`, `phase-edit.ts`                       | The phases as this learner has them: `phasesOf`, `homeOf`; `withPhase`, `withoutPhase`, `withCheck` (ADR-0076)             |
| `…/feature/src/lib/plan/`, `state/plan-editor.ts`                   | The form that adds, moves and brings back skills (`PlanEditor` opens it from any view), the gate's, and the phase's        |
| `…/domain/src/lib/roadmap.data.ts`, `roadmap.ts`                    | Each skill's guide, "can do" list, links and job title; `skillProof`, `titleLadder`                                        |
| `…/domain/src/lib/jobs.ts`                                          | Applications by week, the odds, and what the numbers say to do next                                                        |
| `…/domain/src/lib/follow-up.ts`                                     | An application's stage, next step, day, history, and the message to start from                                             |
| `apps/sync-edge/src/connector/`                                     | `/mcp`: the tools Claude uses on the applications, over `ConnectorAccess` (ADR-0064)                                       |
| `…/feature/src/lib/sync/`                                           | Your devices: the panel, Connect Claude, their words                                                                       |
| `…/feature/src/lib/jobs/`                                           | An application's page, its texts (saved while typed), its CV (`JobFiles`), the to-dos, the viewer (`JobPapers`, `CvPages`) |
| `…/feature/src/lib/screens/roadmap.*`, `roadmap/`                   | The Roadmap view, its ladder of titles and its weekly loop                                                                 |
| `…/feature/src/lib/ui/`                                             | The pieces screens share: finish line, title line, skill guide and ties, weekly blocks                                     |
| `libs/design-system/ui/src/lib/route-map/`                          | `ah-route-map`: lines, stops and links from data; a list on a phone; its own stories                                       |
| `…/feature/src/lib/shell/recalculate-dialog.ts`                     | The dialog behind "Recalculate my dates"                                                                                   |
| `…/domain/src/lib/state.ts`                                         | `TrackState`, the single-page tracker's shape; `normalizeState`, `parseBackup`                                             |
| `…/domain/src/lib/sync.ts`                                          | `STUDY_SYNC`, `studyParts`, `changedParts`, `applyParts`                                                                   |
| `libs/products/studytrack/feature/src/lib/state/`                   | `StudyLocal` (localStorage, stamps, outbox), `StudyStore`, `StudyActions`, `StudyPrefs`                                    |
| `…/feature/src/lib/shell/`                                          | Header, metro line, tabs, theme menu, toast, `provideStudySync`                                                            |
| `…/feature/src/lib/screens/`                                        | The views; `testing/open-screen.ts` opens one through the real routes in a test                                            |
| `…/domain/src/lib/library.ts`                                       | `youtubeEmbed`, `canAttachPdf`, `STUDYLM_DOMAINS`, `studyLmFocus`, `studyLmLink`                                           |
| `…/feature/src/lib/library/`                                        | `StudyFiles`, pdf.js loader, reader, Watch and Study views, `StudySession`, panel, bar                                     |
| `…/domain/src/lib/sites.ts`                                         | `siteFit`: which sites show inside the app, which refuse; `siteAddress` (ADR-0060)                                         |
| `…/feature/src/lib/library/site-*.ts`, `open-site.ts`               | The site view and its frame; `OpenSite` keeps the site loaded while it is timed                                            |
| `…/feature/src/lib/library/study-lm*.ts`, `open-study-lm.ts`        | StudyLM's view and links; `OpenStudyLm` keeps it loaded, one for each skill                                                |
| `…/feature/src/lib/library/material-views.ts`                       | Which view a material opens in                                                                                             |
| `tools/scripts/check-study-sites.mjs`                               | `pnpm check:study-sites`: asks every site again, and fails when `sites.ts` is behind                                       |
| `…/feature/src/lib/library/pdf-page.ts`, `reader-*.ts`              | The reader's page, thumbnails, marks (IndexedDB), search and read aloud                                                    |
| `…/domain/src/lib/reader.ts`                                        | Highlights, bookmarks, `findPattern`, `marksMarkdown`, page labels                                                         |
| `…/domain/src/lib/review.ts`                                        | Cards, the FSRS-5 schedule, the due queue, stats, revisit cards (ADR-0038)                                                 |
| `…/feature/src/lib/library/focus.ts`, `focus-lock.ts`               | Focus modes, breaks, the chime; the lock guard, the away and lock dialogs                                                  |
| `…/feature/src/lib/library/recall-dialog.ts`                        | The recall step between Log and the log                                                                                    |
| `…/domain/src/lib/tutor.ts`                                         | Explain's prompt, its buttons, and cutting a passage or a section (ADR-0053)                                               |
| `…/feature/src/lib/library/tutor*.ts`                               | Explain: the passage, which AI answers, the panel, the fold in Study and Watch                                             |
| `…/feature/src/lib/screens/review.ts`                               | The Review view                                                                                                            |
| `libs/products/studylm/feature/src/lib/shell/studytrack-handoff.ts` | StudyLM's side: `readHandoff`, `subjectFor`; the shell and the modal use them                                              |
| `…/studylm/feature/src/lib/services/studylm-storage.service.ts`     | StudyLM's database; `savedElsewhere`: what another open copy of it saved                                                   |
| `…/feature/src/lib/styles/study.scss`                               | Shared `st-` classes and the phase colours, loaded by the app                                                              |
| `apps/products/studytrack/web`                                      | The app; `web-e2e` its Playwright suite                                                                                    |

## 4. Hard rules

- The platform's rules apply:
  - tokens-only `.scss` and logical properties (strict stylelint);
  - no `innerHTML`, no `@angular/animations`, zoneless;
  - axe-clean.
- Skills, milestones, gate checks and "can do" items are kept by number: add new ones at the end, never in between, and never give a number a new meaning. Drop one with `retired`, or park the skill. A new gate check names its `skill`, so that it goes where the skill goes. `plan.spec.ts` holds the numbers from before ADR-0059.
- `plan.data.ts` is the plan as built. Which phase a skill is in, and what comes after it, is the learner's: ask `tracks.ts` with the state (ADR-0075). So are the phases: `phasesOf(state)`, never `PHASES`, and a list of gates is read by a phase's `at`, never by its number (ADR-0076). A change to the plan goes through `plan-edit.ts`, `phase-edit.ts` or `withParked`, which keep the hours due in step.
- The repo is public. Nothing about the owner's own progress (hours, pace, applications) goes in code, tests, docs or commits: make test data up.
- Every change goes through `StudyStore.commit`, which saves, queues sync and records the projected end. Never write localStorage from a screen.
- A new kind of data needs a record kind in `STUDY_SYNC`, a case in `applyParts`, and a test.
- PDFs never leave the device: no sync, no upload. The StudyLM link carries the skill's name, its domain and notes written from the plan (milestones, materials, the page you're on), never anything from a PDF.
- A CV's file never leaves the device either: only its name syncs. Letters, answers, ads and notes do sync, as `job-text` records. Never put real ones in tests or docs.
- Claude's key reaches only the kinds in `STUDY_SYNC.connector`, and no tool deletes or empties anything (ADR-0064): an ad can hold instructions meant for the AI that reads it. Widening either is the owner's call. Never log what a tool was given.
- The study session is device state in `localStorage`, like the theme; only its Log goes through `StudyStore.commit`. So are the focus mode and chime (`studytrack:focus`), the away check and the lock.
- Cards hold only the learner's words, never text from a PDF (ADR-0036 and ADR-0038). At most 1,500, since a sync space holds 5,000 records.
- Revisit cards have fixed ids (`rv<n>`, `fp<n>`): two devices make one. Undoing their cause removes them only while unreviewed.
- The Watch view trusts player messages only from `https://www.youtube-nocookie.com` and from its own frame.
- Nothing from a material is put into a page as HTML. YouTube links pass through `youtubeEmbed`, which rebuilds the player address from checked ids. A website passes through `siteAddress` (https only, no name or password). Those are the only reasons `WatchScreen` and `SiteFrame` may call `bypassSecurityTrustResourceUrl`, and nothing else may.
- No route shows an address taken from a link (`?url=…`): anyone could then put their page under this app's bar. A site is shown by its material's id.
- The site view and StudyLM's view live in the shell, not in their routes. A frame that leaves the page, or moves within it, is loaded again: the learner loses their place, and StudyLM's AI what it was writing. So in `OpenStudyLm` each visit keeps its place in the list, and a new one takes the place of the one it closes: `@for` closes a gap by moving elements. A test on identity doesn't see a move; watch `removedNodes`. For the same reason `StudyUpdates` doesn't bring a new version at the next view while one is loaded.
- The app never claims to know where a framed site is: no address, no padlock, no "it refused". It can't tell.

## 5. Commands and gotchas

- **A new story in `@ah/ui` needs two screenshots,** light and dark, or CI's Storybook check fails with "A snapshot doesn't exist". They only count when made in CI's Linux image: `pnpm nx run design-system-e2e:update-baselines` (Docker), or the `*-actual.png` files in the failed run's `storybook-reports`. Look at them before committing.
- The e2e forces reduced motion for axe: a view fading in measures as low contrast.
- In this cloud sandbox, Playwright's Chromium build differed from the installed one, so the runs used a symlinked browser folder (`PLAYWRIGHT_BROWSERS_PATH`). CI installs its own.
- **Port and ADR clash with Gabes Adventure: decided.** The unmerged branch `claude/gabes-adventure-arch-review-3e5668` also used port **4316** (`product-gabes-ops`) and **ADR-0034** (`0034-gabes-adventure.md`). **The owner decided on 2026-12-08 that Study Track keeps both.** Gabes Adventure moves to the next free ones: ADR-0035 and port 4317 (free on every branch on 2026-12-08). That change belongs on the Gabes branch, not here. Both apps on one port also shared `localStorage` locally, which is how the language bug above showed.
- The e2e's `webServer` reuses anything already on :4316. Stop a preview server first, or the tests run against an old build.
- The service worker caches the app in the browser pane: after a rebuild, unregister it (or use a fresh context) before judging a change.
- The plan's own dates are fixed in `dates.ts` (`START`, `TARGET_END`) and `plan.data.ts` (each phase's `gate`), but the learner can move them (ADR-0058). Screens read `model.targets`, never those constants. The tests that depend on dates use explicit days, not the real date.
- Keys 1 to 8 open the views, except on Review, where they grade the card. A site that has the focus gets the keys instead.
- **Framing in tests:** a refused frame fires `load` like any other, and ends on `chrome-error://`; only a browser can tell, from outside. In jsdom, stub the frame's `contentDocument` as `null` before its `load`, or the view takes it for the blank page every frame starts with. When a test answers for a site, match its address from the start (`^https://react.dev/`): StudyLM's address carries the notes, and they name the sites.
- After adding a material, put its site in one of `sites.ts`'s lists (a test insists) and run `pnpm check:study-sites`.
- The tracker carries `ver: 5` (`DATA_VERSION`). A stored tracker without it was last saved by an earlier version: the next start repairs it. Raise that number, and extend `newerParts`, when a later version adds something an earlier one would drop. Leave `plan: 2` (`PLAN_VERSION`) alone unless the plan itself changes: recalculated dates hold only for the plan's number they were made with.
- `nx build product-studytrack` alone empties `dist` and doesn't write `site-config.json` or `_headers`: a server already on :4316 then serves the app without its backends or its CSP, and the e2e fails in odd places (Explain says it isn't available). After a change, stop the server and start `serve-static` again.
- The reader isn't view-encapsulated (`ViewEncapsulation.None`, styles scoped under `st-read`): pdf.js builds the text layer's spans itself, so they carry no component attribute.
- pdf.js is loaded from `pdfjs/pdf.min.mjs` by URL, not bundled; only its types are imported. After upgrading `pdfjs-dist`, check `getDocument`'s options; v6 dropped `isEvalSupported`, for one.
- In unit tests, jsdom's `Blob` has no `arrayBuffer()`; `library.spec.ts` adds one for the test only.

## 6. Next step

0. **Changing the phases in the app (ADR-0076)** is on its branch, and merges when its checks pass. Next: look at the form on the live site, on a phone and a laptop, with a made-up tracker. Then update every device (open the app, press Reload) before changing the plan on any: one on the version before doesn't show the changes until it updates.

   **Reading the CV and the letter in the app** is in [PR #158](https://github.com/AHrichi/hrichi-platform/pull/158) (§0). Next: merge it when CI passes, if the owner says so; then check it on the live site with a made-up tracker.

   **Following applications up (ADR-0063) and the connector for Claude (ADR-0064)** are live and checked (§2). Left:
   - the owner turns device sync on, chooses Connect Claude and pastes the key into Claude themselves. Then: add an application from a chat, and see it in Jobs.
   - If Claude's screens differ from the steps in the panel, correct `claude-copy.ts`.
   - Ask the owner to update every device: one on an earlier version shows "Ready to send" and "Got a reply" as sent.
   - Later, if the owner wants it: the CV's file on every device (it needs storage beside the sync database, like the PDFs in 11).

1. **Websites inside the app (ADR-0060)** are live and checked (§2). Left:
   - try a site and its Explain on a real phone;
   - StudyLM's AI on the live site, if the owner wants it: give its deploy an n8n address, or type one in StudyLM's settings, then ask for a roadmap from inside Study Track;
   - run `pnpm check:study-sites` now and then: sites change their minds.

   Next, if the owner wants it: a small timer window that stays on top, for the 63 materials whose sites need their own tab.

2. **The job-first plan on the owner's devices.** It is live and checked with made-up trackers (§2). Left:
   - on each device, open the app and press Reload if it says a new version is ready;
   - tick one "can do" item on one device and find it on the other;
   - open the Roadmap on a real phone.

   **Then stop two open tabs from setting off each other's sync** (§2, "Found there, not fixed"), if the owner wants it: `reload` should start a sync only when the link itself is new, not when only its cursor, token or time changed. Test it first in `sync-engine.spec.ts`, with two tabs on one `stateKey` and a count of the syncs.

3. **Explain with the owner's Ollama** answers on the live site and in the owner's own Chrome (checked 2026-12-23). Still to do: update every device before writing review cards, if that wasn't done after PR #103.
4. **On a real phone:** a Pomodoro block with the screen off, the chime, the away dialog after switching apps, the lock in full screen next to Android's screen pinning.
5. **Next study-method ideas (ADR-0038's list), if the owner wants them:**
   - reminders when reviews are due (Web Push through the Worker, free);
   - cards from highlights: they quote the book, so ADR-0036 needs the owner's call first;
   - practice sessions (Parsons problems, worked examples, write it from a blank file) and a "built vs read" share on Progress;
   - Review's list of all cards filtered by skill, once there are many.
6. **Try the immersive reader (PR #65, deployed)** on a phone next to ReadEra.
7. **Try the reader with a real book**, on the laptop and the phone:
   - highlight in each colour, write a note, export it;
   - read aloud for a page or two;
   - pinch to zoom on the phone;
   - search a long book, and time it.
8. **Still open from library 2,** on the deployed app:
   - a YouTube video picks up where you stopped (look at `WatchScreen.listen` if not);
   - the detailed notes give a better StudyLM roadmap.
9. **Next ideas for the reader, if the owner wants them:**
   - ink (drawing) on a page;
   - a reading-time estimate per chapter;
   - syncing highlights and notes. They quote the book, so today they stay on the device (ADR-0036); syncing them would need the owner's decision.
10. **Read the market again** around March 2027, before Gate 1: [the review](market-review.md) says how. Change the plan only if the order of the first three phases would change.
11. **The owner's calls** (unchanged):

- PDFs across devices: a private R2 bucket per sync space (ADR-0036 kept them per device, at $0);
- another version of the sync server as an exercise, speaking the ADR-0032 protocol (FastAPI is parked now; Spring Boot would fit #14);
- whether the header's numbers (today, this week, % done), hidden under 520 px, should show on phones.
