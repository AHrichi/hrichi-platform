# ADR-0047: "Show me the fix": a problem leads to its field, glowing, saying what to add

- **Status:** Accepted
- **Date:** 2026-12-22
- **Milestone:** M2
- **Builds on:** the design system (`@ah/ui`), [ADR-0041](0041-gabes-public-site.md)

## Context

The Website page of Gabes Adventure would not publish while something was wrong, and it said so in a list. But a line read "Open day and coming soon: A date or time is not valid": the owner didn't know which box, in which folded part, or what to write. The owner asked for a click that leads to the missing information, glowing, and for a system other pages and apps can use too.

Two things made it hard:

- The fields are spread over tabs, folded sections and, on the Website page, languages the owner isn't writing in (one box per text).
- The checks already know the exact place (`openDay.to`, `texts.heroTitle.ar`), but the list threw it away to group lines by tab.

## Decision

A small system in `@ah/ui` (`libs/design-system/ui/src/lib/fix/`, global styles in `styles/_fix.scss`):

### The parts

- **`FixLocator`**, provided by the page (`providers: [FixLocator]`):
  - `register(path, element)` holds which field shows which place;
  - `setResolver(fn)` lets the page show the part a place is in first (a tab, a step, a film's ticket), and answer with the place to look for if the field's differs;
  - `go(path, message)` waits for the field (up to a second), opens what folds it, scrolls to it, focuses it and makes it glow with the message. It answers false when no field holds that place.
- **`[ahFixAt]="'openDay.to'"`** on any element says which place it shows. While shown it has the class `ah-fix-on` (an outline and a soft pulse; no pulse with reduced motion) and carries a note, `.ah-fix-note`, with what to add. The note goes inside a block, or just after an input. Typing in it ends both.
- **`ah-fix-list`**: the list. Each line says where (`Open day · Times`), what to do ("The end must come after the start."), and "Show me". The first four show; the rest open on demand. A live region says the message to screen readers.

### Finding the field

Places are dot paths, like the page's data. The field nearest a problem's place wins:

1. the same place;
2. else the deepest field the place is inside (`faq.2` for `faq.2.q.ar`);
3. else the first field inside it, in the page's order (`openDay` finds `openDay.day`).

A name that only starts the same never matches (`faq.21` is not inside `faq.2`).

### Opening what hides it

The field sends `ah-reveal` (a bubbling DOM event, `AH_REVEAL`) before it is shown. `ah-fold-section` and `ah-accordion-item` open on it, without saving that as the person's choice. A `<details>` around it is opened by the locator. Any component of an app may answer it too: the Website page's text box opens the language a problem is in. What is not in the page yet (another tab) is the resolver's to show.

### The cursor

The locator puts it in the field's `[aria-invalid="true"]` control first, then its first visible input, then anything focusable. Components should mark what is wrong with `aria-invalid`, which also helps screen readers.

### On the Website page

- Every field that saves through `setAt('<place>', …)` is tagged with that place (79 fields), and each list item (activity, offer, countdown, question) with its own.
- `website-fixes.ts` words each problem from its kind and place: "Write it in العربية.", "Pick the date.", "A link must start with https://.", or the ticket designer's own message, with the field's name and the language in "where".
- The resolver opens the problem's tab and, for a film's ticket, that film in the designer. The ticket's problems point at the designer's section (colours, blocks, picture).
- The save bar has "What to fix (N)" next to the Publish button it blocks.

## Consequences

- Adopting it elsewhere takes three steps: provide `FixLocator`, tag the fields with their data's paths, list the problems with `ah-fix-list` (or call `go()` from a button). A form whose checks give paths gets it almost for free.
- A field that is not tagged is still reached through its section, if the section is tagged; a place with no field at all makes "Show me" do nothing (`go()` answers false), which the page can report.
- The note is added to the page next to the field, outside Angular's view. It is removed when the glow ends. Nothing Angular renders depends on it.
