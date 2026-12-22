# ADR-0045: Gabes Adventure, movie tickets scanned at the gate, offline first

- **Status:** Accepted
- **Date:** 2026-12-25
- **Milestone:** M2
- **Builds on:** [ADR-0041](0041-gabes-public-site.md), [ADR-0044](0044-gabes-ticket-payment-and-design.md), the outbox of [ADR-0035](0035-gabes-adventure.md)

## Context

Feature 28 of the plan: fast entry at the cinema's door, and a ticket that can't be used twice, with no signal needed at the gate. Each ticket already carries a QR code: the ticket page's address, with its 8-character code (`…/fr/billet?code=K7M2QX9A`).

The limits:

- It costs nothing: no paid scanner app, no server of our own.
- The gate may have no signal, and two phones may work the same door.
- Staff phones are mostly Android; some are iPhones.

## Decision

### Who

A new permission, `tickets.scan` (its own migration, `20261225120000`), given to the owner, supervisor and operator roles. Looking at conflicts needs `bookings.manage`.

### The database (migration `20261225120100_ticket_scan.sql`)

- **`gate_night(screening)`:** the night's tickets for the gate phone: code, chairs, people, name, status, time to pay, paid, price, when used. No phone numbers. It frees lapsed bookings first (`private.release_unpaid`), so an unpaid ticket past its time shows as `expired`.
- **`record_ticket_scan(scan, code, screening, scanned_at, device, collected)`:** one ticket let in.
  - It is idempotent by the scan's id (made on the phone), so a resend gives the same answer.
  - It locks the night, then the booking. The first scan the server receives uses the ticket: status `used`, `used_at`, and `paid_at` if not set. It answers `admitted`.
  - A later scan of a used ticket is `duplicate`. A scan of a cancelled, expired or lapsed ticket is `refused`. Both are kept in `ticket_scan` for the bookings team; the phone has already let them in.
  - The scan time is the phone's, never after the server's clock; a scan more than 2 days old is refused.
- **`ticket_scan`:** every scan, its outcome, who and which phone, what was collected, and when a conflict was looked at.
- **`scan_conflicts()` and `resolve_scan_conflict(scan, note)`:** the duplicates and refused scans not looked at yet, each with the first scan that used the ticket.
- **Capacity:** `screening.ticket_entries` counts the people let in with a ticket. The door's rule (`private.door_count_allowed`) now adds them to the counts by hand, so nobody comes in by hand past the capacity. Only a scan changes the column (a trigger keeps it otherwise).

### The phone

- **Lists kept on the phone:** the Ticket gate page (`/gate`) lists today's and the next 7 days' nights and downloads each one's tickets into the phone database (Dexie version 6, table `gateNights`). Lists are dropped 36 hours after their night.
- **The verdict, with no signal** (`gateVerdict` in the domain): from the kept list and this phone's own scans.
  - Not a park ticket, not on tonight's list, cancelled, not paid in time, already used (here or by a phone the server heard from).
  - Otherwise let in. A paid ticket comes in at once. An unpaid one first shows what to collect, and the staff member taps "Collected, let in".
- **Scans wait on the phone** (`ScanOutbox`, in `CheckSync` with the other outboxes) and are sent when there is signal. Sent scans stay on the phone, so it still knows which tickets it let in.
- **With signal**, the night's page fetches the list again every minute and after each send, to see other phones' scans.
- **The camera** keeps reading, one ticket after the other; the same code held in front of it is read once.
  - Chrome on Android uses the browser's own QR reader (`BarcodeDetector`).
  - Elsewhere (iPhone, desktops) the page reads the frames with [jsQR](https://github.com/cozmo/jsQR) (Apache-2.0, no dependencies, no `eval`, so it fits the CSP). It is loaded only on those phones (46 kB compressed; the service worker keeps it, so it works offline), on frames scaled to 640 px, both ways round (a dark ticket design may print a light code).
  - With no camera, or the camera refused, the code printed under the QR code is typed.
- **Each phone has a name** (`phone-XXXX`, kept in the browser), so two phones at one gate can be told apart in a conflict.

## Consequences

- Entry is fast and works with no signal. The price is that two phones with no signal can both let the same ticket in. The server keeps the first, and the second shows up for the bookings team under "To look at".
- A ticket booked after the list was downloaded is "not on tonight's list" until the list is updated. The page says how old the list is.
- jsQR is a new dependency (`jsqr@1.4.0`, exact). It is CommonJS, so the team app lists it in `allowedCommonJsDependencies`.
- The demo park has three tickets for tonight's demo film: paid, unpaid (12 DT) and cancelled.
