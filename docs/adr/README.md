# Architecture decision records

Each ADR records one decision, why it was made, and what a spike proved. New ADRs take the next number; superseded ones stay and link to their replacement.

## Accepted

| ADR                                               | Decision                                                                                                                                     |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| [0001](0001-nx-integrated-monorepo.md)            | Nx 24 integrated monorepo, pnpm, single version policy                                                                                       |
| [0002](0002-native-federation.md)                 | Native Federation v4, dynamic host, remote contract `./routes` + `./meta`                                                                    |
| [0003](0003-static-first-rendering.md)            | Prerendered shell, client-rendered remotes, no server                                                                                        |
| [0004](0004-zoneless.md)                          | Zoneless everywhere, enforced by `pnpm check:zoneless`                                                                                       |
| [0005](0005-pwa-with-federation.md)               | Service worker regenerated after the federation build                                                                                        |
| [0006](0006-content-security-policy.md)           | CSP header with build-time hashes; `autoCsp` is incompatible with prerendering                                                               |
| [0007](0007-cloudflare-hosting.md)                | Cloudflare Workers static assets, one Worker per app, affected deploys from CI                                                               |
| [0008](0008-design-tokens-and-ui.md)              | Design tokens (DTCG + Style Dictionary) with a contrast gate, cascade layers, `@ah/ui`                                                       |
| [0009](0009-content-audiences-and-seo.md)         | Typed content, audience modes, SEO, generated CV, Lighthouse gate                                                                            |
| [0010](0010-lead-pipeline.md)                     | Lead pipeline: document outbox, direct Telegram alert, n8n push and pull                                                                     |
| [0011](0011-three-engine-and-constellation.md)    | Three.js engine, `<ah-scene>` adapter and the constellation hero with an SVG fallback                                                        |
| [0012](0012-federation-inspector.md)              | Federation Inspector: remote telemetry, capability checks, build info, skew check                                                            |
| [0013](0013-orbit-api.md)                         | Orbit API: Spring Boot 4 + Orekit, polite CelesTrak cache, contract-first, JVM on Render                                                     |
| [0014](0014-orbit-lab.md)                         | Orbit lab (superseded by 0016): satellites on a globe, SGP4 worker                                                                           |
| [0015](0015-public-storybook.md)                  | Public Storybook (angular-vite, zoneless), axe on every story, visual regression                                                             |
| [0016](0016-sky-lab.md)                           | Sky lab: the sky over any place and time, globe dive, Astronomy Engine, star catalogue                                                       |
| [0017](0017-night-planner.md)                     | Orbit API as a night planner: Orekit events for twilight and the Moon, analytical Moon                                                       |
| [0018](0018-site-languages.md)                    | English, French and Arabic at runtime from one store; English-only pages marked as such                                                      |
| [0019](0019-luxpath.md)                           | LuxPath on the design system: language-neutral domain, editable drawings, saved inputs                                                       |
| [0020](0020-basecamp.md)                          | Basecamp: local-first camping planner, Open-Meteo, stars on the phone, share links                                                           |
| [0021](0021-studylm-learning-lab.md)              | StudyLM Learning Lab: typed lessons the AI fills and the app checks, simulators, kit                                                         |
| [0022](0022-studylm-lesson-player.md)             | StudyLM lesson player: honest AI failures, routed screens, step player, checks, progress                                                     |
| [0023](0023-studylm-generated-lessons.md)         | StudyLM writes lessons, plays every visual, runs JS with a tracer, no eval or worker                                                         |
| [0024](0024-learning-engine.md)                   | Learning Engine: own scope, client-only access for products, local-first sync, Nest AI                                                       |
| [0025](0025-system-design-course.md)              | System Design course: step lessons on an isometric scene, paper look, shared step helpers                                                    |
| [0026](0026-greenhouse-labor-planner.md)          | Greenhouse Labor Planner: pure planning maths, Supabase RLS, offline-first Capacitor app                                                     |
| [0027](0027-serracalc.md)                         | SerraCalc: greenhouse heat, water and climate calculators on LuxPath's pattern                                                               |
| [0028](0028-energy-engineering-track.md)          | Energy engineering page and a second CV from one typed source, printed to its own PDF                                                        |
| [0029](0029-serracalc-greenhouse-manager.md)      | SerraCalc as a greenhouse manager: desert look, Science page, RO, fertigation, site, energy, operations, live data                           |
| [0030](0030-guided-tours.md)                      | Guided tours: one engine for every app, a step card in the design system, SerraCalc first                                                    |
| [0031](0031-assistant.md)                         | An in-app assistant that can act: the model proposes, the app runs its tools after Apply, on a free Worker                                   |
| [0032](0032-sync-spaces.md)                       | Sync spaces: opt-in cloud sync without accounts, a one-use code to link a device, on a Worker and D1                                         |
| [0033](0033-barq-laser-tag.md)                    | BARQ: a laser tag player app and venue system; passkeys, rotating QR badges, guests, a D1 Worker, the match log as truth                     |
| [0034](0034-study-track.md)                       | Study Track: the 37-week study plan tracker as a PWA, local-first, with device sync on sync spaces                                           |
| [0035](0035-gabes-adventure.md)                   | Gabes Adventure: a park ops app in this monorepo on Greenhouse's shape; RLS from the DB, offline events, demo first                          |
| [0036](0036-study-track-library.md)               | Study Track's library: PDFs kept on the device with a pdf.js reader, YouTube in the app, a hand-off to StudyLM                               |
| [0037](0037-gabes-build.md)                       | Building the courses: an offline event log, palms closed until a person signs them off, AI that only picks from a list                       |
| [0038](0038-study-track-study-methods.md)         | Study Track's study methods: recall before Log, FSRS review cards, focus blocks, an away check and a focus lock                              |
| [0039](0039-gabes-app-areas.md)                   | Gabes Adventure: one app in four areas (Today, Site, Guides, Tools) built from one map; park screens switched off                            |
| [0040](0040-gabes-guides-hub.md)                  | Gabes Adventure: one guides hub (search in three languages) and a step runner for any guide                                                  |
| [0041](0041-gabes-public-site.md)                 | Gabes Adventure: a public website (prerendered, SEO, seasons, cinema seat booking) run by the owner from the team app                        |
| [0042](0042-gabes-site-design-engine.md)          | Gabes Adventure: a design engine for the public website (named looks, ready-made and own sections, drag-and-drop builder)                    |
| [0043](0043-gabes-open-day-countdowns-bundles.md) | Gabes Adventure: an open day with sign-up, countdowns for new things, and bundles with a price and an end on the public website              |
| [0044](0044-gabes-ticket-payment-and-design.md)   | Gabes Adventure: a time to pay for website movie bookings, and one owner-designed ticket for print and screen                                |
| [0045](0045-gabes-ticket-gate.md)                 | Gabes Adventure: movie tickets scanned at the gate, offline first; the first scan the server receives wins                                   |
| [0046](0046-gabes-ticket-per-film.md)             | Gabes Adventure: a ticket design per film, a ticket that grows with its content and prints at its own size, the park's logo built in         |
| [0047](0047-show-me-the-fix.md)                   | "Show me the fix" (`@ah/ui`): a problem leads to its field, opened, focused and glowing, saying what to add                                  |
| [0048](0048-gabes-form-protection.md)             | Gabes Adventure: a proof of work and per-connection limits on the website's public forms, checked in the database                            |
| [0049](0049-gabes-notifications.md)               | Gabes Adventure: notifications on the team's phones when someone books: web push from a Supabase function the database nudges                |
| [0050](0050-gabes-camping.md)                     | Gabes Adventure: camping, with open camps on the website and a page to organise each one, down to the roll call                              |
| [0051](0051-gabes-calendar.md)                    | Gabes Adventure: one calendar for films, bookings, camps, the open day and the team's own events                                             |
| [0052](0052-gabes-first-glance.md)                | Gabes Adventure: the team app understood at first glance (areas by who they are for, page help, one page per film, a search over everything) |
| [0053](0053-study-track-explain.md)               | Study Track's Explain: an AI beside what you read, from the owner's own Ollama unless he chooses online                                      |
| [0054](0054-gabes-tasks.md)                       | Gabes Adventure: tasks (who does what, when, where, with which guide; the owner plans, anyone takes a task forward)                          |
| [0055](0055-gabes-team-log-sign-ins-resources.md) | Gabes Adventure: the action log, who is signed in, passwords, resources                                                                      |
| [0056](0056-gabes-courses.md)                     | Gabes Adventure: courses (kinds of course as data, dates and requests, attendance and its certificate)                                       |
| [0057](0057-gabes-conflict-checks.md)             | Gabes Adventure: conflicts in the plan (person, place, tool, material, order, weather, permit), worked out and never blocking                |
| [0058](0058-study-track-recalculate-dates.md)     | Study Track: recalculate the plan's dates from today (targets move, the work done stays)                                                     |
| [0059](0059-study-track-job-first.md)             | Study Track: a job-first plan in three tracks, finish lines, job titles, a Roadmap drawn as metro lines, and nothing saved ever renumbered   |
| [0060](0060-study-track-websites-inside.md)       | Study Track: websites and StudyLM open inside the app, timed; what a site that refuses gets instead                                          |
| [0061](0061-studylm-guided-lessons.md)            | StudyLM lessons one screen at a time: another try before the answer, misses come back, recall at the end                                     |
| [0062](0062-studylm-write-all-and-review.md)      | StudyLM writes a whole roadmap (lessons, cards, quizzes) from the official pages; FSRS reviews, quiz results and a Today list                |
| [0063](0063-study-track-follow-up.md)             | Study Track: the next step of every job application, and a page that keeps its letter, answers, ad, notes and CV                             |
| [0064](0064-study-track-claude-connector.md)      | Study Track: Claude reads, adds and updates job applications over MCP, with a key that opens nothing else and can’t delete                   |
| [0065](0065-gabes-howto-videos-in-the-app.md)     | The how-to videos play inside the Gabes team app; a GitHub release holds the files and the deploy takes them from there                      |
| [0066](0066-gabes-teammates.md)                   | Gabes Adventure: nudges between teammates, and a map of the places people choose to share (for set hours, last place only)                   |
| [0067](0067-gabes-own-nudges.md)                  | Gabes Adventure: nudges in the team's own words, from a list of one's own and one for the whole team                                         |
| [0068](0068-gabes-nudge-the-whole-team.md)        | Gabes Adventure: one nudge to the whole team, answered by each, shown as one line to who sent it                                             |
| [0069](0069-lasertag-gear-and-team-areas.md)      | BARQ: five areas for the team, a demo with no account, the ESP32 gear with the app as referee, and the shell in 3D with Blender and Claude   |
| [0070](0070-lasertag-movable-arena.md)            | BARQ: a movable arena to draw, check and try; evenings with news on phones, one tournament; features opened one step at a time               |
| [0071](0071-code-route-driving-simulator.md)      | Code de la Route: the driving course, and a simulator that judges each decision with its figures                                             |
| [0072](0072-lasertag-two-apps.md)                 | BARQ is two apps, one for the players and one for the team: one library, one service, one passkey                                            |
| [0073](0073-lasertag-start-small.md)              | BARQ starts small: a prototype, then evenings at a partner’s place, an arena later; two games first                                          |
| [0074](0074-lasertag-clear-apps.md)               | BARQ in five languages for players; the team app finds any page, explains its words, and says how the app and the project run                |
| [0075](0075-study-track-editable-plan.md)         | Study Track: the plan can be changed in the app: skills moved, reordered, added and brought back to any phase, gates moved, and a way back   |
| [0076](0076-study-track-editable-phases.md)       | Study Track: the phases can be changed in the app: added, renamed, moved, removed, with their gate dates and checks of the learner's own     |

## Proposed (written when the area is built)

From [the architecture document](../architecture.md) §16:

- State ladder: signals → NgRx SignalStore → Events plugin; no classic `@ngrx/store`
- Zero-cost hosting topology with graceful degradation
- One feature lib, many shells (remote, PWA, Electron, Capacitor)
- OpenAPI contract-first clients for NestJS (the Orbit API is done: ADR-0013)
