# ADR-0046: Gabes Adventure, a ticket per film, printed at its own size

- **Status:** Accepted
- **Date:** 2026-12-22
- **Milestone:** M2
- **Builds on:** [ADR-0044](0044-gabes-ticket-payment-and-design.md), [ADR-0042](0042-gabes-site-design-engine.md)

## Context

The owner asked for four things about the movie ticket of ADR-0044:

- Its design should change with the film: a Christmas film's ticket is not a horror film's.
- The print should be the size of the ticket, not an A4 page with a ticket on it.
- The ticket should take the room its content needs. On a phone the visitor's ticket kept the card's shape and cut off the date, the second seat and the code.
- The park's logo should be on it, built in.

The limits stay those of ADR-0044: no new table, no paid service, and the design lives in the site's content document (drafted, then published).

## Decision

### A design per film, in the content document

- `tickets.films` is a list of `{ film, design }`, at most 40. A film is matched by `filmKey(title)`: accents, case and punctuation don't count, so "Le Roi Lion" and "le roi-lion" are the same film.
- `designFor(tickets, title)` gives a film's own design, else the default one. The site's ticket page and the chair tickets printed at the park both use it.
- `withFilmDesign(tickets, title, design | null)` adds, replaces or removes one. A film with no night still keeps its design, so a film shown every year keeps its ticket.
- Reading an older document gives `films: []`. The checks (`contentProblems`) look at each film's design like the default one (`tickets.films.N.design.*`).
- No migration: nights keep their title, and the title is the key.

### The designer

- "Ticket for": the default ticket, then the films of the website's nights (coming ones first), each marked when it has its own.
- A film printing the default says so and offers "Give this film its own ticket" (a copy of the default) and, under Picture, "Use the film's poster". "Back to the default ticket" removes it.
- Each night on the Cinema tab says which ticket it prints and links to it ("Design its ticket").
- The sections fold away (`ah-fold-section`), each with a summary: the paper's size, the colours as swatches (and "hard to read"), "10 of 16 shown", "1 of 3 written". A block's size, alignment and colour open one block at a time.

### The size it takes, and the size it prints at

- The paper's shape is the least a ticket takes; more content makes it taller (`min-block-size` from the paper's ratio, no fixed `aspect-ratio`, nothing hidden).
- `GsTicket.printedSize()` measures the drawn ticket and gives its size in millimetres: the paper's width, and the paper's height or more.
- `printTicketPages(size)` prints one ticket a page at that size (`@page { size: W H; margin: 0 }`, set for the print only and removed after it). The designer's test print and the chair tickets use the largest ticket's size. The chair sheet keeps "A4 sheets, to cut" as a choice, remembered on the phone.
- The designer says "Prints at W × H mm", and warns when the content made a card taller than its paper.
- The code is never broken over two lines; in the tear-off side it shrinks to fit.

### The logo

The owner's logo (given 2026-12-22) is in the repo: `libs/products/gabes/site-ui/src/brand/gabes-adventure-logo.png`, served at `/brand/` by both apps. It is:

- the site's header and footer, and both apps' favicons and icons;
- the team app's header mark;
- the ticket's logo block, on by default (`BUILT_IN_LOGO`), unless the owner uploads another. `siteLogo(content)` picks it.

## Consequences

- A film renamed between nights is a new film for its ticket: the designer lists it again, and the old name keeps its design until removed.
- Printing at the ticket's size relies on the browser offering that paper size. Office printers may still scale it onto A4, which is why the chair sheet keeps A4 sheets to cut.
- The design document grows by one design per film (a few hundred bytes each); 40 films is far below the content document's size.

## Addendum (2026-12-22): a ticket that reads like one, and its printed page

The owner printed a visitor's ticket from the website (`/en/billet`) and asked for it to look more professional. The PDF showed the logo in a white box, the night's time pushed to its own line, two clocks ("20:30" and "Pay by 07:33 PM"), "Pay by" said twice next to "Pay at the gate", details with no labels, and the screen's "keep this page" line on paper.

**On every ticket** (`gs-ticket`: the website, the park's chair tickets, the designer's preview):

- A small label over each detail: Showing, Area, Admits, Price, Name, Payment (`ticketFieldLabel`, `DETAIL_LABELS`, in the three languages). The film is the title and has none.
- A run of two or more short details (`DETAIL_FIELDS`: zone, people, price, name, pay) is set two by two under a rule. The logo directly followed by the park's name sit side by side.
- One clock: `ticketWhen(startsAt, lang)` gives every ticket's night ("Wednesday 30 December · 20:30", 24-hour, Tunis time), and `payByLabel` is 24-hour too. The time after the last " · " never leaves its day.
- `data-paper` (`darkPaper(paper)`): on dark paper the logo sits on a white plate, and on light paper it is blended in (`mix-blend-mode: multiply`), so an uploaded JPG's white background disappears.
- The type is a little smaller (about 36 characters across an A6).
- The lettering is shipped, not hoped for: both apps and the Storybook bundle Oswald (`display`; Bebas Neue, first in the old list, has no lowercase) and Nunito (`rounded`), both SIL Open Font License, fetched only when a ticket uses them. The owner's print came from Chrome on Android, which has neither and printed plain text. `sans` now names the bundled `Inter Variable`.

**The website's printed page** (`TicketCard`, print only):

- On top, the park's logo, name and "Movie ticket", with its address and the phone, WhatsApp or email set in the Contact tab.
- The ticket at its paper's width (148 mm for an A6) in a dashed frame to cut along.
- "Good to know": when and how to pay (only while unpaid; the screen's pay box is not printed), what the QR code does, and who to ask (only when the park has a phone, WhatsApp or email).
- At the foot, the ticket's address.
- The "keep this page" hint and the buttons are not printed. `@page { margin: 12mm }`.
- A ticket with a time to pay and no price shows no "pay at the entrance" price; a night without a time to pay still says it.

e2e: "prints the ticket as a page of its own" (`emulateMedia('print')`: the page's parts, the hidden screen parts, a 148 mm ticket with nothing cut). The team app's test checks the chair tickets' labels and 24-hour time.
