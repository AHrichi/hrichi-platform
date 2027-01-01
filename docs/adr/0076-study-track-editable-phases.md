# ADR-0076: Study Track: the phases can be changed in the app

- **Status:** Accepted
- **Date:** 2027-01-01
- **Milestone:** M2

## Context

ADR-0075 made the skills of the plan the learner's to change, and left the phases as built: "four gates are in the saved dates and in every check's id, and no one has needed it". The owner asked for it the same day: a plan that changes needs a phase of its own for new work, other names, and other checks.

Two things are in the way. Ticks are kept by `phase-index`, and a skill's place by its phase's number. And the saved dates (`Replan`) are two lists of four, which every version already out refuses in any other length.

## Decision

- **A phase is kept by a number that never changes, and shown by its position.** The plan's are 1 to 4. One the learner adds is numbered at random from 10,000 to 99,999, like their skills. "Phase 3" and "Gate 3" are what stands third. `phases.ts` is the one place that says which phases there are: `phasesOf` gives them in order, each with its `at`. Nothing else reads `PHASES` for what the learner sees, and no list is read at `phase - 1`.
- **Only what differs is kept** (`ph`): a name, a rank like a skill's (ADR-0075), or, for one of the plan's that was removed, the phase it went into. A record for each phase, so changes made on two devices both hold.
- **Removing a phase moves what it holds** to the one before or after it: its skills in their order, with everything kept on them, and its checks. Merged into the one before, that one ends when the removed one would have, so the plan's end stays. Anything still kept by a phase that is gone (a skill moved there on another device) goes where it went, or else to the last one, where it delays no gate. A plan keeps one phase at least, and has ten at most.
- **Every phase's date is in `Replan.x`, in order, and only when the phases aren't the plan's four.** `g` and `p` go on holding four dates: the nearest to them, always in order, the last being the plan's end. So a version that knows four phases takes the dates and stands on a plan that holds. When it writes them back without `x`, a phase with no date shares the next one's, until the learner says otherwise.
- **The hours due follow**, through the same `withDates`: each gate asks for the skills of its phase and of those before it. A phase added with no skill asks for nothing more.
- **Checks of their own** (`ck`): a text, the phase it is for, and its tick, in one record. One of the plan's can be taken out of its gate (`off`), and put back; its tick keeps its id, and a ticked one stays in sight, out of the count.
- **One form** (`st-phase-dialog`): name, turn, gate date and checks. It suggests a day that fits the turn, refuses one out of order, and can take the later gates along. A new phase can take skills with it. Removing asks first where the skills go. All of it is one undoable step.
- **A phase they add wears one of the four colours**, one neither neighbour has. Colour was never the only sign: every line has its number or its name.
- **"Back to the built-in plan"** brings the four phases back. The learner's own unticked checks go; a ticked one stays in sight, as with the plan's.

Not chosen:

- lists of any length in `g` and `p`: every version out would refuse them, and fall back on the plan's own dates;
- raising `PLAN_VERSION`: it says which plan the dates were counted for, and the plan as built is the same;
- merging into any phase: with one that isn't beside it, the skills would be studied in another order than the learner chose;
- more colours: the four were picked to be told apart in every kind of colour vision, and a fifth beside the weekly violet is not.

## Consequences

- `TrackState` has `ph`, `ck` and `off`, empty until used, and `Replan` may have `x`. `DATA_VERSION` is 5.
- Three kinds of record are new: `phase`, `own-check` and `check-off`; `replan` may be longer. `sync-edge` has to know them first; it deploys before the app.
- **A device on an earlier version shows the plan's own phases.** A skill in a phase it doesn't know is where the plan has it. It loses nothing for the others, and asks for everything again after it updates. Recalculating the dates on it drops the dates of the phases it doesn't know: update every device first.
- What an earlier version drops on the same device is kept in a place named after the version (`studytrack.keep.5`). Until now all versions shared one, and the one before this, left open in a tab, would have written over it.
- Some of the plan's texts name a phase by number ("Your phase 1 API"). They mean the plan as built, and don't follow.
