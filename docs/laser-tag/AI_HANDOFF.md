# AI handoff: BARQ, laser tag (hrichi-platform)

For whichever AI agent picks up BARQ next, with no memory of earlier sessions. It says where things stand **today**. How each part was built and checked is in [history.md](history.md); the decisions are in the ADRs of section 4; the protocol for switching agents is in [AGENTS.md](../../AGENTS.md).

Last updated 2026-12-29.

## 0. Resume in five minutes

|                  |                                                                                                                        |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------- |
| **Branch**       | `claude/lasertag-blender-prototypes`, pushed, **no pull request yet**                                                  |
| **Folder**       | the worktree `.claude/worktrees/lasertag-p1`. The main checkout holds someone else's uncommitted work: leave it alone  |
| **Live**         | everything up to [#177](https://github.com/AHrichi/hrichi-platform/pull/177) (`f8cd6de4`). A merge to `main` goes live |
| **Players**      | https://product-lasertag.ahmed-hrichi.workers.dev                                                                      |
| **Team**         | https://product-lasertag-team.ahmed-hrichi.workers.dev                                                                 |
| **Service**      | https://lasertag-edge.ahmed-hrichi.workers.dev/health                                                                  |
| **Look at once** | `/demo?as=player` in the players' app, `/demo?as=manager` in the team's: no account and no service needed              |

1. `git fetch origin`, `git worktree list`, `git status`. One agent per checkout.
2. `pnpm install --frozen-lockfile`
3. Check it's green:

   ```bash
   pnpm nx run-many -t lint test build -p "product-lasertag*" lasertag-edge shared-site-config shared-push-sender learning-edge design-system-tokens --output-style=static
   pnpm exec stylelint "libs/products/lasertag/**/*.scss" "apps/products/lasertag/**/*.scss"
   CI=1 pnpm exec playwright test -c apps/products/lasertag/web-e2e/playwright.config.mts --reporter=line --trace off
   ```

   The e2e starts its own Worker on :8790 and both apps on :4315 and :4322, with a fresh database. The three ports must be free. On Windows, a stopped `wrangler dev` can leave `workerd.exe` on :8790: stop it by its process id.

4. Run it by hand: copy `apps/lasertag-edge/.dev.vars.example` to `.dev.vars`, then `pnpm nx serve lasertag-edge`, then `pnpm nx run product-lasertag:serve-static` or `product-lasertag-team:serve-static`. Passkeys need Chrome or a phone; the desktop app's browser pane has none.

## 1. What it is

A laser tag business in Tunisia, brand **BARQ** (برق), code name `lasertag`: an app for players, an app for the team, a small service, and the gear (a vest, a hand piece, a receiver on the counter's computer).

**The order the owner chose:** one set on a table, two sets, free evenings with friends at a partner's place, paid evenings, a weekly evening, then a movable arena, then a company. No arena at first. The app has these seven stages in **Today → From start to finish**.

**The owner** isn't a programmer: plain words, short steps, and show things rather than describe them. They often follow from a phone.

## 2. Status

| Part                                                                   | State                                                                           |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Players' app, in Arabic, French, English, Italian, German              | **Live.** Open to players: games and their numbers. The rest opens step by step |
| Team's app: counter, evenings, arena tools, workshop, guides, venue    | **Live**, in English                                                            |
| Service: accounts by passkey, database, notifications                  | **Live**                                                                        |
| Team's app ready for other languages                                   | **On the branch.** Waits for a translator: section 3                            |
| Arena's shopping list with the right number of posts                   | **On the branch**                                                               |
| Vest: sewing pattern, 3D model, circuit board rev A                    | **On the branch.** Drawn and checked by computer. Never sewn, made or measured  |
| Vest's program: at most three flashes a second                         | **On the branch**, compiled only                                                |
| Programs of the hand piece, the vest and the receiver                  | Written, compile in CI. **Never run on a board**                                |
| Blender pictures of the first set, the stand, the arena                | **On the branch.** Nothing printed                                              |
| Reports and guides for the owner and their partner (private, not here) | Written. Ask the owner for the links                                            |

**Never tried by anyone:** real gear of any kind; the apps with a crowd or for a whole evening on an iPhone; a notification on a real phone; the languages on a real phone; signing in to the team's app with a real passkey since the apps were split.

**Checked for the languages of the team's app (2026-12-29):** lint, unit tests and builds of the nine laser tag projects, and all 22 end-to-end tests. A rehearsal with stand-in words, removed afterwards: 23 pages in French on a desktop and in Arabic on a phone, no error, nothing wider than the screen; wrong lines refused; changed English takes its part back to English. Not run on this branch: Lighthouse.

Two end-to-end tests failed at first and were wrong themselves, both fixed: one expected a recap line that a random match doesn't always give, the other could press a link of the page before. The test "staff check a player…" can't be repeated on one database: it claims the venue, once.

## 3. The team's app in other languages

The app is ready; the words are not there. A reader of French, Arabic, Italian or German gets the English pages, with one line at the top saying so in their language.

**To add a language:**

1. `node tools/scripts/lasertag-words.mjs` writes `dist/lasertag-words.csv`: 1,908 lines, about 14,200 words, one column per language, with what is already translated.
2. A person who knows both languages fills in a column, in Excel or Google Sheets.
3. `node tools/scripts/lasertag-words.mjs <their file>` checks it, says which lines it refused and why, and writes `team/i18n/filled/`. Commit that folder. **Never edit it by hand.**

**What shows when:** the table has nine parts, one per file.

| Parts                                        | In the app                                                                  |
| -------------------------------------------- | --------------------------------------------------------------------------- |
| `team`, `guide-names`, `arena-tools`, `find` | The language appears once these four are whole (`FIRST_PIECES`)             |
| `guides`, `app`, `project`, `tour`, `words`  | Each joins when it is whole. Until then it is in English, marked as English |

- **An agent must not write these translations.** An assistant's French for the team's pages was stopped by a safety filter on 2026-12-27, with the instruction not to produce it again, even reworded. The guides also hold battery and wiring steps, where a wrong word can hurt someone. Everything around the words is fine to work on.
- **When English changes**, that line's translation no longer counts. `filled.spec.ts` fails and names the command: run the script with no file, and the part goes back to English until the line is translated.
- **A new file of words** needs an `id` (`Piece` in `filled.ts`), a line in `PIECES` of the script and one in `filled.spec.ts`. A page with its own words sets `lang` and `dir` with `team.voice(…)`.
- **To try it without a translator:** put « and » around the English in a column, run step 3, look, then delete `table.json` and the language files and run the script again. Never commit such words.

## 4. Where things are

| Look for                                       | In                                                                                      |
| ---------------------------------------------- | --------------------------------------------------------------------------------------- |
| Rules of the game, bookings, arena, gear       | `libs/products/lasertag/domain`                                                         |
| The service as plain functions                 | `libs/products/lasertag/server`; the Worker and its 11 migrations: `apps/lasertag-edge` |
| Both apps' pages                               | `libs/products/lasertag/feature`: `screens/` for players, `team/` for the team          |
| Which page is where in the team's app          | `team/team-map.ts`; the finder's words in `team/i18n/find.en.ts`                        |
| Words                                          | players: `i18n/copy.*.ts` and `evening.*.ts`; team: `team/i18n/`                        |
| The two apps themselves, and the e2e           | `apps/products/lasertag/{web,team,web-e2e}`                                             |
| Programs, Blender, vest pattern, circuit board | `apps/lasertag-gear`, with a README in `vest/`, `board/` and `blender/prototypes/`      |

| Decision                                                         | ADR                                                 |
| ---------------------------------------------------------------- | --------------------------------------------------- |
| The player app, accounts, ages                                   | [0033](../adr/0033-barq-laser-tag.md)               |
| Gear, team areas, demo, 3D studio                                | [0069](../adr/0069-lasertag-gear-and-team-areas.md) |
| Movable arena, evenings, opening features one at a time          | [0070](../adr/0070-lasertag-movable-arena.md)       |
| Two apps                                                         | [0072](../adr/0072-lasertag-two-apps.md)            |
| Start small, no arena at first                                   | [0073](../adr/0073-lasertag-start-small.md)         |
| Languages, clearer apps, the pages about the app and the project | [0074](../adr/0074-lasertag-clear-apps.md)          |

## 5. Rules that are easy to break

**Private, and this repository is public:**

- No price, amount, agreement, partner's name or link to a private document, in code, docs or commits. They go in **Venue → Our project**, or in `docs/laser-tag/private/` (git-ignored) and the local-only branch `plan/laser-tag-poc`: never push either. For the first place, say "a partner's place".
- Never print or commit `.dev.vars`, the set-up code or the notification keys.

**On the live site:**

- **Never change `RP_ID`** (`product-lasertag.ahmed-hrichi.workers.dev`): it would lock every account out.
- Don't announce an evening for the owner: it reaches people. Don't touch their event "Test ahmed".
- Never run `barq.spec.ts` against it. In its database, read counts only.
- Ask before opening a pull request and before merging.

**The gear:**

- **No gun shapes.** Don't draw, refine or export a gun-shaped hand piece, its grip or its trigger. Suggested instead, not answered yet: a round hand lamp with a ring handle and a thumb button.
- **At most three flashes a second** in any light effect: more can start a seizure (`HIT_LIGHT_MS` in `firmware/src/vest.cpp`).
- Never join the vest's ESP32 board to a computer while its power bank is plugged in.
- Say "is meant to", not "is safe": nothing has been built.

**The code:**

- `WAY_CHECKS` and the steps of `way.ts` are saved by name: never reuse a name for something else.
- Don't import `guides.en`, `arena-tools.en` or `words.en` from Today, the frame or the Arena's first page: they would join the first download. The limits are close: Lighthouse asks 0.75, and the team's `/arena` had 0.78.
- Dates, numbers and money go through `BarqI18n`; a page of the other app through `inject(ADDRESS_IN)`, never a `routerLink`.
- Real gear knows no positions, so the heat map only works with the simulator.
- A new phrase for players is written in all five languages: the build fails without it.

## 6. Next step

**Waiting for the owner's answer.** Don't do these before a yes:

1. A pull request for this branch. Before it: the commands of section 0, `node tools/scripts/export-graph.mjs`, `pnpm check:zoneless`, `pnpm nx format:check --base=origin/main`, Lighthouse of both apps, and a search for private details.
2. In the players' Arabic, the hand piece is called "pistol" (`copy.ar.ts`, four places), a risky word beside the rule on toy weapons. Suggested: «جهاز اليد».
3. A separate safety review of the vest's 3D model.
4. The hand lamp shape.
5. Making this repository private. It would end free unlimited checks and branch protection, and close the field app's download link.

**Only people can do these:**

- Find who translates the team's app (section 3).
- A lawyer's written answers **before the first public evening and before gear is bought or built in number**: under-18s (law 2004-63, article 28: the guardian's consent and a family judge's authorisation; the app's own limit is under 13), and the ban on toys that look like weapons.
- The partner reviews the circuit board before anyone orders it.
- Try both apps on a real phone: install, sign in, turn news on, change the language.

**Worth doing next, once the owner agrees:**

1. **Bring the team's app in line with the new vest.** Its parts, wiring and guide `build-vest` still describe the older one (seven sensors on a sports bib, an 18650 cell); the new one has four light pods, our circuit board and a USB power bank, and can't measure its battery. Files: `domain/src/lib/gear/parts.ts`, `team/i18n/team.en.ts`, `guides.en.ts`, `guide-names.en.ts`, `team/pages/shell-page.ts`. Do it **before** the translation, or those lines are translated twice.
2. **Tell players that the vests flash**, on their app, before the first evening.
3. The pod's clear dome may crack in a slanting fall (0.71 by calculation, where 2 is wanted). Next idea: a softer dome in clear TPU.
