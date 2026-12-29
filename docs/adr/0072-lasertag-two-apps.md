# ADR-0072: BARQ is two apps, one for the players and one for the team

- Status: Accepted
- Date: 2026-12-29
- Builds on: [ADR-0033](0033-barq-laser-tag.md) (BARQ), [ADR-0069](0069-lasertag-gear-and-team-areas.md) (the team's areas, the demo), [ADR-0070](0070-lasertag-movable-arena.md) (the arena, evenings)

## Context

BARQ was one app: the players' pages, and the team's under `/staff`. The team's part grew to six areas and about twenty pages, and the two readers have little in common. A player opens the app on a phone to see a badge or an evening. The team has it open all day on a laptop or a tablet. In one app each saw the other's way in, the bottom bar changed under one's thumb, and the phone's icon was the same for both.

The owner asked for two apps.

## Decision

### 1. Two apps, one library, one service

|            | Players                                           | Team                                                    |
| ---------- | ------------------------------------------------- | ------------------------------------------------------- |
| App        | `apps/products/lasertag/web` (`product-lasertag`) | `apps/products/lasertag/team` (`product-lasertag-team`) |
| Address    | https://product-lasertag.ahmed-hrichi.workers.dev | https://product-lasertag-team.ahmed-hrichi.workers.dev  |
| Local port | 4315                                              | 4321                                                    |
| Entry      | `@ah/products/lasertag/feature`                   | `@ah/products/lasertag/feature/team`                    |
| Icon       | Yellow bolt on dark                               | Dark bolt on yellow, "BARQ Team"                        |
| Demo       | Nour, a player                                    | Karim, the manager                                      |

The screens stay in one feature library with two entries, so neither app downloads the other's pages. What differs between them is one token, `BARQ_APP` (`state/barq-app.ts`): the side, the demo's side, where one lands after signing in, which pages may send someone to sign up, and the tour. It has no default: an app that forgets it doesn't start.

Both have the same frame (`shell/app-frame`). Each puts its own places in it: `BarqShell` for the players, `TeamShell` for the team, whose places are the six tabs.

The service, the accounts and the roles don't change. Being in the team is still decided by the server, never by which app someone opened.

### 2. The team's addresses lose `/staff`

`/staff/arena/plan` is now `/arena/plan` in the team's app. The players' app keeps `/staff/**` and `/lobby` as signposts: they go on to the same page there, with the day and the section, and show a link if the browser didn't follow.

The lobby TV is in the team's app because it listens to the counter through a `BroadcastChannel`, which only works between windows of one address.

What the team kept on a device (a drawing, prices, the step of a guide) belongs to the address it was made at. The signpost hands it over in the link's `#` part, which browsers never send to a server. The team's app takes the first one only, keeps only its own keys, never replaces what is already there, and takes the part off the address before any page reads it. The session is never handed over.

### 3. One passkey for both

Passkeys belong to an address. Moving them would lock out everyone who has one, so they stay with the players' app, which names the team's in `/.well-known/webauthn` (Related Origin Requests). The Worker accepts the same address through `RELATED_ORIGINS`; a test keeps the two lists equal.

Chrome and Edge from 128 and Safari from 18 read that file. In a browser that doesn't, the team's app says so in words. The file has no extension and browsers insist on JSON, so `passkey-origins.mjs` adds its type to the hosting headers.

### 4. Each app shows its own side of the demo

The demo runs inside the page. Two addresses are two pages, so the sides no longer share a venue: what Nour books doesn't show at Karim's counter. The button for the other side is now a link to the other app.

## Alternatives considered

- **Two icons for one app** (two manifests, one address): quick, but still one download, one bar that changes and one session.
- **Moving the passkeys to a shared parent address:** `workers.dev` is on the public suffix list, so there is no parent that both could use, except the account's own name, which would lock out today's passkeys. A domain of one's own would allow it later.
- **A session shared by both apps:** needs a cookie on a common parent or a hand-over of the token in a link. Signing in once in each app is simpler and safer.
- **Two feature libraries:** the sign-up, the demo, the session and half of the parts are shared. Two entries give the same download with less moving about.

## Consequences

- Each person of the team signs in once in the new app, and adds it to their home screen if they want its icon.
- Adding or removing someone from the team is noticed at the next page change (`VenueDesk.recheck`), as the team's app may stay open for days.
- A page that belongs to the other app needs `ADDRESS_IN(side, path)`, not a router link.
- A change to the library deploys both apps.
- `/staff` and `/lobby` stay in the players' app for as long as old links are around.
