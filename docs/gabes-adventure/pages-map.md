# Gabes Adventure: the pages map (front end)

The app's pages as of 2026-12-19, after the move to areas ([ADR-0039](../adr/0039-gabes-app-areas.md)) and the guides hub ([ADR-0040](../adr/0040-gabes-guides-hub.md)). The menus are made from one list, `libs/products/gabes/feature/src/lib/build/app-areas.ts`, so this map and that file must agree (`build-sync.spec.ts` checks the routes against it).

```mermaid
flowchart LR
  signin["/sign-in"] --> today
  subgraph menu["Main menu (phone: bottom bar)"]
    today["Today<br/>/today"]
    site["Site<br/>/site"]
    guides["Guides<br/>/guides"]
    tools["Tools<br/>/tools"]
  end
  subgraph account["Menu (account)"]
    website["Public website<br/>/website"]
    requests["Requests and tickets<br/>/requests"]
    screenings["Movie nights<br/>/screenings"]
    team["Team and access<br/>/team"]
  end
  today --> diary["Site diary"]
  site --> plan["Plan"] & p3d["Park in 3D"] & elements["Elements"] & palms["Palms"] & tests["Tests"] & walls["Climbing walls"] & paintball["Paintball"] & houses["Houses"] & signs["Signs"]
  guides --> run["Step by step"]
  guides --> start["Start here"] & howto["How-to videos"] & safety["Safety"] & knots["Knots & gear"] & library["Library"]
  tools --> calc["Calculators"] & measure["Measure"] & stock["Stock"] & weather["Weather"]
```

## Who sees what

- **Signed in, with `build.manage` or `build.record`:** every page below except Team.
- **`staff.manage` (the owner's role):** Team and access as well.
- **`site.manage`:** Public website. **`bookings.manage`:** Requests and tickets ([ADR-0041](../adr/0041-gabes-public-site.md)). The owner's role has both; a role can be given either on the Team page.
- **Signed in with neither:** `/no-access`, "ask the owner for a role".
- **The demo** (no server) signs nobody in and shows everything.

## The pages

| Area        | Page                 | Address                                                         | What it is for                                                                                                                                                                                                                                                                                                |
| ----------- | -------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| —           | Sign in              | `/sign-in`                                                      | Email and password                                                                                                                                                                                                                                                                                            |
| —           | Password             | `/password`                                                     | Set a new password after a one-time one                                                                                                                                                                                                                                                                       |
| —           | Tour                 | `/tour`                                                         | The app's tour, whole or a chapter per area                                                                                                                                                                                                                                                                   |
| —           | No access            | `/no-access`                                                    | Signed in without a role                                                                                                                                                                                                                                                                                      |
| **Today**   | Today                | `/today`                                                        | Needs attention, start here, progress, offline state, the areas                                                                                                                                                                                                                                               |
| Today       | Site diary           | `/today/diary`                                                  | A page a day: crew, weather, notes                                                                                                                                                                                                                                                                            |
| **Site**    | Site                 | `/site`                                                         | A tile per page below                                                                                                                                                                                                                                                                                         |
| Site        | Plan                 | `/site/plan`                                                    | Palms, games, fields and houses to scale, on the map                                                                                                                                                                                                                                                          |
| Site        | Park in 3D           | `/site/park-3d`                                                 | The whole park in volume, from what was recorded                                                                                                                                                                                                                                                              |
| Site        | Elements             | `/site/elements`                                                | Every game and its stage                                                                                                                                                                                                                                                                                      |
| Site        | Element file         | `/site/elements/:id/file`                                       | One element's file: inspections, upkeep, records                                                                                                                                                                                                                                                              |
| Site        | Palms                | `/site/palms`, `/site/palms/:id`                                | Each anchor palm: measurements, pulls, sign-off                                                                                                                                                                                                                                                               |
| Site        | Tests                | `/site/tests`                                                   | Pours, cable tension, inspections                                                                                                                                                                                                                                                                             |
| Site        | Climbing walls       | `/site/walls`, `/site/walls/:wallId`                            | Wall designer and hold library                                                                                                                                                                                                                                                                                |
| Site        | Paintball            | `/site/paintball`, `/site/paintball/:fieldId`                   | Field designer in 3D                                                                                                                                                                                                                                                                                          |
| Site        | Houses               | `/site/houses`, `/site/houses/:fieldId`                         | House designer from the wall kit                                                                                                                                                                                                                                                                              |
| Site        | Signs                | `/site/signs`, `/site/signs/new/:templateId`, `/site/signs/:id` | Sign designer, print to scale                                                                                                                                                                                                                                                                                 |
| **Guides**  | Guides               | `/guides`                                                       | Search every guide in any language, carry on the one left half done, a tile per kind                                                                                                                                                                                                                          |
| Guides      | Step by step         | `/guides/do/:id`                                                | Any safety guide or knot card: get ready, one step at a time, checks, done                                                                                                                                                                                                                                    |
| Guides      | Start here           | `/guides/build`                                                 | The build walk, 8 steps, for a new phone                                                                                                                                                                                                                                                                      |
| Guides      | How-to videos        | `/guides/howto`                                                 | 39 checked videos by topic                                                                                                                                                                                                                                                                                    |
| Guides      | Safety               | `/guides/safety`, `/guides/safety/:guideId`                     | Guides, emergency, permits, talks                                                                                                                                                                                                                                                                             |
| Guides      | Knots & gear         | `/guides/knots`, `/guides/knots/:knotId`                        | Knot and gear cards, look-alikes                                                                                                                                                                                                                                                                              |
| Guides      | Library              | `/guides/library`, `/guides/library/:id`                        | Materials with pictures                                                                                                                                                                                                                                                                                       |
| **Tools**   | Tools                | `/tools`                                                        | A tile per page below                                                                                                                                                                                                                                                                                         |
| Tools       | Calculators          | `/tools/calc`                                                   | Cable, clamps, timber, welds, concrete, anchors, palm (`?tab=`)                                                                                                                                                                                                                                               |
| Tools       | Measure              | `/tools/measure`                                                | Level, slope, height, camera, GPS                                                                                                                                                                                                                                                                             |
| Tools       | Stock                | `/tools/stock`                                                  | Levels, deliveries, below minimum                                                                                                                                                                                                                                                                             |
| Tools       | Weather              | `/tools/weather`                                                | The forecast against the work's limits                                                                                                                                                                                                                                                                        |
| **Account** | Public website       | `/website`                                                      | Seasons, layout and photos (the page builder, [ADR-0042](../adr/0042-gabes-site-design-engine.md)), texts, activities, offers (price, saving, last day), open day and countdowns ([ADR-0043](../adr/0043-gabes-open-day-countdowns-bundles.md)), questions, contact and search, cinema; save a draft, publish |
| Account     | Requests and tickets | `/requests`                                                     | Visitors' booking requests (WhatsApp reply, status, note), cinema tickets by night, and open-day sign-ups by day (came, cancel)                                                                                                                                                                               |
| Account     | Movie nights         | `/screenings`                                                   | Each night's film, time, capacity and licence; the door count                                                                                                                                                                                                                                                 |
| Account     | Team and access      | `/team`                                                         | People, roles, a switch per permission                                                                                                                                                                                                                                                                        |

Any older `/build/...` address redirects to the page's place above, with its query: `/build/palms/P-01` opens `/site/palms/P-01`.

## Coming next (the owner's plan)

| Phase | Where                    | What                                                                                                                   |
| ----- | ------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| 3     | `/today/tasks` (planned) | Tasks: who does what, when, where, with which guide. Needs a new kind of record on the server: the owner decides first |
| 4     | Today, tasks             | Conflict checks: the same person, place, tool or material twice; the wrong order; weather; a missing permit            |
| 5     | Each in an area          | The park's features back, one at a time                                                                                |

## Switched off in this version

These stay in the code (`park/park.routes.ts`) and come back one at a time when the owner approves them. Today they load only in the demo-park build used for recording videos; anywhere else their addresses go to Today.

- **The day at the park:** status board `/`, opening and closing checklists `/checklist/:activityId/:kind`, wind `/wind`, clearing a fault `/clear/:activityId`, the rota `/rota`.
- **Information:** park info `/park`, forecast `/forecast`, ride counts `/rides`, emergency plan `/emergency`. (Movie nights `/screenings` is in the account menu since 2026-12-21.)
- **Safety records:** equipment `/equipment`, inspections `/inspections`, qualifications `/qualifications`.
- **Incidents:** `/incidents`, `/incidents/new`, `/incidents/:id`.
- **The owner's screens:**
  - activities `/admin/activities`;
  - dashboard `/admin/dashboard`;
  - park settings `/admin/park`;
  - emergency editor `/admin/emergency`;
  - checklist editor `/admin/checklists`;
  - health `/admin/health`;
  - audit log `/admin/audit`;
  - staff `/admin/staff`, which Team and access replaces.

## The public website (a separate app)

`apps/products/gabes/site` ([ADR-0041](../adr/0041-gabes-public-site.md)), prerendered, in three languages. The French addresses are shown; Arabic is under `/ar/...` and English under `/en/...`, each with its own words.

| Page              | Address                                | What it shows                                                      |
| ----------------- | -------------------------------------- | ------------------------------------------------------------------ |
| Home              | `/fr/`                                 | The sections in the owner's order, in the season's look            |
| Activities        | `/fr/activites`, `/fr/activites/:slug` | Each activity's page: facts, prices, book, WhatsApp, related       |
| Groups and offers | `/fr/:offerSlug`                       | Team building, birthdays, schools: what's included, questions      |
| Cinema            | `/fr/cinema`                           | The nights coming, the zones and prices                            |
| Seats             | `/fr/cinema/places?s=<night>`          | The cinema from above, a zone, seats, details, the ticket          |
| Ticket            | `/fr/billet?code=<code>`               | A ticket by its code, the tickets kept on this phone, share, print |
| Book              | `/fr/reserver`                         | A booking request (kind, activities, day, people, contact)         |
| Practical info    | `/fr/infos`                            | Hours, prices, how to find us, questions                           |
