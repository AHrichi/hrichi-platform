# ADR-0041: Gabes Adventure, a public website the owner runs from the team app

- **Status:** Proposed (branch `feat/gabes-public-site`, not merged)
- **Date:** 2026-12-20
- **Milestone:** M2

## Context

The owner asked for three things.

1. **A public website.** Visitors should see the park's activities, ask for a booking, and book seats for the open-air movie nights. The seat booking should work like a reel the owner sent: a 3D train-ticket site where you pick a class from above, the view drops into the carriage, and you pick a seat.
2. **Run by the owner.** The texts, photos, layout and themes are set from the admin side. The themes follow the calendar: New Year, Ramadan, Eid, the Mawlid, and so on.
3. **Found in search.** The site should come up for searches about what the park does: team building, adventure, climbing (escalade), zipline, ropes course, in French, Arabic and English.

There are standing limits:

- It must cost nothing: free tiers only.
- The team app's data stays private.
- No payment is taken online.

## Decision

### A separate app, prerendered

The site is its own app, `apps/products/gabes/site` (`product-gabes-site`, prefix `gs`).

- It is Angular with `@angular/ssr` in `outputMode: "static"`. Every page is built as full HTML: 56 routes in the demo build.
- Search engines read whole pages without running scripts. Visitors get a fast first paint, then hydration.
- It is hosted on Cloudflare Workers static assets (`wrangler.jsonc`), on workers.dev until the venue has a domain. `SITE_URL` in `site-seo.ts` is the one place to change.

### Content: one document, a draft and a published copy

`SiteContent` (`domain/src/lib/site/site-content.ts`) holds everything the site shows:

- the name and logo;
- the theme (seasons);
- the layout (section order and visibility, hero style, card style);
- the hero photo;
- the texts;
- why us, the activities, the offers, the gallery and the FAQ;
- the contact details;
- SEO;
- the cinema seating plan.

Every text is `Localized` (ar, fr, en). `contentProblems` lists what stops a publish: a needed text missing in one language, a text too long, a bad address word (slug) or image, a duplicate address, a bad season window, or a bad seating plan. A visitor in Arabic never meets French. `readSiteContent` mends an older or hand-edited document from the defaults, so the site never breaks.

The database keeps two rows in `site_content`: `draft` and `published`.

- `save_site_draft` and `publish_site` need `site.manage`.
- `publish_site` bumps a version in `site_publish_log`.
- Visitors read the published copy through a security-definer function (`public_site`). No table is open to `anon`.

The site prerenders from the copy it fetched at build (`tools/scripts/gabes-site-content.mjs`; offline, the committed snapshot `src/content/published.json`). The browser then refreshes it, so a publish shows at once. Search engines read the new copy after the next build.

### Seasons

`seasons.ts` defines ten looks: the usual Gabès sunset, Christmas, New Year, Ramadan, Eid al-Fitr, Eid al-Adha, the Hijri New Year, the Mawlid, Independence Day and summer. Each has a sky, an accent, a glow, a hero decoration, three drawings, a kind of particle and a greeting in three languages.

**Drawings.** `season-motifs.ts` holds one set of small line drawings, all on the same 24 grid with the same 1.6 line and round corners, so they read as one family rather than clip art. Where it can, the set is Tunisian: the fanous for Ramadan, a baklawa diamond for Eid al-Fitr, the sheep for Eid al-Adha, the assida bowl for the Mawlid, jasmine for summer nights, and the crescent and star for Independence Day. Christmas has a pine, a bauble and a gift. No emoji and no icon font. They appear by the greeting, over the home page's section titles, and as a faint row above the footer.

**Particles.** One canvas floats the season over the page: snow at Christmas, gold sparkles at New Year, rising stars in Ramadan and on the night Eids, paper confetti for Eid al-Fitr and Independence Day, candle embers at the Mawlid, jasmine flowers in summer, and warm dust the rest of the year. The particles are few, small and faint, and never take a click. The canvas starts 1.2 s after the page shows, so it never delays the first paint, and it pauses while the tab is hidden. Its pixel ratio is capped at 2, and the count follows the screen's area, so phones get fewer. It never runs for a visitor whose device asks for less motion, and never on the booking, seat or ticket pages, where the visitor is doing a task.

The owner picks one of two modes:

- **By the calendar:** the season whose window holds today. When two overlap, the shorter one wins, so Eid shows inside summer.
- **Always one theme.**

The owner also sets:

- the windows (dates);
- their own greeting per season;
- a hero photo per season;
- the particles: none, a little (the default), or more;
- whether the drawings show (on by default).

"Suggest the dates" fills a year. The Hijri dates for 2027 are estimates and are marked so; the owner corrects them when the mufti announces them.

### The cinema booking (the reel, adapted)

1. `/fr/cinema/places?s=<night>` shows the open-air cinema from above at sunset, in CSS 3D.
2. Tapping a zone zooms the view down into it; a plan with one zone opens it by itself. The park's own plan is one zone of 50 chairs: 5 rows, each in two blocks of 5 with an aisle between. The owner sets each zone's kind (chairs, deckchairs, bean bags, daybeds for two), price, rows, blocks per row (1 to 4), seats per row in each block, the aisle's width and the colour. Seats are numbered across the whole row (1–5, then 6–10), so a seat's id doesn't depend on the aisle, and the plan is drawn as the seats stand, left to right in every language.
3. The visitor picks seats (arrow keys move between them), enters a name and a phone number, and gets a ticket with a QR code.

`book_seats` holds the seats in one transaction (`cinema_seat` has a primary key per seat, so two people can't take the same one). It checks that the night is published and not cancelled, and that it has a licence. The ticket code is 8 characters from an unambiguous alphabet. A cancelled ticket frees its seats (a trigger).

There is no payment: the price is paid at the gate. A night opens for booking only when the team publishes it.

**Chair tickets printed at the park (2026-12-22).** On Requests and tickets, Cinema tickets, each coming night has "Print chair tickets". The team picks chairs on the plan (a row's letter picks its free chairs; "All free chairs"), and `print_chair_tickets(screening, seats)` (`bookings.manage`, migration `20261222120000_chair_tickets_trailers.sql`) makes one booking per chair, with its own code, `source = 'printed'` and no phone; it takes the same `cinema_seat` row a website booking would, so the site shows the chair as taken and can't sell it, and chairs already taken are left out (`skipped`). Capacity still holds. The sheet prints three tickets across an A4 page, each with the chair in large letters, the night, the price if the zone has one, and a QR code of the ticket's page (`/<lang>/billet?code=`), checked at the gate like any ticket. A night's printed tickets can be printed again. Printing works on an unpublished night too, for nights sold only at the park.

**Trailers (2026-12-22).** A night has either a YouTube video (`trailer_youtube`, the 11-character id, read from any watch, share, Shorts or embed link) or an MP4 in the public `site-video` bucket (`trailer_video_url`, MP4 only, 50 MB, the free plan's largest upload), never both. The Website page's Cinema tab edits it and shows how much of the free 1 GB of file storage is used (`site_storage_used()`, all buckets), warning at 80%. On the site a "Trailer" button opens a dialog; nothing is fetched from YouTube before the tap (no still, no cookie: the nocookie player), and closing removes the player. The site's policy frames only `youtube-nocookie.com` and plays media only from the project's storage (`--youtube`, `--media`).

### Booking requests

`/fr/reserver` asks for:

- the kind of visit (family, friends, team building, birthday, school, other);
- the activities;
- a day and a slot;
- the number of people;
- a name, a phone number, a note and consent.

`request_reservation` stores the request (`reservation_request`, rate-limited per phone number). If the server is down, the page offers WhatsApp with the message ready.

**Checking a request (2026-12-21).** `/fr/suivi` (`/en/check`) takes the 8-character reference the form gave, or a cinema ticket's code, and shows where it stands: received, confirmed, not possible or done, with the day, the slot, the number of people and the kind of visit. `request_status(ref)` (migration `20261221120000_request_status.sql`) answers only those fields, never the name, the phone or the notes, so a reference read over a shoulder gives nothing personal away; with 31 letters to a place, guessing one is no use. A ticket code opens the ticket page. The references sent from a phone are kept in it (`gabes-site.my-requests`) and listed on the page; the sent screen links to it, and the footer has it. An offer can't take a page's address word (`suivi`, `billet`, `reserver`…): publishing refuses it.

**Hiding the movie nights (2026-12-21).** The menus follow the home page (`shownSections`): hiding the Cinema section, or hiding the cinema activity, takes Cinéma out of the header, the phone menu, the footer, the home page and the sitemap. The cinema page itself still opens from a link.

### SEO

- Each language has its own addresses (`/fr`, `/ar` right to left, `/en`), with `hreflang` and `x-default`, a canonical link and Open Graph tags.
- Each page has JSON-LD:
  - the park (`AmusementPark`);
  - each activity (`TouristAttraction`);
  - each offer (`Service`);
  - each night (`ScreeningEvent`);
  - FAQs (`FAQPage`);
  - breadcrumbs and lists.
- `gabes-site-sitemap.mjs` writes the sitemap, and the site has a robots file.
- Each activity and offer has its own page, with the search words the owner types (`keywords`), so searches like "tyrolienne Gabès" or "team building Tunisie" can land on a page about exactly that.

### The admin side, in the team app

These are new pages in the account menu (`build/website/`):

- **Public website** (`/website`, needs `site.manage`) has eight tabs:
  - **Seasons:** mode, look cards (each with its drawing), the decoration (particles and drawings, with a preview), dates, greetings and photos per season.
  - **Layout and photos:** hero and card styles with small drawings, section order and visibility, name, logo, hero photo, gallery.
  - **Texts.**
  - **Activities:** address, drawing, link to the park's activity for its prices, shown or first, texts, age, height, duration, photo, search words.
  - **Offers.**
  - **Questions:** the FAQ and why us.
  - **Contact and search:** contact details, address, map link and position, search title, description, words and share picture, with a result preview.
  - **Cinema:** the zones on a drawn plan, each zone's rows, blocks and aisle with a live preview, and each coming night's publish switch, poster and story.

  A sticky bar says what is online and whether there are unsaved changes. It holds Undo, Save draft and Publish. Publish stays off while `contentProblems` finds anything; the list names each problem's tab, and each tab counts its problems.

- **Movie nights** (`/screenings`, needs `screenings.manage`): the park's Screenings page, back in the account menu (it was in the demo park only, ADR-0039). Each night's film, time, capacity and licence, and the door count. The Website page's Cinema tab links to it; a night planned here is put on the website from there.

- **Requests and tickets** (`/requests`, needs `bookings.manage`):
  - The visitors' requests, filtered by status. Each has a WhatsApp reply ready in the visitor's own language, a call link and a team note. It can be marked confirmed, declined or done.
  - The cinema tickets by night, which can be marked used, cancelled or valid again.

Photos are shrunk on the phone and stripped of their location (`preparePhoto`), then sent to the public `site-media` bucket (JPEG, PNG, WebP or AVIF; no SVG; 5 MB). `SiteAdminRemote` has a Supabase version and a demo one. The demo keeps everything in the tab, with made-up requests and nights marked "Démo".

## Consequences

- The owner can change everything a visitor sees without a developer, and only a complete page in three languages can go online.
- Each publish needs a site build before search engines see it. CI builds and deploys the site when it changes. A scheduled build, or a build hook on publish, would close the gap; neither is set up.
- The migrations (`20261220120000_site_permissions.sql`, `20261220120100_public_site.sql`) were pushed to the hosted database on 2026-12-21, at the owner's request. Until the owner publishes from the Website page, the site shows its built-in content.
- Visitors' names and phone numbers are personal data. `private.forget_old_visitors` deletes old requests and bookings, but it is not scheduled, and the retention term needs the owner's decision.
- The built-in texts, contact details, prices and photos are placeholders. The owner replaces them before the site is announced.
- The Hijri dates are estimates, and the Arabic copy needs a fluent reader.
