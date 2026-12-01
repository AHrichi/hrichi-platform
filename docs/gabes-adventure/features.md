# Gabes Adventure: feature list

> Status: **Agreed by the owner** (priorities confirmed 2026-11-30) · The starting scope; there is no separate plan file.
> Priority: **Must** = needed to open with the app · **Later** = V1, after launch · **V2** = client side.
> "EN 15567-2" refers to the ropes-course operation standard; the clauses named are the ones visible in its free preview (see [the review](architecture-review.md), §2).

Everything the venue might want to change (activities, prices, hours, checklists, thresholds, texts) is edited in the admin panel, not in code. That's the "runs without a developer" rule, and it applies to every feature below.

## 1. Foundation

| #   | Feature                                                                                                                 | Priority | Why we need it                                                                                                                               |
| --- | ----------------------------------------------------------------------------------------------------------------------- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **Staff accounts and email invites**                                                                                    | Must     | Each person signs in as themselves, so every check, scan and report says who did it.                                                         |
| 2   | **Roles and permissions, edited in the admin panel**                                                                    | Must     | The venue decides who may open the zipline or refund a ticket, without a developer. A locked owner role means nobody can lock everyone out.  |
| 3   | **Staff qualifications with expiry dates** (zipline operator, rescuer, archery instructor, first aid; built 2026-11-30) | Must     | EN 15567-2 §4.3 asks the operator to prove instructor competence with records. The app can then refuse to put someone unqualified on a post. |
| 4   | **Installable app that works offline**                                                                                  | Must     | Signal at the park can't be trusted. Checks, reports and (in V2) ticket scans must keep working and sync later.                              |
| 5   | **Arabic (right to left), French, English**                                                                             | Must     | Staff and visitors use different languages. Arabic needs a mirrored layout, not just translated words.                                       |
| 6   | **Admin panel** for activities, prices, opening hours, checklists, limits and texts (built 2026-12-01)                  | Must     | The owner changes the park's setup without a developer.                                                                                      |

## 2. Safety and daily operations

| #   | Feature                                                                                                                                                                                                                                          | Priority | Why we need it                                                                                                                                                                                         |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 7   | **Opening and closing checklists** per activity, editable (built 2026-11-30)                                                                                                                                                                     | Must     | EN 15567-2 §4.2 a asks for a logbook of daily operation sheets, with faults found at opening and closing, kept for three years. On paper these get lost; in the app they're searchable.                |
| 8   | **Activity status board**: open, paused or closed, with the reason                                                                                                                                                                               | Must     | One screen where everyone sees what may run right now. A failed check closes the activity until someone with the right permission clears it.                                                           |
| 9   | **Incident and fault reports, with photos** (built 2026-11-30)                                                                                                                                                                                   | Must     | EN 15567-2 §4.2 b asks for accident report sheets. Photos and timestamps help with insurers and with fixing the cause.                                                                                 |
| 10  | **Equipment and PPE register** (harnesses, trolleys, lanyards, helmets, bows, arrows, climbing ropes) with inspection history and retirement dates (built 2026-11-30)                                                                            | Must     | EN 15567-2 §4.2 c asks for a PPE inspection register, and its Annex B covers PPE control. Gear past its life must leave service on time.                                                               |
| 11  | **Inspection and maintenance planner** with reminders: routine checks, operational inspections, the yearly inspection by an inspection body (built 2026-11-30)                                                                                   | Must     | EN 15567-2 §10 names these inspection types and §4.1 d asks for a record of the yearly inspections. The owner enters the intervals from the standard and the inspector, so the app never invents them. |
| 12  | **Wind and weather go/no-go**: forecast for planning, plus the wind reading staff take at the tower; limits per activity set in admin (reading and go/no-go built 2026-11-30; limits edited on the Activities screen; forecast built 2026-12-01) | Must     | The zipline and archery depend on wind. The decision should rest on what's measured on site, with the forecast for planning the day.                                                                   |
| 13  | **Staff on duty per activity** (built 2026-11-30)                                                                                                                                                                                                | Must     | An activity shouldn't open without its required people (for example a zipline operator and a rescuer). EN 15567-2 §9 sets supervision levels, and §3.3 defines the rescuer.                            |
| 14  | **Safety and emergency plan, and rescue drill log** (built 2026-11-30)                                                                                                                                                                           | Must     | EN 15567-2 §11 asks for a safety and emergency plan. Drills that are logged are drills that happen.                                                                                                    |
| 15  | **Zipline record**: rope datasheet, pre-tension readings, rider weight limits, planning calculator labelled "not a design check"                                                                                                                 | Later    | Tracks drift in the line between inspections. The engineer and the certified inspector still verify the real line.                                                                                     |
| 16  | **Ride counts** per activity and day (built 2026-12-01)                                                                                                                                                                                          | Later    | Trolleys, brakes and ropes wear with use. Counts also show which activities earn their place.                                                                                                          |
| 17  | **Push notifications for staff**: activity closed, inspection due, incident filed                                                                                                                                                                | Later    | Staff hear about it without opening the app. On iPhone this needs the app added to the Home Screen.                                                                                                    |

## 3. Business

| #   | Feature                                                                                                  | Priority | Why we need it                                                                                                   |
| --- | -------------------------------------------------------------------------------------------------------- | -------- | ---------------------------------------------------------------------------------------------------------------- |
| 18  | **Movie nights**: film, date, capacity, door count, screening licence noted (built 2026-11-30)           | Must     | The team runs screenings before online tickets exist. Showing a film to the public needs the right to screen it. |
| 19  | **Walk-in sales and end-of-day takings** per activity                                                    | Later    | The owner sees money per activity without a spreadsheet.                                                         |
| 20  | **Dashboard**: visitors, takings, incidents, overdue inspections (built 2026-12-01; takings wait for 19) | Later    | The owner can make decisions from facts, at a glance.                                                            |

## 4. Keeping it running

| #   | Feature                                                                                                 | Priority | Why we need it                                                                                       |
| --- | ------------------------------------------------------------------------------------------------------- | -------- | ---------------------------------------------------------------------------------------------------- |
| 21  | **Nightly encrypted backups, with a monthly restore test**                                              | Must     | Supabase's free plan keeps no backups. Without this, one mistake or outage loses the park's records. |
| 22  | **System health page**: last backup, storage used against free limits, sync failures (built 2026-11-30) | Must     | The venue's team can see that something is wrong before it hurts, without a developer.               |
| 23  | **Audit log**: who changed what, and when (built 2026-12-01)                                            | Must     | Needed after an incident, for the insurer, and when a setting changes and nobody remembers why.      |
| 24  | **Error tracking** (built 2026-12-01)                                                                   | Must     | Errors on a staff phone reach us instead of being lost.                                              |

## 5. V2: the client side

| #   | Feature                                                                             | Why we need it                                                                                                                                                                                                |
| --- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 25  | **Public website**: activities, prices, hours, photos, location, in three languages | Visitors find the park and trust it before coming. Content comes from the admin panel.                                                                                                                        |
| 26  | **Online booking** with time slots and capacity per activity                        | Fewer queues, no overbooking. Each activity has its own limit (riders per hour on the zipline, lanes at archery).                                                                                             |
| 27  | **Movie tickets** with capacity and QR codes                                        | Sell screenings ahead and know the numbers in advance.                                                                                                                                                        |
| 28  | **QR ticket scanning at the gate, offline**                                         | Fast entry, and a ticket can't be used twice. The first scan the server receives wins, and conflicts go to a supervisor.                                                                                      |
| 29  | **Digital waivers and health declarations**, with a guardian's signature for minors | Collected before arrival, not at the desk. Weight, height and age limits are checked against the activity's rules.                                                                                            |
| 30  | **Safety briefing to read or watch before the visit**                               | EN 15567-2 §5 and §6 ask that participants get the activity's description, rules and limits, and safety instructions before starting. It also saves time on site; the on-site briefing and assessment remain. |
| 31  | **Payments** through a Tunisian payment gateway, plus pay on site; refunds          | Visitors pay when they book, which cuts no-shows. Paying on site stays for those without a card.                                                                                                              |
| 32  | **Reminders and weather cancellations**: email or message, one-tap rebooking        | Wind closes the zipline. Visitors should hear early and rebook easily.                                                                                                                                        |
| 33  | **Groups, schools, birthdays; vouchers and gift cards**                             | Groups fill weekdays; vouchers bring in money ahead of the visit.                                                                                                                                             |
| 34  | **Privacy tools**: consent records, data export and deletion, retention rules       | Tunisia's personal data law requires a declaration to the INPDP and express consent. These tools let the venue follow it.                                                                                     |
| 35  | **Protection on public forms** (bot check, rate limits)                             | Stops spam bookings and abuse without bothering real visitors.                                                                                                                                                |

## 6. Left out on purpose

| Not doing                                  | Why                                                                                              |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| App Store / Play Store apps                | An installable web app covers it at $0, with one codebase.                                       |
| Handling card numbers ourselves            | The payment gateway does it. Keeping card data out of our systems is safer and simpler.          |
| An engineering design tool for the zipline | The calculator is for planning only. Design and sign-off belong to an engineer and an inspector. |

## 7. Questions this list raises

1. Which activities need staff on duty, and how many of each role (feature 13)?
2. Does the venue sell walk-in tickets or take cash today, and how is it recorded (feature 19)?
3. Which payment gateway, and does the venue already have a merchant account (feature 31)?
4. How do visitors book now (phone, WhatsApp, Facebook)? Reminders should go where they already are (feature 32).

### Answers (2026-11-30)

1. **Zipline crew:** the zipline opens only with an operator at the tower, an operator at the palm, a trained rescuer and a first-aider on duty (feature 13). **Still open:** can one person hold two of these roles (for example the palm operator who is also the rescuer)? The other activities get their rules in the admin panel later.
2. **Takings:** cash at the desk, with nothing else recorded today. Feature 19 replaces a paper or memory-based count.
3. **Payments:** decided later. V2 starts with booking and paying on site (feature 31).
4. **Booking channels:** phone, WhatsApp, Facebook and Instagram. V2 lets staff enter phone and message bookings into the same calendar, and reminders go out on WhatsApp. **To check when V2 starts:** automated WhatsApp messages through Meta's business platform are charged. The free fallback is a prepared message that staff send with one tap.
