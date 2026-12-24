# ADR-0059: Study Track: a job-first plan, finish lines, job titles and a Roadmap

- **Status:** Accepted
- **Date:** 2026-12-24
- **Milestone:** M2

## Context

The plan of ADR-0034 went from Python and LLM apps to agents, then SAP. The plan now has to put a full-stack job first, then growing in it. The app worked against that:

- Java (#14) came after about 370 hours of Python and LLM work, and SAP took 300 of the 900 hours;
- no skill covered Angular from a blank file, interviews or languages;
- the applications it expected began at 1.5 a week, with 40 due by mid-May.

The [market review](../studytrack/market-review.md) read 85 ads and the surveys behind those choices. The owner also asked the app to show what to learn and from what, what they should be able to do once a skill is finished, the job title each one leads to, and one page that connects it all.

Every record a learner has is kept by a number: the skill's, the milestone's position, the gate check's position. So a new plan can't renumber anything.

## Decision

### The plan

- **Four phases, 15 skills, 410 hours:**

  | Phase                 | Skills, in order                                                        | Hours | Gate          |
  | --------------------- | ----------------------------------------------------------------------- | ----- | ------------- |
  | 1 Hireable core       | #36 Angular by hand, #14 Java and Spring Boot, #3 SQL                   | 120   | 14 March 2027 |
  | 2 Proof               | #4 Docker, #37 Tests and CI/CD, #38 Shop app                            | 75    | 11 April      |
  | 3 AI edge             | #1 Python, #16 AI agents, #21 Azure, #35 System design                  | 95    | 16 May        |
  | 4 Stronger in the job | #39 React, #7 Security, #19 Queues, #20 System design in depth, #17 MCP | 120   | 22 August     |

- **Every skill is on one of three tracks** (`trackOf`):
  - **plan:** studied one after another, in the totals and the end date;
  - **weekly:** #40 French and English, #41 interview practice, #42 applications and contacts. They have hours each week and no end;
  - **parked:** 24 skills, SAP among them. A parked skill is outside the totals, the schedule and the end date. Its hours, ticks and cards stay, and it can come back at any time.

  Zero hours was not enough: the model counts five more hours for any open skill over its estimate, so a skill at zero still moved the end.

- **The order is a list of its own** (`PLAN_ORDER`, `STUDY_ORDER`), not the skills' numbers, and a skill's phase is a field.
- **Hours by week** (`planWeek`): from 12 to 30 while looking for a job, 15 in Ramadan, 10 beside a job from week 24. Someone still looking by then keeps the full weeks. A learner can choose the same hours every week instead. The hours saved by an earlier version were for the earlier plan, so they wait until that choice is made.
- **The schedule still fills one skill at a time,** with the week's hours less the weekly skills' share, which is never more than half. The weekly skills stand beside it with their own hours and a button to log half an hour. A timetable of blocks would promise an order in the day that nothing measures.

### What each skill shows

- **A guide** (`roadmap.data.ts`): why it is there, what to learn in order, its materials, where to practise in this repository, what it builds on and what it opens, each link with a reason.
- **A finish line:** what you should be able to do, plus the milestones. When all of it is ticked, "Mark it finished"; before that, "Finish it anyway", with what is left. The app suggests and the learner decides, because it can't test anyone.
- **A job title** after each skill of the plan, in the words job ads use. The title is the one of the last skill finished with all before it finished too, so finishing a late skill first doesn't skip a step. The ladder says that ads for the later titles also ask for years.

### The Roadmap

- A new view, `/roadmap`: the four phases as metro lines, the skills as stops, the gates as interchanges, and the links of the chosen stop drawn between them. Its details open beside the map, or under the stop on a phone.
- The map is a component of the design system, `ah-route-map`. It knows nothing of the plan. It is a list of buttons first, so it reads in order with a keyboard and a screen reader; the lines are drawn behind it from where the stops are.
- Below it: the ladder of titles, the weekly loop of the job search, and what is parked.

### Jobs

- The view says what the numbers suggest: keep going, look at the CV after 15 applications without an interview, change how companies are reached after 40, practise interviews after five without an offer. It never reads a low count as proof (0.97⁴⁰ is 30%).
- The odds start from 3% an application and move to the learner's own rate over the first 20.
- **"I got the job"** parks the weekly skills, sets 10 hours a week and counts the gates again from that day. It can be undone.

### Keeping what is saved

- **Numbers are append-only.** New skills are #36 to #42, new milestones 47 to 61, new gate checks at the end of their phase. A milestone or check the plan no longer wants is `retired`: it stays in the data and shows only where it was ticked. A new meaning is a new item. A test holds the earlier plan's numbers and fails if one changes hands.
- **A backup from before restores whole.** `earlier-backup.spec.ts` checks one with every kind of record, and one with a record on every number.
- **Dates recalculated on the earlier plan are kept but not used:** they answer for other hours. The learner can recalculate again.
- **Two versions can meet.** An earlier version drops what it doesn't know when it saves: new skills, "can do" ticks, parked skills. That happens when an old tab is still open. So:
  - the tracker carries `plan: 2`; when that is missing, an earlier version saved last;
  - each save also keeps aside the records that version can't hold (`newerParts`), and the next start puts back those not changed since;
  - that start also asks the sync server for everything again, because the earlier version pulled records and dropped them;
  - pulled again, an old record never replaces a newer edit.
- **`sync-edge` deploys before the app.** The server refuses a kind of record it doesn't know, so the app must not send `can-do` or `parked` first.

Not chosen:

- deleting SAP and the other parked skills: their hours and ticks would be lost;
- a new tracker beside the old one: two histories, and none complete;
- a graph library for the map: it has 19 stops on a fixed plan, and must work as a list anyway;
- proof by quiz: a quiz the learner writes for themself proves less than doing the task.

## Consequences

- `TrackState` has `can`, `park` and `plan`, and `Settings` has `same`. Two record kinds are new: `can-do` (key `skill-index`) and `parked` (key: the skill).
- What a skill's "can do" list says is append-only too, for the same reason.
- **Update every device before logging on a new skill.** Records are repaired when an earlier version met them, but the device has to start the new version once to do it: close every tab and open the app again.
- The first load is 272 kB compressed, 39 more than before: the plan's own texts, the map and the Roadmap view. The view loads with the others, because on its own it cost a second trip to the server (0.6 s on a slow phone) for a few kilobytes.
- On Learn, a long folded card is built the first time it opens (`@defer`). Every material and chapter was drawn on each visit, out of sight.
- The dates, the weekly hours and the applications expected are the plan's, from the review of December 2026. They can go out of date: the review says how to do it again.
- Free materials only. A paid one from before stays in the data, and shows when it was already in use.
