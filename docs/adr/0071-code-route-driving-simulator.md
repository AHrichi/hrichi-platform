# ADR-0071: Code de la Route, a driving course with a simulator that judges decisions

- **Status:** Accepted
- **Date:** 2026-12-28

## Context

The owner had a separate Angular 19 app with the Tunisian highway code in Arabic. They asked for a check of it, a move to this platform's style, and a driving simulator that makes their decisions more accurate: when to press the gas, when to change gear, whether a space is too narrow, in all sorts of cars, old ones with faults included.

The check found answers that gave themselves away (111 of 128 right ones were second or third, 74 were the longest), two crossroads whose order broke the course's own rules, a wrong alcohol limit, French motorway speeds on a sign, 181 pictures loaded from other people's sites, and a login just to study.

## Decision

- **Two libraries and one app:** `@ah/products/code-route/domain` (pure TypeScript: the course, the signs, the simulation, the judging) and `/feature` (screens, input, 3D). The app `apps/products/code-route/web` is a federated remote on port 4321, installable and offline, and in the portfolio at `/apps/code-route`.
- **The simulation is a real car model, not an animation:** engine torque by revs, a clutch that slips and bites, gears, weight, grip, brake heat, coolant, battery. It runs without a browser in fixed steps from a seed, so a drive can be repeated and tested.
- **A decision is the unit.** Judges watch the drive and mark each choice right or wrong **with its figures** (metres needed and metres there, seconds, revs). Accuracy is kept per skill, and the weakest skill chooses the next lesson.
- **Two ways to train:** lessons at the wheel, and ten quick decisions, where one moment is shown and one choice made in a few seconds. Both use the same judgement functions, so they can't disagree.
- **A careful driver** drives any lesson as a demonstration. It is also the test: if it makes a "wrong" decision, the judge or the lesson is wrong.
- **Old cars are cars with faults** (slow to start, cuts out at idle, overheats, weak brakes…). Each fault changes the model, not a message, and any can be switched on or off in the garage.
- **One program works out who goes first** at a crossroads, for the course's examples, the drill and the road.
- **The course's words stay in Arabic**, as in the exam. The app around them is in English, French and Arabic.
- **Signs and drawings are drawn here**, as data. Nothing loads from another site, except a filmed exam on YouTube's no-cookie player after play is pressed (`--youtube`, also in the shell's policy).
- **No account and no server.** Progress is in `localStorage`. Without 3D the road is shown from above.

## Consequences

- The simulator asks for two seconds of distance while the course teaches one. The app says so.
- Fines, points and withdrawal rules could not be confirmed, so that chapter tells the reader to check the law.
- Hand-made meshes only: `three/addons` can't be loaded in a federated app.
- Progress doesn't move between devices. The platform's sync (ADR-0032) could carry it later.
- It trains judgement, not hands: it doesn't replace lessons with an instructor.
