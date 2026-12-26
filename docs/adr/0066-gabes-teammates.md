# ADR-0066: Gabès Adventure: nudge a teammate, and the team on a map

- Status: Accepted; own words added by [ADR-0067](0067-gabes-own-nudges.md)
- Date: 2026-12-26
- Builds on: [ADR-0049](0049-gabes-notifications.md) (notifications), [ADR-0037](0037-gabes-build.md) (the plan and its map), [ADR-0039](0039-gabes-app-areas.md), [ADR-0055](0055-gabes-team-log-sign-ins-resources.md) (who is on now)

## Context

The owner asked for two things: to ping someone on the team with a notification, "like a poke or nudge", and a map with GPS "so we know each team member place". Both must be free, and work in the app the team already has: a web app installed on their phones.

Where someone is, minute by minute, is personal. The people followed are employees, who can't easily refuse, so the rules below are part of the feature and not a setting for later.

## Decision

One page, **Teammates** (`/today/teammates`), for everyone who works in the app.

### Nudges

1. Tap **Nudge** on someone, then one of five: hello, call me, come to me, where are you?, everything OK? They are chosen, not typed: each person reads it in their own phone's language, and nothing private lands on a locked screen.
2. It goes out as a notification (ADR-0049's function and queue, with one more topic, `nudges`, and one person instead of a right). In the app, a bar over whatever page is open shows it, with three answers: OK, on my way, not now. The answer goes back the same way.
3. If their notifications are off, the sender is told so, and the nudge waits in the app.
4. One nudge to the same person every 30 seconds, 40 an hour in all. A nudge is dropped after an hour if it couldn't be sent, and forgotten after a week.

Everyone may nudge everyone whose role has pages in the app; for the others, the list says they can't open it yet. Anyone may turn nudges off on their phone, like any topic.

### Places

1. **Off until the person turns it on**, on their own phone, for 1, 4 or 8 hours. It stops by itself. Nobody can turn it on for someone else; "Where are you?" only asks.
2. **Only the last place is kept**, one row a person, overwritten, and deleted on Stop, on signing out, and once the time is up (by the next phone that has the app open). No history, so no question of who may read it. The table is in the private schema: not in the API, the audit log or the backups.
3. **Who sees it is a right**, `team.locate`: the owner and the supervisors at first, and any role the owner gives it to. The page names them to whoever is about to share.
4. **While it is on, every page of the app says so**, with Stop beside it.
5. The map is the plan's: the same free tiles, the park's elements under the people, and "near the tower T2" in words, so the list says it without the map.

## The limit to know

**A web app can't read the GPS while it is closed or the phone is locked.** Neither Android nor iPhone allows it. The place is live while the app is on screen; after that the map shows the last place with its age, faded. It answers "where was Sami ten minutes ago", not "follow Sami all day". Following a locked phone needs a native app, its own review by the stores, and a permission phones ask about again and again.

## Alternatives

| Option                                | Why not                                                                                                                                                         |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Always on for staff, set by the owner | The phone asks its user anyway, and following employees without their choice is wrong and, under Tunisia's law on personal data (2004-63), a risk for the park. |
| Keep each person's track              | Not needed to find someone, and the most sensitive thing the app would hold.                                                                                    |
| A native app with background location | Weeks of work, two more builds to keep, and store reviews. Worth another look if the limit hurts.                                                               |
| WhatsApp's live location              | Free, works locked. But not on the park's plan, not by role, and it needs everyone's private number.                                                            |
| Supabase Realtime for the map         | The page asks every 15 seconds while it is open, which is enough for people on foot, with nothing to keep connected.                                            |
| Free text in a nudge                  | It becomes a chat, on locked screens, in a language the other may not read.                                                                                     |

## Consequences

- `save_push_device` takes any active member of the team now, for the topics they may hear about; the Notifications page is open to all.
- Phones with notifications on get nudges too from this version on; the switch is on the Notifications page.
- The `notices` function must be deployed **before** the migrations: the old one doesn't know the topic.
