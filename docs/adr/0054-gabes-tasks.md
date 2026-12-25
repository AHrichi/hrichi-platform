# ADR-0054: Gabès Adventure: tasks, who does what with which guide

- **Status:** Accepted
- **Date:** 2026-12-23
- **Milestone:** M2
- **Builds on:** [ADR-0037](0037-acrobranche-build-app.md) (the build log), [ADR-0039](0039-gabes-app-areas.md) (areas), [ADR-0040](0040-gabes-guides-hub.md) (guides hub and step runner)

## Context

The owner's vision for the team app: "help them organize their work and avoid conflicts, and every team member should be able to handle any task using guides and steps". Phase 2 gave every guide a step runner. Phase 3 is the work itself: who does what, on which day, where, and with which guide. The owner approved a new kind of record on the server and its migration on 2026-12-23.

## Decision

### A task is two kinds of event in the build log

Tasks live in the build log like the rest of the construction work, so they work for days without signal, sync the same way, and keep who did what:

- `task.saved`: the plan (`WorkTask`): title, day, start time or none, length or none, an element, a palm or words for where, the people (none means whoever is free), a guide (a procedure id from ADR-0040), the tasks to finish first, a note. The latest save wins; `deletedAt` takes it off.
- `task.progress`: a step on it (`started`, `done`, `stuck` with what is needed, `reopened`), added to the others with who and when from its event.

Two phones planning the same task are caught like any other record (`base`). Two steps are never a clash: they are both kept, and the last one says where the task stands.

### The owner plans, anyone takes a task forward

`task.saved` is the owner's (`build.manage`), like the other decisions. `task.progress` is in `CREW_KINDS` and in the database's insert policy: anyone on the building crew (`build.record`) can start a task, follow its guide, say they're stuck and mark it done. That is what "every team member should be able to handle any task" needs, without letting anyone change the plan.

### Where a task stands

`taskViews` works it out from the plan and the steps: planned, waiting (a task it comes after isn't done), started, stuck, done, late (its day has passed and it isn't done). Done is done whatever the day. A task can't wait for itself or for a task that waits for it (`taskProblems`).

### Screens

- **Tasks** (`/today/tasks`, Today's first page): a day at a time, the day and "For me / Everyone" in the address. The owner sees everyone's tasks first, the crew their own (a task for nobody in particular is everyone's). Late and stuck tasks from earlier days stay on top of today. Each card: time, title, status, where, who, the guide, what it waits for, why it is stuck, the last step with who and when, and only the buttons that make sense now.
- **Start with the guide** records "started" and opens the step runner with `?task=`; the runner names the task, its back link leads to Tasks, and its done screen has **Mark the task done**.
- **Today** opens with **Your tasks**: what is open for this person, late and stuck first.

### Not in this step

Phase 4 checks for conflicts: two tasks for one person at the same time, work on an element that is closed, a palm not verified, weather over the limits. The data for those checks is now in one place. Done in [ADR-0057](0057-gabes-conflict-checks.md).

## Consequences

- Migration `20261230120000_build_tasks.sql`: the two kinds in `build_event_kind_check`, and `task.progress` in the crew's insert policy. It must reach hosted **before** the deploy: the server refuses an event of an unknown kind, and the phone's outbox then marks it refused (kept on the phone, counted on Today, not sent again). The migration only widens what is allowed, so it is safe to push first.
- A new task field must stay optional for older phones: the fold takes the plan as it is.
- Names come from the staff list, which any active staff member may read; offline they show as "Someone" until the next visit.
