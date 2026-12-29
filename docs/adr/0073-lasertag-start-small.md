# ADR-0073: BARQ: start small, at a partner's place, and earn each step

- Status: Accepted (software only; nobody has built a kit yet)
- Date: 2026-12-29
- Changes: [ADR-0070](0070-lasertag-movable-arena.md), sections 3 and 4 (the order of the project's steps and of the app's features)

## Context

ADR-0070 began with a movable arena: cheaper than a building, still more than there is to spend today. The owner now wants to begin with **the gear alone**. A prototype first, then evenings with friends at a place that somebody lends (an entertainment park, a sports club), then paid ones, and the arena once the evenings have shown that people want to play. The app should follow: a few simple games first, everything else later, one thing at a time.

Two facts about the gear decide the order as much as the money does:

- **Real gear doesn't know where a player is.** Only the computer's games write positions, so a heat map of a real evening is empty. It needs beacons on walls, which don't exist yet, and a borrowed place has no walls of ours.
- The first evenings have six kits at most, and people who have never played. Two games and one blaster are enough to explain.

## Decision

### 1. Seven stages, the arena sixth

"From start to finish" goes: one kit on a table, two kits, evenings with friends, first paid evenings, one fixed evening and one tournament, the movable arena, a company. Each stage says what shows that it is finished, and costs more than the one before.

- **The law comes in two parts.** Asking a lawyer is in the first stage, because answers take time and a test on a table looks like no weapon. The answer on toy blasters comes before a shell is printed, the one on players under 18 before anyone pays.
- **Nothing of the arena is asked before people have paid to play:** no plan, no land, no cloth. A test keeps it so.
- "Four evenings done" now counts evenings with a price. Free ones say that friends are kind.
- **A step keeps its name in the database.** Ticks already given stay, whichever stage the step moved to. The names are checked by the code, not by the table, so there is no migration.

### 2. The app opens in seven steps

| Step                      | Opens                         |
| ------------------------- | ----------------------------- |
| Two games, their numbers  | Always there, with the events |
| Leaderboard               | `leaderboard`                 |
| More games and blasters   | `modes` (new)                 |
| Friends and clans         | `friends`, `clans`            |
| Levels, challenges, badge | `progress`                    |
| Heat map                  | `heatmap`                     |
| Booking                   | `booking`                     |

`modes` is the first feature that closes something for the team: until it opens, the counter offers Team match and Free-for-all, and everyone carries the same blaster. A theme that puts Infection first shows Team match instead. The server refuses nothing: a match that was played is saved, whatever its game. The arena's simulator keeps every game, because it is where the team tries things out.

A venue that never chose still has everything open.

### 3. The place's part of the ticket

"Does an evening pay?" asks what the place keeps of each ticket, in percent. A partner who lends the ground is usually paid that way, and it changes from how many players an evening pays for itself. As before, the numbers stay on the device and the app has none of its own.

## Alternatives

| Option                                        | Why not                                                                                             |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Two paths side by side, with or without arena | The manager would have to choose before knowing enough. The arena is a later stage of the same path |
| Leave the heat map second, as it was          | It would open empty on the first real evenings                                                      |
| Hide the arena's pages until its stage        | They cost nothing, work without gear, and are a good way to show the idea to a partner              |
| Enforce the open games on the server          | A match that was played would be lost because of a setting                                          |

## Consequences

- No migration. The live venue shows its first step only, so on the day this is deployed its counter goes from three games to two, and from five blasters to one.
- A venue that had opened "Heat map and leaderboard" keeps both. The page shows the leaderboard's step as reached.
- The new words are in English, like the rest of the team's app.
- Beacons are still to be designed. Until then "Heat map" stays closed, and its step says why.
