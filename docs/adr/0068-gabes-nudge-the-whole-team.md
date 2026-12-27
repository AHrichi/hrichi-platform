# ADR-0068: Gabès Adventure: one nudge to the whole team

- Status: Accepted
- Date: 2026-12-27
- Builds on: [ADR-0066](0066-gabes-teammates.md) (nudges and the team map), [ADR-0067](0067-gabes-own-nudges.md) (the team's own words)

## Context

The owner wrote "Emergency meeting" as the kind of nudge the team needs. A nudge went to one person, so calling a meeting meant tapping each name. The owner said yes to a button that nudges everyone at once.

## Decision

1. **A button at the top of Teammates**, on a phone's first screen, opens the same dialog: the five, then the lists of words. One tap sends it. The dialog names who it goes to, and who has notifications off.
2. **Everyone on the team may use it**, like any nudge: whoever sees the emergency is the one who has to say it. If it is misused, `nudge_team()` is the one place to ask for a right.
3. It goes to every active colleague **whose role opens the app**, as the Nudge button beside a name does.
4. **It is one nudge a person, tied by `private.nudge.round`.** Each answers their own, in one tap, as before; nobody sees the others' answers but who sent it.
5. For who sent it, **it is one line in "Nudges today"**: how many answered, then the names under each answer, those on their way first and the silent ones last.
6. **Once a minute a person**, and it counts as one of their forty an hour. It ignores the thirty seconds between two nudges to the same person: a call to everyone must not leave out who was nudged a moment ago.
7. The locked phone and the bar say "to the whole team", so that nobody thinks it is only for them.

## Alternatives

| Option                                | Why not                                                                                                      |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| The app nudges each person in turn    | Stops half-way when the signal drops, and meets the limits meant for one person.                             |
| Only for who holds `staff.manage`     | The owner may not be the one on site when it matters.                                                        |
| One row for all, answers in a table   | A second kind of nudge to read, answer and forget. One row a person reuses everything there is.              |
| Asking "are you sure?" before it goes | A third tap in an emergency. The dialog's title and names say who it is for, and once a minute bounds slips. |

## Consequences

- Who sends it gets a notification for each answer.
- `my_nudges()` was dropped and made again to give the round, and its limit is fifty times someone nudged instead of fifty rows. An app from before shows a nudge to the team as one line a person until it updates.
- The database asks for one delivery for each twenty phones' owners, since `claim_notices()` hands out twenty at a time.
- The function and the migration can go in either order: the `notices` function from before only titles it "nudged you".
