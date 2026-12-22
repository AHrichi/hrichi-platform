# ADR-0050: Gabès Adventure: camping, from the website to the roll call

- **Status:** Accepted
- **Date:** 2026-12-22
- **Milestone:** M2
- **Builds on:** [ADR-0041](0041-gabes-public-site.md), [ADR-0048](0048-gabes-form-protection.md), [ADR-0049](0049-gabes-notifications.md)

## Context

The owner asked for camping as an activity, the camping site's settings in the admin, and "any feature that could help with organising camps".

The website already had words for camping (2026-12-21), but the park's published site was saved before them. It had no camping page, and two of its offers pointed at an activity that wasn't there.

A camp is unlike a visit or a movie night:

- people stay overnight, so the team must know who is there, at night and in the morning;
- it needs tents given out, food and kit counted for the people who come, someone awake, and a plan by the hour;
- some camps are open to anyone, others are one school's or company's own.

## Decision

### Two kinds of camp

`open` camps can go on the website and take bookings. `group` camps never appear there: a group asks on the booking form, which now asks how many nights when camping is chosen, and one tap on Requests makes the camp with the group in it.

### What visitors get

The camping activity's page shows the open camps (dates, price, places left), books one, and says what is included, what to bring, the rules and the hours. Nothing is paid online. The reference is followed on the same check page as the other bookings.

`public_site()` carries it all under `camping`, and only once the owner turns it on. It never carries the tents, the site's capacity, the wind limit or who comes. `book_camp()` is behind the same puzzle and connection limits as the other forms, and counts the places under a lock.

### What the team gets: `/camps` (`camps.manage`)

| Part                    | What it does                                                                                                                                                   |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The camping site        | Capacity, hours, prices, ages, wind limit, tents (several added at once), extras with prices, what the site has, what visitors read. A new camp starts from it |
| What is left to do      | On each camp's card and page: bookings to answer, groups without a tent, things to pack, checks, nobody on the team list                                       |
| People                  | Confirm, mark paid, answer on WhatsApp in the visitor's language with what to bring, write down whoever calls                                                  |
| Tents                   | "Place everyone": the biggest groups first, each in the smallest free tent that sleeps them. Changed by hand, with a word on what doesn't fit                  |
| Programme, team, checks | From a ready-made plan in three languages, or another camp's                                                                                                   |
| Packing and shopping    | Each line counts per person, tent or night, so the totals follow the bookings                                                                                  |
| Roll call               | Each group counted, who is missing by name, written down once with who counted and when                                                                        |
| The nights              | MET Norway's forecast from 18:00 to 09:00, with a warning above the owner's wind limit                                                                         |
| The camp sheet          | One print for a night with no signal: names with boxes for each evening and morning, tents, programme, team, kit and rules                                     |

### The plan is one document, and two people can edit it

The programme, supplies, team and checks are one JSON document per camp. `save_camp_plan()` takes it only over the version that was read. When someone else saved first, the phone reads their plan and does its own changes again on top: each change finds its line by id. With no signal, changes show, wait, and are sent when the connection is back. They wait in memory, so closing the app before then loses them: the page says "not saved yet" and the browser asks before closing.

A line on a list isn't worth a table and its policies: nothing else refers to one, and a camp has at most 150 of each.

### A roll call is evidence

`camp_roll_call` can only be added to. The database stamps who and when. After an accident it says who was there.

## Alternatives

| Option                                     | Why not                                                                                                                 |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| Camps as movie nights (`screening`)        | Seats, licences and door counts don't fit; nights, tents and children do not exist there                                |
| The camping settings in the site's content | They would wait for Publish, and the database needs them to price a booking                                             |
| A table per list                           | Four tables, their policies and their sync, for lines only one page reads                                               |
| Choosing a tent when booking               | Visitors don't know the tents; the team moves people around until the last day                                          |
| Asking for allergies on the public form    | Health data on a public form needs express consent under Tunisian law. The team asks on WhatsApp, and the check says so |

## Limits

- **No tent is reserved by the database.** Two groups in one tent is a warning, not an error: a family may want to share.
- **The camp page needs a connection** to load and to call the roll. The printed sheet is for the night without one.
- **The ready-made quantities are ordinary camping practice** (3 L of drinking water a person a night, and so on), not a rule. The checks remind the team of permits, insurance and parents' agreement; what the law asks of a camp with children is for the owner to confirm.
- Visitors' names are kept a year after the camp, once the owner turns the nightly job on.
