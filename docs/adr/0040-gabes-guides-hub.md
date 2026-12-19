# ADR-0040: Gabes Adventure, one guides hub and a step runner for any guide

- **Status:** Accepted
- **Date:** 2026-12-19
- **Milestone:** M2

## Context

The owner wants every team member to be able to do any task by following guides and steps (phase 2 of the plan in [ADR-0039](0039-gabes-app-areas.md)). The app already holds what the team needs to know, but in separate places and shapes:

- 29 safety guides (wear, before, steps, never);
- 39 knot and gear cards (when, steps, checks, never, limits);
- 39 how-to videos;
- the 8-step build walk.

A crew member had to know which page held the answer, and every guide was a long page to scroll with gloves on.

## Decision

**One shape for every guide.** `domain/src/lib/build/procedures.ts` turns each safety guide and each knot or gear card with steps into a `Procedure`:

- what to wear;
- what to check before;
- the steps;
- the checks after;
- what never to do;
- the page with the whole card.

There are 68 in all. Nothing is reworded: the words are the cards' own. Look-alike cards have no steps and stay on their page. The build walk keeps its own page, because it ticks itself from what is recorded.

**One search.** The Guides area's page (`/guides`) searches every procedure by every word typed, in all three languages at once, since a crew member may know a word only in French. The search folds case, Latin accents, Arabic short vowels and tatweel, the forms of alef, final yeh, teh marbuta and Arabic-Indic digits. So "echelle" finds "Échelle", and "سلم" finds "السلّم". Matches in the title come first. Below the search, the page offers the guide last left unfinished on this phone, and a tile per kind of guide.

**A step runner for any guide** (`/guides/do/:id`):

1. **Get ready:** what to wear and the checks before, each a large tick (`ah-check-item`, new in `@ah/ui`). Start stays off until every one is ticked. What never to do is shown here.
2. **The steps,** one at a time in large type, with Back and Next.
3. **The checks after,** each ticked before Done.
4. **Done,** with the time, "Do it again" and the whole card.

The reader's focus moves to each stage's heading. While the runner is open the screen stays on (Screen Wake Lock, where the browser has it). A guide or card not yet approved by the owner in the reader's language says so, in the hub and in the runner, as its own page does. The safety guide and knot card pages link to the runner.

**The phone keeps the place.** Where each guide was left (stage, ticks) is kept on this phone (`gabes.guides.runs`, the last 20), so someone who puts the phone away at height picks up at the same step. Nothing goes to the server: recording who did what, and when, belongs to tasks (phase 3), which need a new kind of record and the owner's go-ahead.

## Consequences

- A new guide or card appears in the search and the runner with no work on those screens.
- "Done" is only on the phone until tasks exist; the done screen says so.
- The search index is built on the first search, not at load. Procedures ship with the knots' entry point (`@ah/products/gabes/domain/howto`), so they stay out of the first download.
- Safety guides and knot cards are still drafts until the owner approves each one in each language.
- Phase 3 (tasks) can point a task at a procedure id and reuse the runner as it is.
