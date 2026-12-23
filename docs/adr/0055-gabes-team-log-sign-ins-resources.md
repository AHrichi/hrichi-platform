# ADR-0055: Gabès Adventure: the action log, who is signed in, passwords, resources

- **Status:** Accepted
- **Date:** 2026-12-23
- **Milestone:** M2
- **Builds on:** [ADR-0035](0035-gabes-team-accounts.md) (team accounts), [ADR-0039](0039-gabes-app-areas.md) (areas)

## Context

The owner asked for "action logs section in the app and password management more effectively and see who is logged in too at the time", then "resources monitoring page like db and other possible things".

The server already had the log: `audit_log`, written by triggers on the team, the park's settings, the bookings and the plans (feature 23). Its old page, `/admin/audit`, and the server health page were part of the park version that this version hides. Nobody could see who was signed in, sign a lost phone out, or tell whether a person still used the password the owner handed over.

## Decision

All of it is in the person's own part of the menu, after Team, and only for those with `staff.manage` (the owner).

### Action log (`/team/log`)

- One line per change, in words: "Yassine B. marked paid: Ticket · Gharbi". Newest first, under a heading per day, with the details (before → after) folded under it.
- Filters: a person (or the system), four kinds (team and access, visitors and bookings, films, camps and events, park setup) and a period (today, 7 days, 30 days, all). Team links each person to their own lines (`?who=`).
- The kinds come from the table names (`LOG_AREAS` in the domain). A table the log does not know shows as "park setup", so a new trigger is never lost.

### Who is signed in

- While the app is open and in front, it says "I am here" every two minutes (`i_am_here`, one row per person in `private.staff_seen`, with the kind of device: "Chrome 131 · Android"). Nothing about the page or the place. "On now" means seen in the last five minutes.
- `team_sessions()` gives the owner each person's signed-in devices from `auth.sessions`, when each was last used, the last sign-in, and the password's state. A device unused for 30 days is marked.
- `sign_out_staff(person, device?)` removes one device or all. Anyone may sign out their own other devices; signing out someone else needs `staff.manage`. **The access token of a removed device works until it expires (up to an hour)**: the page says so, and says that deactivating a person stops them at once.

### Passwords

- Everyone changes their own from the menu (`/account/password`), typing the current one first (checked with a throwaway client, so the session stays). The rules show as they type: 10 characters, not their name, not a common or keyboard-row word. The server keeps its own minimum.
- Team shows who is still on a one-time password and since when; past 7 days it says to hand a new one over in person.
- A reset asks first, then signs the person out everywhere. The one-time password has a Copy button.
- Both go in the log (`note_password`: table `staff_password`, `chosen` or `reset`), and so do sign-outs (`staff_session`). The password itself is never written anywhere.

### Resources (`/team/resources`)

- `system_health()` gains the biggest tables, files per bucket, connections against the maximum, counts (people, devices, on now, log lines, errors this week, phones with notifications) and the database version.
- The page compares the database (500 MB), files (1 GB) and backups (10 GB) with the free plans, says when the last backup ran, lists the week's phone errors, and this phone's version, connection, waiting changes and space.
- Cloudflare's visit counts are left out: reading them needs an account token in the app.

## Consequences

- One migration, `20261231120000_team_sessions.sql`, after the tasks' `20261230120000` (PR #137). Pushed out of order, `supabase db push` needs `--include-all`.
- Security definer functions read `auth.sessions` and `auth.users`: each checks the caller first (`is_active_staff`, `has_permission('staff.manage')`) and returns nothing otherwise; `staff_seen` is out of reach of the API roles. PGlite tests cover a crew member trying each.
- The old `/admin/audit` page stays for the park version; both read the same table.
- `ah-progress-bar` gains `hideLabel` (the label stays for screen readers when a heading names the bar).
