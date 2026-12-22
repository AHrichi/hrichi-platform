# ADR-0044: Gabes Adventure, a time to pay for movie bookings, and the owner's ticket design

- **Status:** Accepted
- **Date:** 2026-12-24
- **Milestone:** M2
- **Builds on:** [ADR-0041](0041-gabes-public-site.md), [ADR-0042](0042-gabes-site-design-engine.md)

## Context

The owner asked for two things for the movie nights:

- control over when a ticket is paid for, for example within 6 hours;
- a tool to design the ticket that is printed.

They chose:

- visitors pay at the park or by transfer, and the team marks the booking paid;
- one design, used both for the chair tickets printed at the park and for the ticket visitors open on the website.

Online card payment was ruled out because it costs a fee and needs a merchant account. The limits from ADR-0041 still hold:

- It costs nothing, so there is no scheduled job.
- The site's content is one document.
- Visitors reach the database only through `security definer` functions.

## Decision

### A time to pay (migration `20261224120000_ticket_payment.sql`)

- **On the night:** `screening.pay_within_hours` is null (no limit, paid at the gate) or 1 to 72 hours. It is set on the Website page, Cinéma tab, from a list (2 to 48 h).
- **On the booking:**
  - `pay_by = least(now() + hours, starts_at)`: never after the film starts.
  - `paid_at` is null until the team marks the booking paid.
  - Status `expired` is added.
- **Paid:**
  - A printed chair ticket is paid when it is printed.
  - A ticket used at the gate counts as paid there (the status trigger sets `paid_at`).
- **Lapsed** (`private.lapsed`) means booked, unpaid, and `pay_by` has passed.
  - `booked_people`, `taken_seats` and `get_ticket` (which then says `expired`) treat a lapsed booking as gone, so the site shows its chairs as free at once.
  - The chairs are actually freed lazily: `book_seats` and `print_chair_tickets` call `private.release_unpaid(night)` under the night's lock. That marks the night's lapsed bookings `expired`, and the trigger deletes their seats. No cron job is needed (free plan).
- **`set_booking_paid(booking, paid)`:** for `bookings.manage` only. It refuses a cancelled, expired or lapsed booking (`booking-expired`), so a chair that may already be sold again is never kept.
- **`paid_at`** can't be written directly: the column grant is unchanged.
- **The team's bookings list** shows "To pay by …" or "Paid", a "Mark paid" or "Not paid" button, and a WhatsApp reminder in the visitor's language. A lapsed booking reads "Expired".

### The ticket design (`ticket-design.ts`, content key `tickets`)

- **`TicketSettings`:** `{ payNote, design }`. It sits in the site's content document, so it is drafted and published with the rest; the database needed nothing for it.
- **The design:**
  - paper size: 58 or 80 mm receipt roll, A6, or card;
  - layout: one column, or a tear-off stub with the QR code;
  - lettering, edge, corners;
  - three `#rrggbb` colours;
  - an optional picture, as a band or faded behind;
  - 16 blocks, each with an order, visibility, size, alignment and accent;
  - three lines of the owner's own in three languages.
- **Unlike the site's sections, the owner picks real colours.** The checks hold the line instead (`ticketProblems`, which `contentProblems` reports as `bad-ticket`):
  - text against paper must reach WCAG 4.5:1;
  - an accent that is used must reach 3:1;
  - the QR code or the code must show;
  - the picture must be https, 10 to 60 % strong.
- **A receipt roll** prints black on white, in one column, with no picture, whatever the design says (`printedColors`, `printedLayout`).
- **The QR code** is always black on white, with its quiet zone.
- **Four ready-made designs** are the starting points: classic, night sky, receipt, festive. Applying one keeps the owner's lines.

### One component for paper and screen

`gs-ticket` (`@ah/products/gabes/site-ui`) draws a `TicketDesign` with a `TicketFace`, the words already in the reader's language.

- It is sized in millimetres for print and scales with container units on a screen.
- The same component is used by:
  - the website's ticket and booking pages, through `TicketCard`, which adds when to pay by and the owner's how-to-pay text;
  - the park's chair-ticket sheet: two A6 or two cards across an A4 sheet, or one ticket per roll;
  - the designer's preview, with a test print.

The designer is a new Website tab, "Tickets", with a live preview in each language. It uses the shared UI library's reorder list, select and segmented controls.

## Consequences

- The migration must be pushed to the hosted database before the apps deploy. The team app reads `pay_by`, `paid_at`, `lang` and `pay_within_hours`.
- Until a later booking or printing for that night, an expired booking's row still says `booked` in the table. Everything that reads it treats it as expired.
- A visitor who misses the time to pay books again. Nothing extends a time to pay, by design.
