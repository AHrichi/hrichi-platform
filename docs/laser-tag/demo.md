# BARQ demo script

## The quick way: no set-up

Open `/demo` in the app, on any device. It needs no account and no server, and nothing is saved.

1. **As the manager**, then **Show me around**: 14 short steps through the day, the gear, the 3D studio and the venue.
2. **See the player's side**, then **Show me around** again: the badge, a booking, a game, progress and the clan.
3. To play with the gear without any: **Workshop → Gear test → Use pretend gear**, then **Counter → Play a match**, and choose the gear instead of the simulator.

Links to share: `/demo?as=manager`, `/demo?as=player`, and `/staff/workshop` for how the gear is made. Reloading starts the made-up venue again.

## The full demo, with real phones

A 15-minute demo for a venue partner or an investor. It runs on the simulator, so no gear is needed. You need a laptop for the counter, a TV or second screen for the lobby, and two phones. It works in Arabic, French or English; switch the language in the header at any time.

## Before the demo (once)

1. **Pick where it runs:**
   - **Local:** start the Worker and the app as in [AI_HANDOFF.md](AI_HANDOFF.md) §0. Passkeys need HTTPS or `localhost`, so the phones use a tunnel to the laptop, or the deployed app.
   - **Deployed:** after the owner's go-live steps (done: the app is live).
2. **Claim the venue on the laptop:**
   1. On the home page, open **For the venue’s team** and choose **Create my badge**.
   2. You come back to the team's page: type the set-up code, then **Become manager**.
3. **Make a demo coupon** in the counter's **Coupons** section (press its line to open it): label "Demo 20 %", kind percent, value 20, campaign code `BARQ-DEMO`.
4. **Plug in the TV** as a second screen.
5. **Sign up on both phones**, with two usernames you'll remember (`nour_7`, `sami_3`).

## The demo

| Minute | Show                                                                                                                                                                        | Say                                                                                                        |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| 0–2    | Phone 1: **My badge**. The QR changes every 30 seconds.                                                                                                                     | "No passwords, no app store: a passkey and a badge that can't be screenshotted and reused."                |
| 2–4    | Laptop: **Counter**. Open a session, scan or type both phones' badges, add a guest by nickname, give each a vest.                                                           | "Check-in is two scans. Guests play without an account and claim their stats later."                       |
| 4–5    | Laptop: open the **BARQ lobby** line, then **Open the lobby screen**, and drag the window onto the TV (F11 for full screen).                                                | "The TV runs from the counter's computer, with no internet needed during a game."                          |
| 5–7    | Laptop: **Play a match**. Team match, 5 minutes, 6 bots, **Balance the teams by skill**. Start, then **Ten times faster**. Point at the TV's calls.                         | "The simulator sends the same events the blasters and vests will. Every shot, tag and step is recorded."   |
| 7–9    | Phone 1: **Home → My games** and open the match. Show the recap, the stats, where you were hit, and the heat map.                                                           | "Players see their game the moment it ends. That's the minute they decide to come back."                   |
| 9–10   | Phone 1: **Home → My progress** and the leaderboard: XP, the first badges, this week's challenges, the player card, **Share my card**.                                      | "Weekly boards reset every Monday, so a newcomer can top something. Nothing can be bought: no loot boxes." |
| 10–12  | Phone 2: **Clan**. Found a clan, invite phone 1 from the clan page, accept on phone 1. Open **Meetings**, plan one, open the tactic board on both phones and move a marker. | "Clans, transfers with windows like football, chat with moderation, and a live tactic board."              |
| 12–14  | Phone 1: **Book**. Pick tomorrow, a private group of 8 with the birthday package, code `BARQ-DEMO`, invite phone 2. Show the booking's QR. Laptop: find it by its code.     | "Bookings with invites and coupons. Payment is at the counter for now; online payment comes with the MVP." |
| 14–15  | Phone 2 (an adult): **More → Family**. Add a child with consent, show the child's badge.                                                                                    | "Children get an account through a guardian, with a private profile and no chat. Consent is recorded."     |

## If something goes wrong

- **"BARQ's service can't be reached":** the Worker isn't running or the phone isn't on the same network or tunnel. The badge still works offline.
- **A passkey prompt doesn't appear:** the page must be on HTTPS or `localhost`. Use the deployed app or a tunnel.
- **The TV shows nothing:** the lobby and the counter must be windows of the same browser on the same laptop. Reopen it from the counter's **Open the lobby screen**.
- **The commentator button is missing on the recap:** the assistant Worker isn't configured (`assistantUrl`). The recap lines still show. Minors never see the button.

## What to say about what's not built yet

- **Gear:** designed, with its programs and printed shell ([ADR-0069](../adr/0069-lasertag-gear-and-team-areas.md)), but nobody has built one yet. The app already referees a match for it.
- **Online payment** (Flouci, Konnect), push notifications and a parent view are MVP.
- **Before real players:** a lawyer confirms the rules for minors (law 2004-63), and Commerce and Customs give a written position on the gear (the toy-weapon ban).
