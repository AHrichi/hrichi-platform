# ADR-0037: Building the courses, a construction module in the Gabes app

- **Status:** Accepted.
- **Date:** 2026-12-10

## Context

The owner of Gabes Adventure (ADR-0035) is building the tree-top course himself: woodwork, steel cables, welding, and palms used as anchors. He wants one tool on his phone for the library of materials, stock, the course elements, the palms and the forces on them, calculators, measuring, the weather for the work, and how to use the tools safely. The constraints:

- **It works with no signal at all.** The site has none, so the whole app is on the phone once it has been opened.
- **Only the owner uses it for now,** in Arabic, French or English, like the rest of the app.
- **No engineer signs off palm anchors yet.** No formula can say what a palm can carry.
- **No photo recognition.** Items are found in an in-app library from their description.
- **$0:** free tiers only.

## Decision

- **A section of the team app, `/build`,** behind a new permission `build.manage` that only the owner's role holds. It is not a separate app: it shares the sign-in, the forecast, the design system and the equipment register, which receives an element at handover.
- **An append-only event log is the truth.** Each change is a `BuildEvent` (16 kinds: `item.saved`, `movement.recorded`, `palm.saved`, `signoff.saved` and others). It is saved in IndexedDB (`gabes-build`) first and sent later through an outbox. `foldBuild` replays the events over the starter library to give the state. The latest save of a thing wins, and movements add up. On the server, `build_event` accepts `select` and `insert` only. RLS checks `build.manage`, and an event's author must be the person sending it. Photos are shrunk and stripped of their location on the phone, kept there, and uploaded to the private `build-photos` bucket later.
- **Palms are closed until a person signs them off.** A palm is `not-verified` until a sign-off is recorded: the assessor's name, qualification, the accepted pull and the next assessment date. An element on a palm that isn't signed, is past its accepted pull, or is due for assessment can't be handed over. The app adds up every cable's pull on a palm (vector sum, moment at the base) and lists what to bring to the assessment. It never says a palm is strong enough.
- **The calculators show their formulas, and every strength, limit and factor is the owner's to enter** from a datasheet or the design. The calculators cover the cable (reusing the zipline model), rope clips, a timber beam, a fillet weld (EN 1993-1-8 simplified), concrete, a cut list and units. Nothing is pre-filled except the mix and the kerf, which are ordinary starting values the owner can change.
- **The AI suggests and the app recomputes.** The assistant Worker (ADR-0031) has a `gabes-build` profile with no tools. It receives the problem's numbers and codes only, and may only pick from a fixed list of options (more sag, split the span, a different anchor, an arborist's assessment, and so on). The app reads the answer against that list. For an unverified palm it always adds an arborist's assessment. When the app can recompute an option, it shows a Try button. Offline, or without an assistant URL, the button says so.
- **Measuring uses the phone's sensors.** The tools are a level with a flip calibration, the trunk's lean, height from two angles and a taped distance (with its ±), a compass and a GPS distance. The level uses `ah-bubble-level`, a new @ah/ui control. Readings can be saved on a palm as notes, not survey results.
- **The weather reuses the park's MET Norway forecast (ADR-0035),** read against the owner's own limits for each kind of work, each with its source. With no limits set, it says so instead of guessing.
- **The safety guides are drafts until the owner approves them in each language.** There are 11 guides covering cable, wood, steel, height and palms. Permits for hot work and work at height can only be issued once every check is ticked. Safety talks are recorded.
- **Deployed to workers.dev until the venue's domain exists.** The app is `product-gabes-ops.ahmed-hrichi.workers.dev`. `prepare-hosting --connect` allows the Supabase project in the CSP. The service worker prefetches every chunk, so the whole app, `/build` included, works offline after one visit.

## Consequences

- The owner can work a whole day with no signal and sync in the evening. Two phones editing the same thing offline end with the later save.
- The rule that matters most, no palm in use without a person's sign-off, is enforced by the app, not left to judgment. Until an assessor is found, every element on a palm stays closed.
- The AI can't introduce a number or an option the app doesn't know.
- The event log only grows. If it ever gets large, a snapshot event can be added without changing the model.
