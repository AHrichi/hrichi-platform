# ADR-0043: Gabes Adventure, an open day, countdowns and bundles on the public website

- **Status:** Accepted
- **Date:** 2026-12-21
- **Milestone:** M2
- **Builds on:** [ADR-0041](0041-gabes-public-site.md), [ADR-0042](0042-gabes-site-design-engine.md)

## Context

The owner asked for "new offers and bundles", "an open day for all people to come", and "some sort of countdown for new things in the park".

They picked a free day with sign-up. Entry is free or at a special price. Visitors give a name, a phone and how many they are, up to a limit the owner sets. They get a reference, and the site shows a banner and a countdown.

The limits from ADR-0041 still hold:

- It costs nothing.
- The content is one JSON document, saved as a draft and published whole.
- Visitors reach the database only through `security definer` functions, with the publishable key.

## Decision

### What the owner edits

These live in the content document (`promos.ts`), edited in a new website tab, "Open day and coming soon":

- **`openDay`:** a switch, the day, the hours, a title and a text in three languages, the entry (`free` or `special` with a price), the places for everyone (`limit`), the people per sign-up (`perSignup`), a photo, and a banner switch.
- **`countdowns`:** up to six, each with a title, a text, a moment (`YYYY-MM-DDTHH:MM`, Tunis time), a photo, and a shown switch.
- **Offers:** a price, a price before, a price note ("per person") and a last day (`OfferDeal`). An offer with activities and a price is a bundle. The saving shows as "-18 %". After its last day the offer leaves the cards and menus; its page stays and says it has ended.

Times are Tunis time (UTC+1 all year): `${day}T${time}:00+01:00`.

### On the site

- **Two new built-in sections**, which the page builder orders like the others:
  - `openday`, under the top, shown only while the open day is on and still to come or happening;
  - `soon`, after the offers, with the countdowns, soonest first, until a day after each moment.
- **The banner:** when the banner switch is on, one line with the countdown at the top of every page replaces the owner's banner line.
- **A sign-up page:** `/fr/portes-ouvertes`, `/en/open-day`. It is prerendered, and `noindex` while there is no open day.
- **The check page** answers open-day references too, as "Open day". A sign-up counts as confirmed.
- **`gs-countdown`** ticks only in the browser, after the page is up. The prerendered HTML shows the date beside it, so no stale number is cached. Screen readers get one sentence.

### On the server

Migration `20261223120000_open_day.sql`:

- **Table `open_day_signup`:** reference, day, name, phone, people (1–20), language, and status (signed, came, cancelled). Row-level security gives it to `bookings.manage`.
- **`public.sign_up_open_day(name, phone, people, lang)`:**
  - It reads the published open day. It refuses when the day is off or past, a phone signs up twice for the day, or the places are full.
  - An advisory lock keeps the limit with sign-ups at the same moment.
  - It caps sign-ups at 3000 a day.
  - Its reference is unique across requests and sign-ups.
- **`request_status`** answers open-day references.
- **`public_site()`** adds `openDayTaken`, the places taken, so the site can say how many are left.

### In the team app

- **Requests and tickets:** a new "Open day" tab lists the sign-ups by day, with the places taken against the limit, a WhatsApp reply or a call, and came, cancel and restore buttons.

## Consequences

- The owner runs an open day and announces new things without help. The limit holds on the server, not only in the page.
- The places shown can be up to a visit old: the server refuses a sign-up past the limit, and the page says so.
- The site's banner and countdowns change with time, after the build. Each page reads the time in the browser, so an ended offer or a passed open day goes away without a rebuild.
- One open day at a time. A second needs the first switched off; its sign-ups stay, by day.
