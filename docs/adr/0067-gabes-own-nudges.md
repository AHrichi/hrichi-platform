# ADR-0067: Gabès Adventure: nudges in the team's own words

- Status: Accepted
- Date: 2026-12-26
- Builds on: [ADR-0066](0066-gabes-teammates.md) (nudges and the team map)

## Context

ADR-0066 gave everyone five nudges, chosen and not typed, so that each person reads them in their own language and nothing becomes a chat. The owner then asked for more: "make the nudge text dynamic like they can create their own nudge list like come to the park or emergency meeting".

## Decision

1. The five stay, first and in three languages. **Under them, a list of the person's own words**, sent with the same one tap.
2. **Each person writes their own list.** Whoever holds `staff.manage` (the owner) can also add words **for the whole team**; everyone can send those, and only `staff.manage` or who wrote them takes them off.
3. **They are written once and sent from the list**, not typed for one message: a list is what was asked for, and it keeps a nudge from becoming a conversation. Writing one while nudging is a tap away.
4. They arrive **as written**, in one language, up to 80 characters on one line. An emoji at the start is their picture; without one it is 💬.
5. Twenty a person. The same words again change only who they are for.
6. **What was said stays with the nudge**: `private.nudge.words` is a copy, so changing a list changes nothing that was sent.
7. The answers, the limits (one every 30 seconds to someone, 40 an hour), the notification and the week they are kept are ADR-0066's.

## Alternatives

| Option                          | Why not                                                                                            |
| ------------------------------- | -------------------------------------------------------------------------------------------------- |
| A free message box              | It becomes a chat, on locked screens. The list does what was asked, and is quicker with gloves on. |
| One shared list, open to all    | Anyone could fill everyone's dialog. The team's list is the owner's; the rest is one's own.        |
| Words in three languages each   | Three boxes to say "Lunch is ready". The five cover who reads another language.                    |
| Translating them with a service | A paid or limited service, and staff messages sent outside the park's systems.                     |

## Consequences

- A private word now shows on a colleague's locked phone if someone writes it: the owner should say what nudges are for.
- `my_nudges()` was dropped and made again to give the words; an app from before shows such a nudge without its text until it updates.
- The `notices` function must be deployed **before** the migration: the old one says "hello" for a nudge in own words.
