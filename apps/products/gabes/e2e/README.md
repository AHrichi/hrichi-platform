# Gabès Adventure end to end

Playwright tests for the public website (`product-gabes-site`) and the team app (`product-gabes-ops`), as people use them. Both apps run as their **demo builds**: no server and no database. The site keeps bookings in the browser; the team app keeps its made-up park in memory.

```sh
pnpm nx e2e product-gabes-e2e
```

`start-demo.mjs` builds each app (`-c demo`, the site offline from the committed snapshot) and serves it with the headers it is deployed with, so a Content-Security-Policy break fails a test. It serves a copy in `dist/e2e/gabes-<app>`, checked to be the demo build, because another e2e project in the same CI step builds the apps' production versions into `dist/apps/products/gabes/*` while the tests run. The site is on `:4341`, the team app on `:4342`. Locally, a server already running is reused, whatever code it serves: when another copy of the repository is testing, give this one its own pair of ports (`GABES_E2E_PORT=4351`).

Every test runs twice: on a phone (Pixel 7) and on a desktop. Each one fails on any page error or console error.

| File           | Who      | What                                                                                                                                                                                                                                                                                                                                                                                                  |
| -------------- | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `site.spec.ts` | Visitors | Booking a visit and tracking it by reference; a mistyped reference; seats for the open-air cinema, the ticket, finding it from the check page, taken seats; an unknown night; open-day sign-up (published content set through `gabes-site.demo-published`) and none planned; Arabic RTL and English; the language picker; every page in three languages fits the screen and passes axe; the 404 page. |
| `team.spec.ts` | Staff    | Several films planned at once all reach the website; a film taken off says so on both pages; no licence, no door count; a film with no title; the main pages fit a phone.                                                                                                                                                                                                                             |

Tests move between the team app's pages with its own menu, never by reloading: a reload starts a fresh demo park.
