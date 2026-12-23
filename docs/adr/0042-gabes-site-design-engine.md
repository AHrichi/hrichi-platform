# ADR-0042: Gabes Adventure, a design engine for the public website

- **Status:** Accepted
- **Date:** 2026-12-21
- **Milestone:** M2
- **Builds on:** [ADR-0041](0041-gabes-public-site.md)

## Context

The owner asked for "a more advanced design engine to control how the website is displayed". It should be easy, with drag and drop, ready-made sections, and a way to make new sections.

Before this, the owner could:

- order the home page's nine sections with up and down buttons;
- show or hide each one;
- pick one of three heroes and one of two card styles.

The limits from ADR-0041 still hold:

- It costs nothing.
- The content is one JSON document, saved as a draft and published whole.
- Every text is needed in French, Arabic and English before publishing.

## Decision

### Named choices, not a free canvas

A section's look is four named choices:

- **Background:** its own (`auto`), sand, white, tinted with the season's colour, the season's colour, or night.
- **Width:** narrow, normal or wide.
- **Room around it:** tight, normal or airy.
- **Text:** aligned to the reading side, or centred.

The whole site has two more: the headings' letters (clean, rounded or classic) and the corners (square, soft or round).

There are no colour pickers, sizes in pixels or free positioning. Every combination is designed ahead, so the result:

- stays readable;
- keeps the season's colours (ADR-0041), since "tinted" and "season colour" follow the season;
- works in Arabic from right to left. The headings' letters apply to French and English only: Arabic keeps its own stack.

`auto` and `normal` change nothing, so content saved before this reads exactly as it did.

### The owner's own sections, from ready-made ones

The owner adds a section from six ready-made ones:

- **Announcement:** a banner in the season's colour with a button.
- **Text and photo.**
- **Highlights:** one to six cards.
- **Quote.**
- **Call to action:** a night band with a WhatsApp button.
- **Text.**

Each comes filled with example words in the three languages, so it shows on the page at once and the owner changes what it says. Each section can then:

- switch its layout: text, photo first, photo after, banner, cards or quote;
- carry a photo, cards and a button.

A button goes to one of the site's pages (booking, movie nights, activities, check a booking), WhatsApp, a phone call, or an https address. A WhatsApp or call button shows only once the number is filled in, and the builder says so.

The section is stored in `layout.sections` beside the built-in ones as `{ id: 'custom-…', visible, style, custom }`. A page can have at most 12 of them. `contentProblems` checks them like every other text:

- the title in every language;
- a quote's words;
- each card's title;
- the button's words and its link, with a new problem kind, `bad-link`.

A section without a layout the site can draw is dropped when read, never shown broken.

### The builder

The Layout tab's up/down list became the page builder (`build/website/page-builder.*`):

- **The ready-made sections:** drag one onto the page (a line shows where it will land) or tap it. A tap adds it after the section being edited, or at the end.
- **The page:** the shared reorder list (`ah-reorder-list`) moves a section by dragging its handle with a mouse, pen or finger, by the arrow keys on the focused handle, or by the arrow buttons. Every move is announced. The hero stays first.
- **A sketch of the page:** each section in its background, width, room and alignment, in the colours of the season showing now. It updates with every change; tapping a section opens it.
- **The editor of the picked section:** its look, and for the owner's own sections its words, photo, cards and button, with duplicate and remove.

The sketch is a drawing, not the site. A true preview of the draft would need the site to read the draft. The site is on another address, so it would need a sign-in there, and the draft would leave the team app. That stays out until there is a reason to pay for it in complexity.

### On the site

`pageSections(c)` gives the home page's sections in order, the owner's own included. The cinema follows `shownSections` (a hidden cinema stays hidden). The home page puts each section in a `.blk` wrapper that carries the choices as data attributes, and global styles (`styles.scss`) apply them. `gs-custom-section` draws the owner's sections.

The shell sets `data-font` and `data-corners` on `<html>`. `visibleSections`, which the menus follow, still lists only built-in sections.

No database change: the content stays one document under the 256 KB limit.

## Consequences

- The owner composes the home page without help, and nothing they pick can make it unreadable or break it in one language.
- Each new section kind is code: a template in `site-design.ts`, a layout in `gs-custom-section`, and its words in the team app's three languages. That is the price of the guarantees above.
- Only the home page is composed this way. The activity, offer and cinema pages keep their fixed layouts.
