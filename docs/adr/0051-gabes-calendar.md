# ADR-0051: Gabès Adventure: one calendar for everything planned

- **Status:** Accepted
- **Date:** 2026-12-23
- **Milestone:** M2
- **Builds on:** [ADR-0041](0041-gabes-public-site.md), [ADR-0043](0043-gabes-open-day-countdowns-bundles.md), [ADR-0050](0050-gabes-camping.md)

## Context

The owner asked for "a calendar to manage everything like movies reservation camping and other events", with the experience first and the interface right in every edge case.

Until now each kind had its own page: movie nights, requests, camps, the open day in the website's settings. Nobody could see that a school, a camp and a film fell on the same evening. A visit had a day and a part of the day, never an hour. A booking taken by phone had nowhere to go, nor did a concert, works on the zipline or a training day.

## Decision

### A place where they meet, not a new home for them

A film stays a `screening`, a camp a `camp`, a visit a `reservation_request`. The calendar reads them all, answers and moves them, and opens their own page for the rest. Copying them into one events table would leave two truths to keep in step.

Two things were missing and are new:

- **`park_event`**: the team's own (for visitors, a private party, works, for the team, other), all day or at an hour, up to 60 days, repeated weekly as separate events;
- **a booking the team writes down** (`add_team_booking`): the same row a visitor's request makes, confirmed at once, with `source = 'team'` and a phone that may be missing. Requests also gain `agreed_time`, which the visitor's check page and the WhatsApp reply then say.

### One call, by each person's rights

`park_calendar(from, to)` gives everything in a period, at most 155 days, in one answer: about one request a screen on a slow phone. It checks each kind's permission itself, so a person sees what their role opens and never a gap that says something is hidden. It also carries the opening hours, for the days the park is closed.

`move_planned(type, item, day, time)` moves a film, a camp or an event and keeps its length. It refuses a day that has passed, something that has begun, and something called off. When a film moves nearer, unpaid seats are due by its new start.

### Nothing is moved by accident

Dragging a bar on the month only opens the move form, with that day filled in. It says how many people have booked the old day, what else is on the new one and whether the park is closed. The app doesn't write to the visitors: it says who to tell, with WhatsApp ready. When nobody was expecting it, the move can be undone with one tap.

### The interface

- **Month, week or list.** The month has names on a wide screen and thin lines on a phone, with the chosen day's list beside or below it. A tap opens the item over the calendar, as a sheet from the bottom on a phone.
- **What waits for someone is at the top**: a booking to answer, a film with no licence, more people than places, visitors on a closed day.
- **The address holds the day, the view and what is open.** A link opens the same thing, and the phone's Back closes the sheet before it leaves the page.
- **Months stay in memory** and are read again when looked at. With no signal the calendar shows what it had and says from when; the days themselves are always drawn. A late answer never replaces a newer one.
- **The colours are the filters.** The row that explains them turns each kind off, and it is remembered.

The month (`ah-month-grid`) and the filters (`ah-filter-chips`) are in the design system, with stories. The grid is one tab stop with the arrow keys of a date picker, mirrored in Arabic. Bars are for the mouse only: a screen reader gets them from the day's name, and the day's list has every item as a button.

## Alternatives

| Option                                  | Why not                                                                                                      |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| A calendar library (FullCalendar, …)    | Its own look, 80 kB or more, weak right-to-left and keyboard support; the layout is about 100 lines          |
| Google Calendar as the calendar         | Visitors' names and phones on another service, a second place to change things, and each person needs access |
| One `event` table for every kind        | Two copies of a film or a camp to keep the same                                                              |
| A timeline by the hour in the week view | The park has a few things a day, most in the evening: hours of empty rows on a phone                         |
| Real recurring events                   | Exceptions, "this and all after" and moving a series, for a club that meets on Saturdays: copies are clearer |

## Limits

- **It needs a connection to change anything.** What was read stays on screen without one, until the app is closed.
- **The app tells no visitor that a day has moved.** The team does.
- **An agreed hour isn't a reservation of a course.** Two groups at 10:00 is for the team to see.
- **The open day is moved in the website's settings**, because its texts name the day.
- It doesn't sync with a phone's own calendar yet. A private feed (`.ics`) would be the way, and would need a secret address per person.
