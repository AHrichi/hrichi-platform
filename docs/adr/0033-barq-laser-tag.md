# ADR-0033: BARQ, a laser tag player app and venue system

- **Status:** Accepted
- **Date:** 2026-11-27
- **Milestone:** M2

## Context

The owner is starting a DIY laser tag business: ESP32 blasters and vests, a player app, and one indoor venue (a warehouse to be rented). They asked for a player app that keeps players coming back the way mobile games do, with:

- stats per player (shots, tags, infections, time played, movement heat maps, maps, teams);
- leaderboards, badges and a QR badge per player, so the right person's data is saved when they take gear;
- guests who play without an account;
- teams, clans, transfers and meetings;
- weapons with their own range and precision;
- bookings and scheduled fights;
- themes (Halloween, New Year, summer…) and coupons;
- room to scale nationally and abroad.

The gear doesn't exist yet. The full plan is [docs/laser-tag/poc-plan.md](../laser-tag/poc-plan.md); the business case is private and not in this repo.

## Decision

- **A product in this monorepo.**
  - Name and scope: `product-lasertag`, `scope:product-lasertag`, under the brand **BARQ** (برق, "lightning"). The slug stays `lasertag`, so a rename only touches copy.
  - Libs under `libs/products/lasertag/*`.
  - A standalone PWA (port 4315), not yet in the portfolio's remote registry.
- **A Worker for the shared data, `lasertag-edge`, on D1.** It follows ADR-0032's shape:
  - Rules and the wire format in an agnostic domain lib.
  - A service of plain functions over a repository port (`product-lasertag-server`).
  - A D1 store tested on Node's own SQLite.
  - CORS by exact origin, capped bodies, rate limits per IP, logs without personal data.
- **The match log is the source of truth.** The gear (and, until it exists, a match simulator) writes events; stats, badges, ratings and leaderboards are computed from them and can be recomputed.
- **Many venues from day one:** venue, country, currency and timezone on every row that belongs to a place; one global player profile.
- **Identity:**
  - Passkeys only (WebAuthn with `@simplewebauthn/*`, MIT); sessions are HMAC-signed tokens over Web Crypto.
  - The player's badge is a QR that changes every 30 seconds (an HMAC over the player's QR key and the time step), so a screenshot can't be replayed.
  - Guests get a nickname and a claim code; unclaimed guests are deleted after 30 days.
  - Gear carries only its own id; the venue maps gear to players per session.
- **Minors:**
  - Under 13 needs a guardian (the owner's choice), as a per-country setting.
  - Every player under 18 gets private defaults.
- **Engagement without paid randomness.** Seasons, ranks, badges, challenges, clans and share cards. Never paid loot boxes, pay-to-win, paid virtual currency or dark patterns.
- **Languages:** Arabic, French and English, typed copy as in ADR-0018. The site's Italian and German fall back to English.

## Consequences

- **A launch blocker, for a lawyer.** Tunisia's law 2004-63, article 28, lets a child's data be processed only with the guardian's consent **and** the family judge's authorisation, and a child is under 18. The under-13 setting doesn't meet that on its own. No real player signs up before a lawyer has confirmed what the venue must do; the age setting and consent records follow that advice.
- **Another legal check comes before any gear is built:** Tunisia bans importing and selling toys that imitate firearms, and customs have seized laser toy pistols. The gear's shape and sourcing wait for a written position from the Ministry of Commerce and Customs.
- **Free tiers:** D1 allows 100,000 rows written a day on the free plan (queries fail past it since September 2026). Raw match logs and positions therefore go to R2 files, and D1 keeps summaries. A live venue moves to Workers Paid before launch.
- **New dependencies:** `@simplewebauthn/server` and `@simplewebauthn/browser` (MIT).
- **The owner's one-time steps before deploying:**
  - Create the D1 database.
  - Set `LASERTAG_TOKEN_SECRET`.
  - Set the relying party (the app's domain).
    These are listed in the hand-off. Until then the Worker answers 503, and the app says the service isn't available.

## Addendum (2026-11-29): matches, P2

- **The hub computes, the cloud keeps.** A Worker on the free plan has about 10 ms of CPU per request, too little to parse and score a full match log.
  - The venue's hub (a staff-run device) runs the domain's `summarize` and uploads the summary (512 KB cap). The server checks the shape, the bounds and that the parts agree, and names every slot from the session's check-ins.
  - The raw log is streamed to R2 unread (4 MB cap), so stats can be recomputed or audited later.
  - Trusting the venue's device is acceptable: the venue is the operator. A recompute job can verify summaries once it exists.
- **Until the gear exists, the simulator plays every slot.** Checked-in players get what their slot did; bots fill the rest. Matches are marked simulated.
- **Privacy:** a match is seen by its players and the venue's staff; a heat map only by its owner.
- **Guests:**
  - claimed guests bring their games;
  - an expired guest's lines stay on scoreboards without a name;
  - a guest's code can't be claimed by someone who played in the same game, so two people's games never merge.
- **New owner step before deploying:** create the R2 bucket `lasertag-logs`.

## Addendum (2026-11-29): progress and leaderboards, P3

- **Progress is computed, never stored.** XP, levels, badges and weekly challenges come from a player's games each time they're asked for. A rule change or a corrected game changes everyone's progress the same way, and nothing can drift.
- **Skill uses OpenSkill** (`openskill`, MIT), the open TrueSkill-like model.
  - There are two families: team games, and solo games (free-for-all and infection). Winning with a team and winning alone are different skills.
  - The shown number is cautious, `max(0, mu − 3·sigma) × 40`. It starts at 0 and settles after a few games.
  - Guests and bots count as newcomers in the rating maths and keep nothing.
  - Each line stores the points its game moved, so the game page can say "Skill +12".
- **Balanced teams:** staff can deal red and blue like a snake draft by skill. If the skills can't be fetched, the game still starts, unbalanced.
- **Leaderboards rank players only:** this venue or the whole country; this week, this season (8 weeks, from 2026-11-02) or all time.
  - The weekly board starts again every Monday, so a newcomer can lead something.
  - Boards sum score columns copied out of the stats JSON (migration 0004) in one indexed query.
  - The store returns at most 500 rows. A player ranked below 500 sees no "your place" row.
- **Retention without dark patterns:**
  - Nothing is bought: no paid boosts, loot boxes or streak-repair purchases.
  - Challenges reset weekly, not daily, so nobody is pushed to come in every day.
  - The share card shows the player's own numbers only, and they choose to share it.

## Addendum (2026-11-29): friends, clans and meetings, P4

- **Friends** are asked for by handle and accepted by the other player. A player has at most 80 friends and requests, so the friends leaderboard stays one bounded query.
- **Clans:**
  - A clan has a name, a tag shown as `[TAG]` (unique among clans that exist), a motto and a home venue. Its level comes from points: members' scores in games played while they were members.
  - The four roles are leader, officer, member and recruit. Only someone above both the old and the new role can change a role. A leader hands over leadership before leaving. The last member leaving disbands the clan and frees its tag.
- **Transfers:**
  - A player asks to join and an officer decides, or an officer invites and the player decides.
  - Joining is possible only in the first and fifth week of a season, and a week after leaving a clan. Founding a clan doesn't wait for a window. Leaving is allowed any time.
  - Every stint is kept: that is the career history. No money is involved.
  - Roster locks for tournaments wait until tournaments exist.
- **Clan chat:**
  - Chat is stored in D1 and read every 5 seconds while it is open. It doesn't use a live socket: a chat needs storage and moderation anyway, and polling is cheap at this scale.
  - It is off for players under 18 (§4.6 of the plan).
  - A local check blocks common insults in four languages, and keeps phone numbers, links, e-mail addresses and social handles out. Contact details are how grooming starts.
  - The check also covers clan names, mottos, meetings and handles. It is a floor: reports (three hide a message), officers hiding messages and an AI check (P6) sit on top.
- **Meetings** have an agenda and RSVP.
- **The tactic board** is live:
  - One Durable Object per meeting (SQLite-backed, free plan, hibernating WebSockets).
  - The API issues a two-minute signed ticket. The Worker checks it, so the room only ever sees members of the clan.
  - The board has markers, arrows and zones on a 0–1000 grid. It has no free text, so there's nothing to moderate.
  - Anything done by dragging can also be done with buttons and arrow keys (WCAG 2.5.7).
- **CSP:** Chrome doesn't let an `http(s)` source cover `ws(s)` on another origin, so `prepare-hosting.mjs` lists the edge's WebSocket origin in `connect-src`. Only BARQ's edge is listed, to keep the header short.

## Addendum (2026-11-29): bookings, fights, coupons and themes, P5

- **The calendar:**
  - Hour slots fall within each weekday's opening hours. Times are stored in UTC, with the venue's fixed offset (Tunisia is UTC+1 all year).
  - Open play shares the 12 gear sets. A private slot belongs to one group, enforced by a database index as well as the code, and bills at least 6 players.
  - Booking closes 30 minutes before the start and opens 30 days ahead.
  - Hours and prices are placeholders the owner sets once the warehouse is rented (`FIRST_VENUE_BOOKING`). A venue settings table replaces them later.
- **Payment is on site in the PoC.** A booking keeps the price it was quoted, coupons included. Cancelling is free until two hours before. Online payment (Flouci, Konnect) comes with the MVP.
- **Invitations go to friends or the clan only**, never to someone you don't know.
- **Coupons:**
  - The kinds are percent off, an amount off, a free game, and a free package.
  - Rules cover dates, off-peak hours, weekdays, slot type, party size, first visit, one player or one clan, total and per-player uses, and stacking. A percentage after another coupon is a percentage of what is still to pay.
  - The server keeps a hash of each code; a code is shown once, when made. Managers make coupons, and each one is in the audit log.
  - A code that doesn't apply stops the booking, so there's no surprise at the counter.
  - Coupons use the general rate limit, not the sign-in one, because a price is re-quoted on every change. A personal code has 50 bits, and a campaign code is public by design.
- **Clan fights:**
  - An officer proposes up to three empty slots. An officer of the other clan picks one, and a private "clan war" booking is made with both clans invited.
  - Staff record the result once the fight has started. Results count on both clans' records.
- **Themes are data in the domain** (`THEMES`): dates (`MM-DD` each year, or full dates for moon holidays, to be confirmed by the venue), a design-system look, gear LED colours and a sound pack for the hub, featured modes, and a limited badge.
  - The app works out today's theme itself and sets `data-look` on the shell. The four looks (halloween, festive, summer, ramadan) change only the accent and the focus ring, and pass the token build's contrast gate.
  - Limited badges add no XP: missing one costs only the badge.
  - Themes the venue adds itself come later, with the venue settings.
- **The inbox is in-app only:** no push and no SMS in the PoC, so no cost and no phone numbers.
  - Notices hold ids, handles, tags and times, never text someone typed. They are kept for two months.
  - Reminders are worked out when the inbox is read, so nothing needs scheduling.

## Addendum (2026-11-29): venue screens, recaps, guardians and the demo, P6

- **The lobby screen** (`/lobby`) is a window of the counter's own browser, put on a TV as a second screen.
  - It follows the counter over a BroadcastChannel: the next game with free seats, then live scores, the kill feed and calls (first tag, streaks of three or more, infections), then the result and the MVP.
  - Nothing leaves the machine, so it works without internet, as the venue hub will on the venue's own network. It needs no sign-in and has no buttons.
  - Calls are announced politely to screen readers and don't animate under reduced motion.
- **Match recaps** are written in the domain from the player's own facts (`recapFacts`, `recapLines`), in three languages, and work offline.
  - For adults, when the assistant Worker is configured, a "commentator" can retell the same facts through the `barq-recap` profile (ADR-0031).
  - That profile has no tools, its context schema drops unknown keys, and it gets numbers only: no names and nothing about other players.
  - Minors never get the AI version.
- **The guardian flow:** an adult makes a child's account (a minor from 7 years old, six at most per guardian), with consent recorded alongside the version of the words agreed to (`guardian_links`, migration 0007, and the audit log).
  - The guardian can show the child's rotating badge from their own phone, or give the child's phone a passkey with a one-time code (the recovery flow).
  - The guardian sees the child's games and progress.
  - Withdrawing consent erases the account: every table that names the player, in one transaction. Games stay on scoreboards without a name.
  - The launch blocker stands: law 2004-63, art. 28, also asks for the family judge's authorisation for anyone under 18. A lawyer confirms before real children sign up.
- **BARQ is no longer built with Native Federation.**
  - It was scaffolded as a federation remote, but nothing loads it as one (it isn't in the shell's remote registry).
  - Its shared libraries were loaded one after another: nine waves, and a first paint at 10 seconds under Lighthouse's throttling.
  - It now uses Angular's application builder directly, with its routes in the first bundle and the initial chunk preloaded. First paint is at 3.1–4.2 seconds.
  - If the portfolio ever embeds BARQ, it becomes a remote again, with preloading for its shared bundles.
- **Lighthouse budget** (`apps/products/lasertag/web/lighthouserc.json`, `nx run product-lasertag:lighthouse`) covers the pages that open without sign-in.
  - Accessibility 100, best practices 95 or more, SEO 100.
  - Performance 75 or more, and the largest content within 4.5 seconds.
  - The 2-second target for the largest content is still open: the shared libraries make up most of the first load.
- **Signed-in screens are checked by the e2e suite:** all 13 are opened in Arabic at phone width, each axe-clean with no sideways scroll.
- **The demo script** is in [demo.md](../laser-tag/demo.md).
