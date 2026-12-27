# ADR-0069: BARQ: the team's areas, a demo with no account, and the gear

- Status: Accepted (first design of the gear; nothing built on a table yet)
- Date: 2026-12-27
- Builds on: [ADR-0033](0033-barq-laser-tag.md) (BARQ), [ADR-0039](0039-gabes-app-areas.md) and [ADR-0040](0040-gabes-guides-hub.md) (areas and guides in Gabes Adventure), [ADR-0014](0014-orbit-lab.md) (three is shared)

## Context

The proof of concept covered the players and one long page for the staff. The owner asked to finish the app, to manage it the way Gabes Adventure is managed, to have demos to understand it, to see how the hardware is made and connected, and to be able to design the 3D parts with Blender and Claude.

## Decision

### 1. Five areas for the team

`/staff` has five tabs, by what someone came to do: **Today** (what needs someone now), **Counter**, **Workshop** (how the gear works), **Guides** and **Venue** (opening list, hours, prices, arena, kits, team). Every page has one line under its title and a "?" with three steps. `team-map.ts` is the single list of pages. The Workshop and the Guides are open to everyone; the rest is for the venue's team, and the server checks that, not the page.

### 2. A demo that is the real app

`/demo` runs the real service in the page, over the in-memory store, with made-up people. Its history is played through real calls, so it obeys the real rules. Nothing is sent or stored. **Show me around** walks through either side; the tour never starts by itself and never presses anything.

### 3. The gear

| Piece                       | Choice                                                                                                                                              |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Board, in all three devices | ESP32-S3 dev board: its RMT unit makes and reads the infrared light by itself, and it has radio and USB                                             |
| The shot                    | 940 nm light at 38 kHz: one long flash, then 16 bits (kit 7, weapon 3, shot number 2, check 4). Between 22 and 31 ms, inside the receiver's limits  |
| Who fired, and who is hit   | Light says who fired; the **vest** hears it and reports by radio (ESP-NOW). A blaster never decides a hit                                           |
| Gateway                     | One board on the counter's computer by USB. The app talks to it with Web Serial, in Chrome or Edge on a computer                                    |
| Referee                     | **The app**, in `LiveReferee`: lives, teams, shields, ammunition. The gear only reports and obeys, so rules change without loading the boards again |
| Safety                      | The app repeats "match on" every 1.5 s. Without it the gear stops firing                                                                            |
| One truth for the numbers   | `barq_shared.h` holds pins and timings. The firmware includes it and the app's tests read it                                                        |
| Trying without gear         | Pretend gear sends the same lines through the same code. A match can come from the simulator, pretend gear or real gear                             |

Real gear doesn't know where players are: such games have no map and no distance.

### 4. The shell, Blender and Claude

The shell is a function of ten sizes and a colour (`shell.ts`). The app draws it, checks it (does the battery fit, does it print, does it still look like a toy) and writes three things: an STL for each part, `barq-shell.json`, and `barq_shell.py`, which rebuilds the same parts in Blender as closed bodies. From there Claude can change the scene through Blender's own connector, and the app opens the GLB that comes back. The app itself never calls an AI for this and needs no key.

The shape is a rule, not a style: bright colours only, tall for its length, held like a game controller. It must never be taken for a real weapon.

## Alternatives

| Option                                      | Why not                                                                                                         |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Buy a finished laser tag system             | Closed: no badge, no statistics of our own. It stays the fallback if the toy-weapon rules block building        |
| Wi-Fi from every vest to the venue's router | One more thing to fail in a match, and slower to join. ESP-NOW needs no router                                  |
| Bluetooth to a phone per player             | Phones break, run out and differ. Players would need one to play                                                |
| The blaster decides who is hit              | It can't know: it only sends light                                                                              |
| Ask an AI for models inside the app         | A paid key, a server, and a model nobody can edit by hand. Blender with Claude gives a file that can be changed |
| CAD in the browser                          | Heavy, and it can't match Blender. Ten sizes cover what changes between two tries                               |

## Consequences

- Migration `0008_venue_admin.sql` (hours and prices, opening list) goes with the Worker's deploy.
- **Nobody has built this gear.** GitHub compiles the programs, tests the protocol and builds the shell in Blender. Range, light strength, battery life and heat need a first kit on a table, then a range test in the real arena.
- Web Serial isn't in Safari or Firefox. The counter needs Chrome or Edge; players' phones don't care.
- The team's pages are in English only for now. French and Arabic readers see them in English, marked as English; adding a language is adding its files in `team/i18n/`.
- The legal questions of ADR-0033 come first in the opening list: minors' data (law 2004-63) and the toy-weapon ban. A written answer is needed **before** building or importing blasters.
