# ADR-0039: Gabes Adventure, one app in four areas, built from one map

- **Status:** Accepted; the areas and their pages were reordered by [ADR-0052](0052-gabes-first-glance.md)
- **Date:** 2026-12-19
- **Milestone:** M2

## Context

The Gabes Adventure ops app (ADR-0035) grew two apps in one: the park's screens (board, checklists, wind, rota, registers, incidents, movie nights, the owner's screens) and the construction module (ADR-0037, 21 pages in one flat menu). In build focus the owner saw only `/build`, but its menu had grown to 21 items with five on the phone's bar and sixteen under "More".

The owner reviewed it and decided:

- none of the park's 19 features stays in this version; they come back one at a time later, as the build pages did;
- every build page and the staff management (Team and access) stay, reorganised;
- the app must be easy to use, and easy to grow with new pages and features;
- the aim: help the team organise its work and avoid conflicts, with every member able to do any task by following guides and steps.

The plan the owner approved has five phases: 0, merge Team and access (PR #104); 1, the frame and areas (this ADR); 2, one guides hub with one step-by-step format; 3, tasks (who does what, when, where, with which guide), which needs a new kind of record; 4, conflict checks (person, place, order, material, tool, weather, permit); 5, the park's features back, one at a time.

## Decision

**Four areas, and an account menu.** Every page belongs to one area:

| Area               | For                           | Pages                                                                                      |
| ------------------ | ----------------------------- | ------------------------------------------------------------------------------------------ |
| Today (`/today`)   | What to do now                | Today (the overview), Site diary                                                           |
| Site (`/site`)     | What is being built           | Plan, Park in 3D, Elements, Palms, Tests, Climbing walls, Paintball, Houses, Signs         |
| Guides (`/guides`) | How to do it                  | Start here (the build walk, `/guides/build`), How-to videos, Safety, Knots & gear, Library |
| Tools (`/tools`)   | Help to calculate and measure | Calculators, Measure, Stock, Weather                                                       |
| Account            | The people                    | Team and access (`/team`, `staff.manage`)                                                  |

On a tablet or desktop the side menu shows each area with its pages under it, then the account's pages and sign-out. On a phone the bottom bar holds the four areas and a Menu (the account's pages and sign-out). Each area has its own page with a tile per page and what is in it now (`AreaScreen`, `PageTiles`, `PageFacts`); Today keeps what needs attention, the start-here card, progress and offline state, and leads into the three other areas.

**One map makes the frame.** `build/app-areas.ts` lists the areas and pages: key, area, address, icon and the permission that shows it. The side menu, the phone bar and Menu, the area pages, Today's tiles, the tour's targets and `build-sync.spec` are made from it. A new page is one entry there, its route, its name in the three copy files and its tour step; the spec fails until all are there. A page with `needs` is left out of every menu and tile for whoever lacks the permission, and its route refuses it too.

**Addresses follow the areas:** `/<area>/<page>` (for example `/site/palms/P-01`, `/tools/calc?tab=anchor`). Every `/build/...` address from before redirects to its page's new place, with its query and fragment (`movedFrom`), so old links, bookmarks and printed codes keep working.

**The park's screens are switched off, not deleted.** They moved to `park/park.routes.ts` (`PARK_SCREENS`) and load only while the app's focus is `park` (`canMatch`), which is now only the demo-park build used to record tour videos. In this version (focus `build`, the live app) their addresses go to Today. Their code, tests and database tables are kept: nothing is lost, and each comes back as a page in the map when the owner approves it. The staff screen (`/admin/staff`) is among them; Team and access replaces it.

**Who sees what.** The work pages need `build.manage` or `build.record` (`mayWork`). Someone signed in with neither sees a page saying to ask the owner for a role (`/no-access`), instead of being sent round in circles.

**The tour follows the areas**: a chapter per area (Today, Site, Guides, Tools, Team and access), then Signs. A step points at its page's line in the side menu and, on a phone, at its area's tab (the Menu for the team). The old construction chapter's videos showed the previous menus and were removed; the recorder (`tools/scripts/gabes-tour-videos.mjs`) lists the new chapters.

## Consequences

- The first bundle no longer carries the park's board, checklists and emergency screens.
- Adding a page or an area touches the map, its route, its copy and its tour step, and nothing in the frame.
- Phase 3 (tasks) needs a new kind of record on the server: it waits for the owner's go-ahead, as every new event kind does.
- The tour's area chapters have no videos until they are recorded again from the demo-park build.
- Until phase 2, the guides keep their own formats (the build walk, how-tos, safety guides, knot cards); they are only gathered in one area.
