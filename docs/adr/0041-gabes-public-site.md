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

`seasons.ts` defines nine looks: the usual Gabès sunset, New Year, Ramadan, Eid al-Fitr, Eid al-Adha, the Hijri New Year, the Mawlid, Independence Day and summer. Each has a sky, an accent, a glow, a decoration and a greeting in three languages.

The owner picks one of two modes:

- **By the calendar:** the season whose window holds today. When two overlap, the shorter one wins, so Eid shows inside summer.
- **Always one theme.**

The owner also sets:

- the windows (dates);
- their own greeting per season;
- a hero photo per season.

"Suggest the dates" fills a year. The Hijri dates for 2027 are estimates and are marked so; the owner corrects them when the mufti announces them.

### The cinema booking (the reel, adapted)

1. `/fr/cinema/places?s=<night>` shows the open-air cinema from above at sunset, in CSS 3D.
2. Tapping a zone zooms the view down into it; a plan with one zone opens it by itself. The park's own plan is one zone of 50 chairs: 5 rows, each in two blocks of 5 with an aisle between. The owner sets each zone's kind (chairs, deckchairs, bean bags, daybeds for two), price, rows, blocks per row (1 to 4), seats per row in each block, the aisle's width and the colour. Seats are numbered across the whole row (1–5, then 6–10), so a seat's id doesn't depend on the aisle, and the plan is drawn as the seats stand, left to right in every language.
3. The visitor picks seats (arrow keys move between them), enters a name and a phone number, and gets a ticket with a QR code.

`book_seats` holds the seats in one transaction (`cinema_seat` has a primary key per seat, so two people can't take the same one). It checks that the night is published and not cancelled, and that it has a licence. The ticket code is 8 characters from an unambiguous alphabet. A cancelled ticket frees its seats (a trigger).

There is no payment: the price is paid at the gate. A night opens for booking only when the team publishes it.

### Booking requests

`/fr/reserver` asks for:

- the kind of visit (family, friends, team building, birthday, school, other);
- the activities;
- a day and a slot;
- the number of people;
- a name, a phone number, a note and consent.

`request_reservation` stores the request (`reservation_request`, rate-limited per phone number). If the server is down, the page offers WhatsApp with the message ready.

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
  - **Seasons:** mode, look cards, dates, greetings and photos per season.
  - **Layout and photos:** hero and card styles with small drawings, section order and visibility, name, logo, hero photo, gallery.
  - **Texts.**
  - **Activities:** address, drawing, link to the park's activity for its prices, shown or first, texts, age, height, duration, photo, search words.
  - **Offers.**
  - **Questions:** the FAQ and why us.
  - **Contact and search:** contact details, address, map link and position, search title, description, words and share picture, with a result preview.
  - **Cinema:** the zones on a drawn plan, each zone's rows, blocks and aisle with a live preview, and each coming night's publish switch, poster and story.

  A sticky bar says what is online and whether there are unsaved changes. It holds Undo, Save draft and Publish. Publish stays off while `contentProblems` finds anything; the list names each problem's tab, and each tab counts its problems.

- **Requests and tickets** (`/requests`, needs `bookings.manage`):
  - The visitors' requests, filtered by status. Each has a WhatsApp reply ready in the visitor's own language, a call link and a team note. It can be marked confirmed, declined or done.
  - The cinema tickets by night, which can be marked used, cancelled or valid again.

Photos are shrunk on the phone and stripped of their location (`preparePhoto`), then sent to the public `site-media` bucket (JPEG, PNG, WebP or AVIF; no SVG; 5 MB). `SiteAdminRemote` has a Supabase version and a demo one. The demo keeps everything in the tab, with made-up requests and nights marked "Démo".

## Consequences

- The owner can change everything a visitor sees without a developer, and only a complete page in three languages can go online.
- Each publish needs a site build before search engines see it. CI builds and deploys the site when it changes. A scheduled build, or a build hook on publish, would close the gap; neither is set up.
- The migrations (`20261220120000_site_permissions.sql`, `20261220120100_public_site.sql`) are not on the hosted database. The owner must push them before the site can read content or take bookings. Until then the site shows its built-in content and offers WhatsApp.
- Visitors' names and phone numbers are personal data. `private.forget_old_visitors` deletes old requests and bookings, but it is not scheduled, and the retention term needs the owner's decision.
- The built-in texts, contact details, prices and photos are placeholders. The owner replaces them before the site is announced.
- The Hijri dates are estimates, and the Arabic copy needs a fluent reader.
