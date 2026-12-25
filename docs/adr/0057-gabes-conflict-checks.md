# ADR-0057: Gabès Adventure: conflicts in the plan, said before anyone is on site

- **Status:** Accepted
- **Date:** 2026-12-23
- **Milestone:** M2
- **Builds on:** [ADR-0037](0037-acrobranche-build-app.md) (the build log), [ADR-0039](0039-gabes-app-areas.md) (the phases), [ADR-0054](0054-gabes-tasks.md) (tasks)

## Context

The owner's vision for the team app: "help them organize their work and avoid conflicts". Phase 3 put the work in one place: who, when, where, with which guide. Phase 4 reads it back and says what would go wrong: the same person, place, tool or material twice; the wrong order; weather; a missing permit.

## Decision

### Worked out, never recorded

A conflict is not a record. `taskChecks` (`domain/build/task-checks.ts`) works them out from the tasks and what the app already knows: elements, palms, permits, stock and the forecast. So a conflict goes away by itself once its cause does, it works with no signal, and there is no new kind of event and no migration.

A task gains three **optional** fields, which older phones ignore:

- `work`: the kinds of work in it (welding, height, lifting, pouring, painting), for the weather limits and the permits;
- `needs`: tools and materials from the library, with how many;
- `agreed`: the conflicts the owner looked at and is fine with.

### Two levels

| Level                             | What                                                                                                                                                                                                                |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Clash**: change the plan        | one person on two tasks at once; two tasks at one element or palm at once; more of a tool than there is; a task that starts before the one it comes after ends; the forecast past a limit while it is done          |
| **First**: sort it out beforehand | not enough of a material once earlier tasks have taken theirs; no open permit that covers the hours and the place; a palm not signed off under a task that loads it; an element closed by a fault or overdue upkeep |

### It says, it never stops

Nothing blocks saving or starting a task. The people on site may know something the app doesn't, and a tool that refuses gets worked around. The owner can mark a shared person, place or tool as fine (two people working side by side). That is kept with the day in its key, so it lapses when the task moves. The weather, a permit, a palm and the order can't be marked as fine: only fixing them removes them.

### Silent rather than wrong

- A task with no start time never clashes on time; one with no length holds only its start.
- An item whose stock was never counted says nothing.
- A day in the past is not a clash.
- With no forecast for the day, or no limits set for that work, the form says so instead of showing the weather as fine.
- A guide only brings what its own "before you start" asks for: the welding guide a hot-work permit, the harness guide a height permit, the tensioning and cable puller guides palms signed off. No safety rule is added; the owner ticks the rest on the task.

### Where it shows

- **The form**, while planning: "busy" beside a name before it is chosen, then "Before you save" with each conflict, and "Start at HH:MM instead" when a free time exists that day (06:00 to 20:00, by quarter hours).
- **Tasks:** on each card, with a link to what fixes it; the day's clashes counted, and links to the other days that have some.
- **Today:** the first conflict under each of your tasks, and for the owner a link to the first day with a clash.
- **Before a guide's steps:** what to have first, and the weather.

### Not in this step

- The visitors' calendar: it doesn't know who on the team is taken by a booking.
- A notification when a conflict appears: it needs a job on the server.
- Conflicts between a task and the park's own opening hours.

## Consequences

- The checks are only as good as the plan: a task with no hours, people or tools has little to compare.
- A conflict is worked out on each phone from what it has, so two phones can differ until they sync.
- Weather limits are the site's own (Weather, limits). Changing one changes what is flagged at once.
- `ah-check-item` holds its real checkbox inside its row now: in a dialog that scrolls, the checkbox stayed behind and the keyboard's focus landed off screen. The end-to-end test found it.
