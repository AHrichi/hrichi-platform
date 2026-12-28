# ADR-0070: BARQ: a movable arena, evenings, and an app that opens one step at a time

- Status: Accepted (software only; nobody has built the arena or a kit yet)
- Date: 2026-12-28
- Builds on: [ADR-0033](0033-barq-laser-tag.md) (BARQ), [ADR-0069](0069-lasertag-gear-and-team-areas.md) (the team's areas and the gear), [ADR-0049](0049-gabes-notifications.md) (phone notifications in Gabes Adventure)

## Context

The first plan was a building. The owner now wants to start with an arena that can be put up and taken away, like a circus: cheaper than renting, good enough for a first evening, improved as it goes. The order is demo evenings with people they know, then **one** tournament, then the rest. Players should learn the game a piece at a time, and have the app on their phone so that they hear about the next evening.

So the app has to help someone who has never built an arena: draw it, see whether it is sensible, watch a game in it, deal with the sun, know what to buy, and know what comes next.

## Decision

### 1. An Arena area for the team

`/staff` has a sixth tab, **Arena**. It is open to everyone, like the Workshop: a drawing stays on the device, and the venue's team can save it for all.

| Page               | What it does                                                                                                                                                                                                                                          |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Draw the arena** | Walls of 2 m, towers and low cover on a one-metre grid, two bases, ways out. Five ready-made arenas, "Fill it for me", both sides kept equal, undo, and the same drawing in 3D                                                                        |
| **Checks**         | Twelve questions beside the drawing: how many people, space for each, two ways out far apart, how far to the nearest, gaps to squeeze through, bases that can be shot from afar. At most 50 people inside, the smallest class of the fire-safety code |
| **Game simulator** | The counter's computer players, in two teams with a number, a blaster and a way to play. One game to watch, or twenty in a row that say whether a side is better, where everyone goes and where nobody does                                           |
| **Sun and shade**  | How far a shot still counts at a given hour under a given roof, and the ways to keep the sun out, cheapest first. Playing after sunset costs nothing                                                                                                  |
| **What to buy**    | Quantities for this drawing, and the weights that hold it in the wind. The owner types the prices; they stay on their device                                                                                                                          |
| **Themes**         | Circus, neon, space, jungle: a layout, cheap things to dress it with, and a look for the players' app                                                                                                                                                 |

**A match carries the drawing it was played in.** An old game keeps its walls, and its heat map, after the arena has moved.

### 2. The numbers help to draw; they don't let anyone in

The checks come from a reading of the fire-safety code and, for tents, of the French rules. The light comes from a receiver's data sheet. Each page says so: the range test in the real arena and a professional's paper have the last word.

### 3. From start to finish

`/staff/way` lists every step in six phases: the answers to get first, two kits, an evening with friends, one tournament, a season, what next. Each step belongs to the papers, the arena, the gear, the app or the events, and opens the page or the guide that does it. What the app can see, it ticks by itself; the rest a manager ticks. **The papers come first**, because they can stop everything.

### 4. The app opens one step at a time

A manager opens the players' features in this order: games and stats, then heat map and leaderboard, then friends and clans, then progress, then booking. A closed feature is hidden, and an old link to it says "Not open yet". Nothing is lost meanwhile: every game counts from the first day.

Until a manager chooses, everything is open, as it was. So this changes nothing on the live site by itself.

### 5. Evenings and their news

An event is a demo evening, an open evening or a tournament. It is a **draft** only the team sees, then **announced**, and can be **cancelled** with a reason. Players say "I'm coming", which keeps a place.

- **Following is a choice.** Only who asks hears about new events, and can stop. Minors can't follow: a parent does. An event sends at most eight pieces of news.
- **The inbox first, phones second.** Every piece of news is written to the inbox at once. A phone rings only if its owner turned that on.
- **Web Push, by our own Worker.** No service to pay and no account elsewhere. The sender is shared code (`libs/shared/push-sender`). A Worker on the free plan can do little per request, so it wakes eight phones a call and the manager's page asks again until everyone was tried.
- The Worker only sends to the browsers' own push services, whatever address a request claims to be a phone. A phone that is gone is forgotten.
- **A change wakes a sleeping phone, a new date waits for it.** Messages and cancellations go to people who said they are coming, so they are sent as urgent. A cancellation has a cross before the event's name: it needs no translation, whatever the manager wrote.

### 6. One tournament

A tournament is one small document inside its event: a league, groups then finals, or a knockout, for 3 to 16 teams. Only the names, the draw, the length of a game and the scores are stored. The timetable, the table and who plays next follow from them, so a corrected score corrects everything after it. Players follow it on the event's page.

### 7. Looks

Four new looks in the design tokens, `circus`, `neon`, `space` and `jungle`, change the accent and the focus ring only, in light and dark. An event's theme wins on its day, then the one the manager chose, then the calendar's (ADR-0033).

### 8. A kit counts once someone says it is built

The first venue came with twelve kits marked "ready", which nobody had built. A kit now has a state before that, **Not built yet**, and the counter opens no session without a ready kit. Kits someone already handed out or marked stay as they were.

## Alternatives

| Option                                      | Why not                                                                                                                                               |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Start with a building                       | A rent to pay before anyone has played. It stays the plan for later                                                                                   |
| A general floor-plan or CAD tool            | More to learn, and it knows nothing of blasters, bases, ways out or cloth                                                                             |
| Send the simulator's games to the server    | The free plan's few milliseconds. A phone plays twenty games in slices of 12 ms and stays usable                                                      |
| A notification service, SMS or a chat group | A price, another company with the players' numbers, or both. The shared link still works on WhatsApp                                                  |
| Open every feature on the first evening     | Too much at once. The owner wants people to know the game before the clans                                                                            |
| Store each tournament game as a row         | Up to 130 rows to keep in step with the draw. One document is read and saved at once, with a revision number so that two people can't undo each other |
| Ask players for their phone number          | Nothing here needs it                                                                                                                                 |

## Consequences

- Migrations `0009_movable_arena.sql` and `0010_kits_to_build.sql` go with the Worker's deploy. The second marks the live venue's untouched kits "Not built yet".
- **Phones ring only after the owner runs `tools/scripts/lasertag-push.mjs` once.** It makes the key pair and gives it to the Worker; nobody sees the private key. Until then news waits in the inbox, and the manager's Events page says so.
- An iPhone receives notifications only from an app on its Home Screen (iOS 16.4 or later). The home page explains how.
- **The new words are in English only**, for players too, and marked as English for screen readers. French and Arabic readers see them among their own language's pages. A person should supply the translations: the players' are in `i18n/evening-words.ts`.
- The arena, the wind weights and the light are sums on paper. **Before the public comes in, a professional must approve the structure, the wind and the fire safety.** The legal questions of ADR-0033 are unchanged: minors' data and the toy-weapon ban.
- The app holds no price, cost or business figure of its own. The sums for an evening run on numbers the owner types, on their device.
