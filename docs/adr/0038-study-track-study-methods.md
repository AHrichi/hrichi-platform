# ADR-0038: Study Track's study methods: recall, spaced review, focus blocks, an honest timer

- **Status:** Accepted
- **Date:** 2026-12-18
- **Milestone:** M2

## Context

Study Track (ADR-0034) tracks study well: hours, the plan, the library and its timer (ADR-0036). It didn't help the owner remember what he studied. The reader's strongest tools were highlighting and rereading, which the main review of study techniques rates low (Dunlosky et al. 2013). That review rates two techniques highest: **practice testing** and **distributed practice**. Study Track had neither.

The owner asked for:

- timers like the Pomodoro technique;
- other proven techniques, such as active recall;
- a timer that stops when he leaves the app while reading in it, unless he allows it, with a pop-up to ask, so the logs are accurate;
- a lock that keeps him from opening other things while studying.

What the research says, briefly:

- Testing yourself beats rereading, and spacing the tests out beats massing them. Retrieval with no feedback does little, so every card shows its answer.
- Fixed Pomodoro breaks are about as good as breaks taken when tired (Biwer et al. 2023), and a 2025 follow-up found no overall difference between Pomodoro, Flowtime and self-chosen breaks. A fixed rhythm mainly helps to start, and to take breaks at all.
- People judge what they know poorly while the answer is in sight (Koriat and Bjork). Asking for confidence before showing the answer gives a truer measure.
- Interleaving (mixing topics) often helps, but not always.
- A web page cannot block other apps or sites. Only the operating system can.

## Decision

**Recall before Log.** Every Log of a timed session opens a step that asks "What do you remember?", with the book closed. What is written is kept on the log (`r`, at most 1,000 characters). The step can also leave up to five questions with answers. All of it is optional: Log works with the box empty.

**Review cards on an FSRS schedule.**

- A card has a skill, a question, an answer, its source material and its schedule.
- The scheduler is **FSRS-5** with its default weights, the open scheduler Anki uses, written in `review.ts` (no dependency). It aims at 90% recall, sets a new card's first review for tomorrow, keeps Again < Hard < Good < Easy at least a day apart, and caps any interval at a year.
- Cards come from:
  - the recall step;
  - the Review view's Add a card;
  - each skill marked done (`rv<n>`: "From memory: the main ideas of #n…", checked against its milestones);
  - each Fluent Python chapter ticked (`fp<n>`).

  Their fixed ids mean two devices make one card. Reopening a skill, or unticking a chapter, removes its card only if it was never reviewed.

- Before the answer, the learner says "I know it" or "Not sure". The card counts the times they were sure (`ok`) and the times they were sure and then wrong (`bad`). Review shows the share remembered and the share "right when sure".
- Due cards of different skills take turns (interleaved), the longest overdue first.
- A new **Review** view, the seventh tab, last so keys 1 to 6 keep their views. The tab shows how many cards are due. On a phone that count sits on the tab's corner. Today has a Review card.
- Cards are a new synced record kind, `card` (8 KB). The `log` kind grew to 8 KB for the recall. Sync spaces hold 5,000 records, shared with logs, tasks and history, so cards are capped at **1,500**.
- Cards are the learner's own words. Nothing from a PDF goes into them, so ADR-0036's rule (nothing from a PDF leaves the device) holds. Turning highlights into cards is left out for that reason.

**Focus modes on the study timer.** The learner picks one; the choice and the chime are device settings, like the theme.

| Mode     | Block           | Break                                              |
| -------- | --------------- | -------------------------------------------------- |
| Free     | none            | a fifth of the work done, 1 to 15 min, when chosen |
| Pomodoro | 25 min          | 5 min, 15 min after every fourth block             |
| Deep     | 50 min          | 10 min                                             |
| Flowtime | until they stop | a fifth of the work done, 1 to 15 min              |

A block ends at its length even when a background tab ticks late, and a break isn't study time. The chime is made with Web Audio, so there is no file to fetch, and a phone also buzzes. A polite live region says once that a break started and once that it ended, so the countdown isn't read out every second.

**An honest timer: the away check.**

- When the app goes out of sight (`visibilitychange`) with the timer running, the time is noted. Back within a minute, nothing happens. After longer, the timer stops where the learner left and a dialog asks "Were you studying?":
  - count the time;
  - leave it out and time on;
  - keep the timer stopped.
- A session can **keep timing when the learner leaves the app**, for a paper book or another tab. It is on by default for a link studied in another tab (the Study view) and off for a book or a video in the app. The dialog can also turn it on.
- The same holds across a reload or a closed tab: the time left is kept, and the question waits.
- A focus block doesn't end while the learner is away, so its end can't log that time unasked. Time they then count is kept whole: if it passes the block's length, that block is done and a new one starts.

**Focus lock.** A session can be locked from its study panel:

- the view goes full screen and the header and tabs step aside;
- leaving the view (a link, Back) asks first, through a `canDeactivate` guard and a dialog;
- closing or reloading the tab asks through `beforeunload`;
- time away is always asked about.

Logging or discarding the session unlocks it. The panel says plainly that a web page can't block other apps, and points to Android's screen pinning, which can.

## Consequences

- Study Track now asks for effort when a session ends. Rereading and highlighting stay, and the recall step is one tap to skip.
- `TrackState` has `cards`. Older backups and the single-page tracker's restore with none. A device on an older version ignores `card` records. Like #35, it may not fetch them again after it updates, so update every device before writing cards.
- The `card` and longer `log` kinds need the new `sync-edge`. CI deploys both, since `sync-edge` depends on the domain.
- The schedule uses FSRS's default weights, not weights trained on the owner's own reviews. Training them needs hundreds of reviews and the optimizer, which is out of scope.
- The browser decides when a background tab ticks and whether sound may play. Full screen can be refused, and Escape leaves it without unlocking.
- Not built, and possible later: reminders when reviews are due (Web Push through the Worker), cards from highlights (needs the owner's call on ADR-0036), practice problems (Parsons problems, worked examples), and a "built vs read" share on Progress.
