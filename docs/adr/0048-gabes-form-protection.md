# ADR-0048: Gabes Adventure, protection on the website's public forms

- **Status:** Accepted
- **Date:** 2026-12-22
- **Milestone:** M2 (feature 35)
- **Builds on:** [ADR-0041](0041-gabes-public-site.md), [ADR-0043](0043-gabes-open-day-countdowns-bundles.md), [ADR-0044](0044-gabes-ticket-payment-and-design.md)

## Context

The website has three forms anyone can send, through three database functions:

- `book_seats`: seats for a movie night, held unpaid for the hours the night allows;
- `request_reservation`: a request the team answers;
- `sign_up_open_day`: a place at the open day.

Each already limits a phone number (2 bookings a night, 6 a day; 5 requests a day; one sign-up), with a daily ceiling for the park. A phone number is not checked, so a bot can make them up. It could then:

- hold every seat of a night until the time to pay runs out;
- fill the open day;
- bury the team's requests.

The limits:

- No cost, and nothing for the owner to set up.
- Supabase's documented way to read the caller's address is the first entry of `X-Forwarded-For` ([Securing your API](https://supabase.com/docs/guides/api/securing-your-api)), which a client can add to. A limit by address alone is easy to get around.
- A Tunisian mobile network can put many phones behind one address (carrier-grade NAT). A tight limit by address would refuse real visitors.
- Cloudflare Turnstile (free) would need the owner's Cloudflare widget, a secret in the database and the `http` extension to verify each token. That is a setup step and a third party seeing every visitor.

## Decision

Two checks in front of each form, in the database (migration `20261226120000_form_protection.sql`).

### A proof of work

- `form_challenge()` (anonymous) hands out a puzzle: a salt that carries when it runs out (20 minutes), `challenge = sha256(salt || n)` for a random `n` below `max`, and an HMAC signature of both, with a key made in the database (`private.form_guard`, never sent).
- The browser tries the numbers below `max` until one fits (`solveChallenge`, WebCrypto, 64 hashes at a time). `max` is 100,000: about 0.35 s on a desktop on average, 1 to 3 s on a slow phone. It starts when the form's page opens (`SiteApi.prepareForm`, after the first render), so it is solved while the visitor fills in the form.
- Each form sends `{ salt, challenge, max, signature, number }` as `proof`. `private.check_form_proof` checks the shape, the signature, the time and the answer, and records the signature as used until the puzzle runs out. A second use is refused. Any failure is `check-failed`.
- `max` is a row, not code: `update private.form_guard set hardness = …` makes it harder or easier at once.

### Room left for the connection

- `private.client_key()` reads Cloudflare's `cf-connecting-ip` first (a browser can't set it), else the first `x-forwarded-for`, else `x-real-ip`. It keeps an HMAC of it, cut to 32 characters, never the address, and only for a day (`private.form_hit`).
- `private.form_limit`, per connection: 10 sends per 10 minutes and 40 a day for each form, and 4 bookings per movie night. Over that: `too-many-tries`.
- With no address (a call from inside the database), there is no limit by connection.

### The forms

- The three functions move to the `private` schema unchanged, out of a visitor's reach. Public ones of the same name, with a `proof jsonb default null` argument, call `private.guard_form` (proof, then connection) and then them. A later change to a form edits `private.book_seats` etc.
- A refusal by the form itself rolls back the proof and the count: only sends that went through count.

### The website

- `LiveSiteApi` sends each form through `sendWithProof` (domain `site/form-proof.ts`):
  - a refused answer is tried once more with a new puzzle; refused again, the page says the service is unavailable and offers the phone and WhatsApp;
  - when the server hands out no puzzle, or answers 404 for a `proof` it doesn't take (PostgREST's `PGRST202`), the form is sent without one.
- The last point means **the website can be deployed before the migration**: it works with the database on either side.
- A new error kind, `tries`: "Too many sends from this connection. Try again in 10 minutes, or call or WhatsApp us." (fr, ar, en).
- The demo website checks nothing.

## Consequences

- A bot pays about 0.2 s of CPU for each form, and is held to 10 sends per 10 minutes from each address it uses. A determined one with many addresses still gets through; the phone limits, the night's capacity and the time to pay bound what it can hold. Turnstile can be added later in the same guard if that happens.
- Checking a ticket or a request by its code (`get_ticket`, `request_status`) stays open: codes are 8 characters out of 31 (8.5 × 10¹¹), and neither answer holds a phone number.
- Release order: merge first (the website falls back), then push the migration to the hosted project.
- Tested on PGlite (the migrations as they are, `public-site.spec.ts`) and, once, on Supabase's own Postgres 17 image behind PostgREST v16.5, as hosted: the 404 for an unknown argument, a solved answer accepted, the same answer refused, the forwarded address counted.
