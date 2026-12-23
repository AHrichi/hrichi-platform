# ADR-0052: Gabès Adventure: the team app, understood at first glance

- **Status:** Accepted
- **Date:** 2026-12-23
- **Milestone:** M2
- **Builds on:** [ADR-0039](0039-gabes-app-areas.md) (areas), [ADR-0047](0047-show-me-the-fix.md) (show me the fix), [ADR-0051](0051-gabes-calendar.md) (calendar)

## Context

The owner asked for the best practices of similar admin dashboards: less clicking and scrolling, tooltips, and above all "make sure that the user understand the page and how it works from the first glance". They approved a plan in five steps and left the names and the order to us.

Measured on the demo, on a phone, before this work:

- the pages used most (calendar, requests, movie nights, camping) were in the Menu, under the account; on a laptop they sat below the fold of the side menu;
- the how-to videos page was 33 screens long, the knots 14, the camping settings 9, the team 7;
- one film was spread over four pages: Movie nights, Website, Requests, Gate;
- nothing could be found by its name.

## Decision

### Areas by who or what they are for

**Today** is what needs someone now. **Visitors** (new) is everything about the people who come: calendar, requests, movie nights, gate, camping, website. **Site** is the building work, with the diary and the stock. **Guides** is how to do things, with the calculators, measuring and the weather. The Menu keeps the person's own: notifications, the team, language, look, sign-out.

"Visitors" rather than "Park": it says who the pages are about, and "the park" is also what is being built.

Pages that changed area **keep their address** (`/today/diary`, `/tools/calc`): links, printed codes and the notifications already on people's phones go on working. `/tools` leads to `/guides`.

Today opens with the people who wait, with Confirm, WhatsApp and Undo on the card. The number of those who wait is on the Visitors tab, on every page.

### A page says what it is in one line, and explains itself on demand

Each page has one line under its title (twelve words at most) and a **"?"** at the top that gives three steps and the page's tour and video. The words of all of them are in one file per language, so they can be read together, and a test holds them to their length.

An unclear word has a small ⓘ (`ah-hint`): it shows on hover or focus with a mouse, on tap on a phone, and never hides what one needs to act. Every button that is only an icon shows its name on hover (`ah-tips`), taken from its accessible name, so there is one text to keep.

### Lists start short, settings say what they hold

A folded section shows its summary ("80 places · 25 DT"), so most visits need no opening (`ah-fold-section [summary]`). A long list shows its first items, then "Show more" (`inParts`). Save stays in view while a form is open. The website's eleven tabs are in four groups. Rescue rules, which used to fill the first screen of the knots page, now open on every rescue knot itself, however someone got there.

### One page per film

`/screenings/:id` holds the film's facts, what visitors see, who booked and its tickets, with a list of what is left before the evening. Each line of that list opens the place where it is done. On the day, the way to the gate comes first. The list of nights, the calendar, Today and the website's cinema tab all lead there; each part exists once and is used where it is needed (the bookings also on Requests).

### Nothing typed is lost by leaving

A page with a Save button asks "Save before leaving?" when something isn't saved: save and leave, leave, or stay. It covers the website, a film and the camping settings, and the browser's own question covers closing the tab. This was needed before, and more so now that a film's words have their own page.

### One search

At the top of every page, or Ctrl+K: a name, a booking's code however it is typed, the end of a phone number, a film, a camp, a page or one of the website's tabs, a guide, a material, an element or a palm. It searches on the phone, over the same calls the pages make, so it can never show more than the person's rights allow and needs nothing new on the server. A booking found opens on its page with its card in view and glowing (`?find=<code>`).

### The rules are checked

The page-by-page browser tests now hold every page of the team app, on a phone, in French and Arabic, to this:

- at most 170 words before scrolling;
- something to do in the first screen;
- one main button in view (the same button on several cards counts once);
- seven screens at most;
- a bar with Save in it never scrolls away.

On every size of screen, and on the website too, boxes side by side start at the same height and are as high as each other (`ah-field-row`): as the page opens, with everything unfolded, and with the errors of a form sent empty.

A new page that breaks one fails the build.

## Consequences

- A page is an entry in `app-areas.ts`, its help in three languages and its tour step; `build-sync.spec` refuses one without the others.
- A page kept open while its address goes to another item (one film to another, from the search) must follow the address, not read it once.
- The search reads the bookings when it opens. With thousands of them it should become a call of its own on the server; today the pages read the same lists.
- Requests now names the films that are over (they showed an internal number) and folds them.

## Rejected

- **A dashboard of figures on Today.** The team acts on people who wait; the numbers they need are on the cards.
- **Tours that start by themselves.** People close them. The "?" waits until it is needed.
- **Moving the pages' addresses with their area.** It would break links for a tidier address bar.
- **A search on the server.** It would need a new migration and its own rights checks, for lists the app already reads.
