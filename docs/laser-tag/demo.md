# BARQ demo script

## The quick way: no set-up

Open `/demo` in either app, on any device. It needs no account and no server, and nothing is saved. The players' app shows the player's side and the team's app the manager's ([ADR-0072](../adr/0072-lasertag-two-apps.md)); a link in the banner goes from one to the other.

1. **As the manager** (it opens the team's app), then **Show me around**: 23 short steps through the day, the movable arena, the gear, the 3D studio, the evenings and the venue. You can stop at any step.
2. **See the player's side**, then **Show me around** again: the badge, a booking, a game, progress and the clan.
3. To play with the gear without any: **Workshop → Gear test → Use pretend gear**, then **Counter → Play a match**, and choose the gear instead of the simulator.
4. To see how an evening is announced: as the manager, **Venue → Events → New event**, save the draft and announce it. The two sides are two apps, each with its own made-up venue, so this evening doesn't show on the player's side. There, open **Events → BARQ Cup** and press **I'm coming**. To follow one evening from both sides, use the full demo below.

Links to share:

- the player: https://product-lasertag.ahmed-hrichi.workers.dev/demo?as=player
- the manager: https://product-lasertag-team.ahmed-hrichi.workers.dev/demo?as=manager
- to draw an arena: https://product-lasertag-team.ahmed-hrichi.workers.dev/arena
- how the gear is made: https://product-lasertag-team.ahmed-hrichi.workers.dev/workshop

The last two need no account either. Reloading starts the made-up venue again.

## The movable arena, in ten minutes

For someone with a piece of land, a school or a festival, or a friend who will tell you the truth. One phone or laptop is enough, and it all works in the demo.

| Minute | Show                                                                                                              | Say                                                                                                     |
| ------ | ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| 0–2    | **Arena → Draw it**. Choose a ready-made arena, add a wall and a low cover, then **See it in 3D**.                | "It is cloth on frames, meant to go up in an afternoon and leave no trace. We build a small one first." |
| 2–3    | Unfold **All the checks**, press **Show me** on one.                                                              | "The app helps us draw something sensible. The paper that lets people in comes from a professional."    |
| 3–5    | **Try it in the simulator → Watch a game**, then **Play 20 games at once**.                                       | "We see whether one side is better before we buy a single post."                                        |
| 5–6    | **Arena → Sun and shade**. Go from **Night, with lamps** to **Full sun**.                                         | "The sun blinds the sensors, so we play after sunset. It is the cheapest roof there is."                |
| 6–7    | **Arena → Themes**, then **What to buy**.                                                                         | "The same walls, another evening." Prices are yours to type: none is in the app.                        |
| 7–9    | **Venue → Events → BARQ Cup → Open the tournament**. Type a score. Then the player's side: **Events → BARQ Cup**. | "The table and the timetable follow by themselves, and everyone reads them on their phone."             |
| 9–10   | **Today → From start to finish**, and **Venue → What the app shows**.                                             | "Friends first, then one tournament. The app opens one step at a time, so people learn the game first." |

## The full demo, with real phones

A 15-minute demo for a venue partner or an investor. It runs on the simulator, so no gear is needed. You need a laptop for the counter, a TV or second screen for the lobby, and two phones. It works in Arabic, French or English; switch the language in the header at any time.

## Before the demo (once)

1. **Pick where it runs:**
   - **Local:** start the Worker and the app as in [AI_HANDOFF.md](AI_HANDOFF.md) §0. Passkeys need HTTPS or `localhost`, so the phones use a tunnel to the laptop, or the deployed app.
   - **Deployed:** after the owner's go-live steps (done: the app is live).
2. **Claim the venue on the laptop:**
   1. On the home page, open **For the venue’s team** and choose **Create my badge**.
   2. You are now in the team's app: type the set-up code, then **Become manager**.
3. **Say which kits work.** A new venue has none, and the counter opens no session without one. For a demo on the simulator, open **Venue → Kits** and press **Kit 01 is built** up to **Kit 04 is built**. Afterwards set them back to **Not built yet**, or **From start to finish** will think you have them.
4. **Make a demo coupon** in the counter's **Coupons** section (press its line to open it): label "Demo 20 %", kind percent, value 20, campaign code `BARQ-DEMO`.
5. **Plug in the TV** as a second screen.
6. **Sign up on both phones**, with two usernames you'll remember (`nour_7`, `sami_3`).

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
- **"Open a session" can't be pressed:** no kit is ready. Say which ones work on the Venue page.
- **A page says "Not open yet":** the manager closed that step. Open it in **Venue → What the app shows**.
- **The commentator button is missing on the recap:** the assistant Worker isn't configured (`assistantUrl`). The recap lines still show. Minors never see the button.

## What to say about what's not built yet

- **Gear:** designed, with its programs and printed shell ([ADR-0069](../adr/0069-lasertag-gear-and-team-areas.md)), but nobody has built one yet. The app already referees a match for it.
- **The arena:** a drawing and a list of what to buy ([ADR-0070](../adr/0070-lasertag-movable-arena.md)). Nobody has put one up. The structure, the wind and the fire safety need a professional's approval before the public comes in.
- **Phones ringing for a new evening:** ready in the app, off until the owner runs the key script once. Until then news waits in each player's inbox.
- **Online payment** (Flouci, Konnect) and a parent view are MVP.
- **Before real players:** a lawyer confirms the rules for minors (law 2004-63), and Commerce and Customs give a written position on the gear (the toy-weapon ban).
