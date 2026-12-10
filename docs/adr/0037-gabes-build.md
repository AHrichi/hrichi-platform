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
- **The calculators show their formulas, and every strength, limit and factor is the owner's to enter** from a datasheet or the design. The calculators cover the cable (reusing the zipline model), rope clips, a timber beam, a fillet weld (EN 1993-1-8 simplified), concrete, a cut list and units. Only what is measured on site (spans, heights, sizes, the kerf) starts on an example value, with a slider; every datasheet, maker and design value starts empty (see the addendum).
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

## Addendum (2026-12-10): construction first, calculators like LuxPath's, the camera

The owner found the first version hard to use and asked to keep only what the build needs, to allow the camera, and to make the calculators work like LuxPath's field calculator.

- **Construction only, for now.** A `GABES_FOCUS` token (`'park' | 'build'`), set from the environment (`focus: 'build'` in every environment today), sends a signed-in owner from any park screen to `/build`. The park screens stay in the code and come back by setting `focus: 'park'`. The header loses the park menu; on a phone, `/build` has a bottom bar (overview, palms, calculators, measure, and More for the rest), and on a wide screen a side rail. The overview is a list of what needs attention, then a tile per section.
- **Calculators like LuxPath's.** Each calculator shows a drawing you can drag (with keyboard sliders on its handles), number fields grouped by where the value comes from (on site, datasheet, maker's instructions, design), and results that follow as you type: a verdict, metric cards, and the formula of each step with its numbers. Values typed are kept on the phone. **Starting values:** only site geometry (what the owner measures) starts on an example value, shown with a slider, so the drawing has a shape. Every strength, limit and factor (cable weight and breaking load, rider mass, dynamic factor, timber grade values, weld metal, mix, clip table) starts empty and dashed, and the results list what they still wait for. The concrete mix is no longer pre-filled. A cable picked from the Library fills its weight and breaking load only when the Library item has them; the starter Library has none, on purpose. The number field is a new @ah/ui control, `ah-number-field`.
- **The camera.** Photos are taken in the app, with a live viewfinder (`getUserMedia`, back camera first, switch camera, several in a row); where it can't open, the phone's camera app opens instead, and a photo can still be picked from the phone. The CSP already allowed `camera=(self)`, and a live stream needs no `media-src`. In Measure, the height can be aimed through the camera with a cross (the angle of the camera's line of sight); with no tape, the distance comes from the eye height and the angle down to the foot, `d = eye / tan(−foot)`, refused when the foot is less than 3° below the horizon, with its ± added to the height's.

## Addendum (2026-12-10, later): the site plan, and distance by camera

The owner asked for a map of where the palms stand, to put the games on it (a tower, the palm a zip line ends at), to drag them about in 2D, and to measure distance with the camera as LuxPath does.

- **A site plan, `/build/plan`.** Palms and elements get an optional `at: { x, y }`, in metres from the plan's origin, x east and y north (`PlanPoint`). It is optional, so older events still read, and the palm and element editors keep it when they save. The plan is an SVG, north up: palms are dragged into place, games are dragged (or tapped, then the map tapped) from a tray onto it. A line game (zip line, cable span, bridge, net) dropped on a palm or a tower starts there; the next palm tapped is where it goes, and more palms can follow in order. A tower or platform is a spot of its own; a line that starts at a tower moves with it. The plan shows each line's length on the plan, which opens the cable calculator with that span (`/build/calc?span=`). Pan with a finger, pinch or the buttons; the view fits everything until moved. A new element kind, `tower`, and codes are numbered by kind (`T-01`, `Z-03`).
- **Placing.** By dragging; from GPS for palms that have a fix (`gpsLayout`, tied to a palm that has both, never shifting a drawn plan); or by sighting from a placed palm or tower: the camera's distance and compass direction put the palm there (`fromSighting`).
- **Distance by camera, as in LuxPath.** `ga-sighting` aims through the camera: with the eye height, the angle down to a trunk's foot gives its distance, and the compass gives the camera's direction (`cameraHeading`, from the absolute orientation on Android, `webkitCompassHeading` on iPhone). In Measure → Distance, two sightings from one spot give the distance between the two trunks by the law of cosines, with its ± from each distance and a 3° compass error (`spanFromSightings`). LuxPath's AR tape (WebXR hit test, Android Chrome with ARCore) is copied as `ga-ar-tape`; elsewhere it says it can't run. GPS distance stays.
- **It is a sketch.** The plan says so: GPS is good to a few metres, a phone compass to a few degrees, and a sighting needs level ground. Anything that matters is taped.
