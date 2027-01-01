# ADR-0075: Study Track: the plan can be changed in the app

- **Status:** Accepted
- **Date:** 2027-01-01
- **Milestone:** M2

## Context

The plan was fixed in `plan.data.ts`: each skill's phase, the order, the gates and what they check. In the app a learner could park a skill, bring one back (always at the end of phase 4), change an estimate and recalculate the dates. Anything else took a change to the code: a skill in another phase, another order, a skill the plan doesn't have, a gate on another day. And the plan didn't follow what could be changed: with a skill parked, its gate still asked for its check.

Every record is kept by a number (ADR-0059), and devices on two versions can meet, so neither numbers nor old records may change.

## Decision

- **The plan as built stays in `plan.data.ts`; what the learner made of it is in the tracker.** `tracks.ts` is the one place that puts the two together: `planSkills`, `skillOf`, `phaseOf`, `trackOf` and `studyOrder` take the state. Nothing else reads a skill's phase or the order from the data.
- **A skill's place is a phase and a rank** (`pos`, `{ f, o }`). The rank isn't a position: a skill put between two others takes a number between theirs, so one move changes one record, and moves made on two devices both hold. A skill back at the plan's own turn keeps no record. When two ranks come too close, that phase is ranked again.
- **A skill of their own** (`own`) has a name and hours. It is numbered at random from 100,000 to 999,999: far from the plan's numbers, which grow by one, and with no list to agree on between devices offline. It is scheduled, logged, reviewed and finished like the others, and shown by its name, without the number.
- **An hour studied is never lost to a change of plan.** A skill of their own can be removed while nothing is kept on it; after that it can only be parked. If another device logged on it meanwhile, the hours stay, under "A skill you removed".
- **A gate moves by hand** into the same `Replan` that recalculating writes (ADR-0058), so every version understands it. Dates recalculated before stay so, with the one gate moved. The plan's own dates become the learner's, marked `hand`, with the same hours due by each gate. Gates stay in order and after today; the later ones can move along by as many days.
- **The hours due follow the change** (`withDates`). Moved dates stay on their days, and what is due by each changes with the skills that came, went or changed phase. Parking already did this; now every change goes through it. A skill the plan never counted (their own, or one brought back) is due for its estimate, not for the hours the plan would have given it.
- **Checks and main materials go with their skill.** A gate check names the skill it shows: it is asked at the gate of the phase the skill is in, and not at all while the skill is parked. Its tick keeps its id. Ticked, it stays in sight and out of the count.
- **One form** (`st-skill-dialog`) adds, moves and brings back, from any view. It asks only for what the case needs, and says what the change does to the phase's gate and to the end before it is saved. The turn is a list, "After …", not a drag: it works alike by touch, keyboard and screen reader.
- **"Back to the built-in plan"** restores the skills, order, estimates and dates in one undoable step. Everything studied stays. Their own skills are parked with it.

Not chosen:

- drag and drop: it needs a second way for the keyboard anyway, and the list is that way;
- a whole plan as one record: two devices changing two skills would lose one of the changes;
- new phases, or their names: four gates are in the saved dates and in every check's id, and no one has needed it (needed the same day: [ADR-0076](0076-study-track-editable-phases.md));
- milestones and checks of their own: a skill they add is finished when they say so (ADR-0076 brings gate checks of their own).

## Consequences

- `TrackState` has `pos` and `own`, empty until used, and `Replan` may have `hand`. Older backups restore with none. `DATA_VERSION` is 4.
- Two kinds of record are new: `skill-place` and `own-skill` (key: the skill). `sync-edge` has to know them first; it deploys before the app.
- **A device on an earlier version ignores both,** and hours logged on a skill of their own, so it shows the plan without them. It loses nothing for the others: it sends only what is changed on it. After it updates, it asks for everything again (ADR-0059). Recalculating the dates on it counts the plan it knows, so update every device first.
- An older tab still open on the same device drops what it doesn't know when it saves; those records are kept aside and put back, as before.
- A new check in `plan.data.ts` should name its skill, when it has one.
