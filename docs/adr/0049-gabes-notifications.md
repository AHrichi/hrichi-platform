# ADR-0049: Gabès Adventure: notifications when someone books

- Status: Accepted
- Date: 2026-12-22
- Builds on: [ADR-0035](0035-gabes-adventure.md) (feature 17), [ADR-0041](0041-gabes-public-site.md), [ADR-0048](0048-gabes-form-protection.md)

## Context

Visitors ask for a visit, book cinema seats and sign up for the open day on the website. The team only saw them by opening the app and looking. The owner asked for a notification when a new reservation or movie booking comes in. It must cost nothing (free plans only), and the park's staff must be able to set it up themselves.

## Decision

**Web Push, sent by a Supabase function that the database nudges.**

1. A trigger on `reservation_request`, `cinema_booking` (online ones only) and `open_day_signup` writes a row in `private.push_notice` and calls the `notices` function through `pg_net`, which sends after the booking is committed.
2. `notices` claims the waiting rows, encrypts one message per device (RFC 8291, signed with VAPID, RFC 8292), sends it to the phone's push service and reports back. Devices whose push service answers 404 or 410 are forgotten.
3. The team app's **Notifications** page (`/notifications`, `bookings.manage`) turns them on for a device, chooses what it hears about, sends a test and lists the person's other devices. The Requests page offers it in one tap.

**A booking never waits for a notification and never fails because of one.** Errors in the trigger are swallowed; what couldn't be sent goes with the next nudge, at most three times and within 12 hours.

**No secret for anyone to copy.** The function makes the signing keys the first time a phone asks and keeps them in the private schema, with the token that proves a nudge comes from the database. The API can't reach either. They are not in the backup (it holds `public` and `auth`): after a restore new keys are made, and each phone subscribes again the next day it opens the app (`TeamNotifications.keep`).

**Who is told is decided when it is sent**, from the person's current role: someone let go hears nothing more. Signing out stops the notifications on that device.

**The visitor's name and number are never in a notification.** It shows on a locked screen, so it says what was booked, for how many and when. The rest is one tap away.

**The device's address must be a browser's push service** (Google, Mozilla, Apple, Microsoft), checked by the database, so the function can't be made to call anything else.

## Alternatives

| Option                                  | Why not                                                                                               |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| WhatsApp or SMS messages                | Meta's business messages and SMS are charged.                                                         |
| Email                                   | Needs a mail service and a domain, and nobody at the park watches email.                              |
| The Learning Worker's push relay        | It is another product's, stores devices in its own KV, and would need the park's rights copied to it. |
| Asking the server every minute          | Only works with the app open, which is the problem.                                                   |
| A Supabase database webhook (dashboard) | The same `pg_net` call, but set by hand in the dashboard and lost in a restore.                       |
| Firebase Cloud Messaging's own library  | An account and a config to keep, for what the browser already does.                                   |

## Limits

- **iPhone and iPad:** only for the app added to the Home Screen (iOS 16.4 or later). The page explains how.
- **Push is best effort.** A phone that is off gets it when it is back, within 6 hours. The Requests page stays the record.
- A browser can drop a subscription by itself. The app notices when it opens and offers to turn it on again.
- The function runs once per booking: far below the free plan's 500,000 calls a month.
