# ADR-0058: Study Track: recalculate the plan's dates from today

- **Status:** Accepted
- **Date:** 2026-12-23
- **Milestone:** M2

## Context

The plan's dates were written once: week 1 on 7 December 2026, gates on 31 January, 11 April, 16 May and 22 August 2027. The schedule already lays the remaining hours from today, but it is judged against those fixed dates. Two weeks in, with about 7 of 60 hours done, everything read "Behind", every gate was missed in advance, and there was no way to start again. The owner asked for "a reset button or a recalculate button to get my dates in line and see where I am heading".

The header also said "No end date yet: no hours logged in the last two weeks" when hours had been logged. The schedule looked 1,500 days ahead, and at 2 or 3 hours a week the end is further away than that.

## Decision

- **One button in the header, "Recalculate my dates",** on every view. It opens a dialog and saves nothing by itself.
- **The dialog first says where the learner is heading:** the end at the real pace of the last 14 days, and at the planned hours, each against the target. The pace shown there always counts all 14 days.
- **Then it asks how many hours a week they can really study,** on the design system's ruler, with quick choices: the planned hours, the real ones, and the fewest whole hours that keep the current end (and the plan's own end, once the dates were moved). Every gate shows its old and its new date as the ruler moves.
- **"Use these dates" moves the targets, not the work.** Sessions, finished skills, estimates, cards, ticks and pages stay. It saves two things: the hours a week, and a `Replan`:

  | Field | Holds                                                                          |
  | ----- | ------------------------------------------------------------------------------ |
  | `d`   | the day the dates were moved                                                   |
  | `h`   | plan hours done before that day                                                |
  | `g`   | the four gates' new targets, each the Sunday of the week its phase should end  |
  | `p`   | plan hours due by each gate; a phase already finished asks for nothing, so `h` |

  The dates are stored, not worked out again, because a target that follows the learner around isn't a target: slipping from the new plan reads "Behind" again.

- **`targetsOf` in `targets.ts` is the one place that answers "what are the dates?"** `TrackModel.targets` carries it to the header, the metro line, Today, Week, Learn, Plan, Progress, Jobs, the chart and the notes for StudyLM. No screen reads `TARGET_END` or a phase's `gate` any more.
- **The hours due between two gates fall on the days with capacity,** so rest days and lighter weeks don't put the learner behind.
- **The 14-day pace starts again on that day.** For the first week the end date follows the planned hours, as in the plan's first week; then the real pace decides again.
- **It can be undone twice:** "Undo" on the toast, and "Back to the plan's own dates" in the dialog at any time.
- **The schedule looks ten years ahead,** and says "over ten years away" past that. "No hours logged" is only said when it's true. Ends more than 60 days off are given in months or years.

Not chosen: erasing the tracker (it exists in Settings, and loses the work done); moving the plan's start day (the week numbers key the habits and the weekly hours already saved); moving the targets automatically (nothing would ever read "Behind").

## Consequences

- `TrackState` has `re`, null until used. Older backups restore with none.
- It syncs as one new record, kind `replan`, key `me`. CI deploys `sync-edge` with it, since that depends on the domain. **A device on an older version ignores the record, and may not fetch it again after it updates** (as with cards, ADR-0038): open the app on every device and let it update first, or recalculate again afterwards.
- Week numbers still count from 7 December 2026; only "of 37" changes.
- The applications the plan expects still follow the calendar from 7 December; the odds now run to the moved end.
- The chart shows at most 180 days past the target, so a far end no longer flattens it. The end itself is in the text above.
