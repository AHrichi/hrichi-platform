# ADR-0061: StudyLM lessons, one screen at a time

- **Status:** Accepted
- **Date:** 2026-12-24
- **Changes:** the lesson player of [ADR-0022](0022-studylm-lesson-player.md); the lesson format of [ADR-0021](0021-studylm-learning-lab.md) stays as it is

## Context

The owner found the lessons hard to use and didn't learn from them. Measured on the built-in binary search lesson:

- It was one page about 7 screens long, on a phone and on a small laptop. The first sentence that teaches sat about 1,010 px down, below badges, a 0 % bar and the objectives.
- One wrong answer marked the right option and showed the explanation, so "Try again" asked nothing. A missed question never came back.
- Every lesson carries recall cards, but the lesson never showed them.
- Autoplay gave each step 2.4 seconds, whether its narration was 4 words or 40.

The research in [the design](../studylm/learning-lab.md) says what helps: short segments at the learner's pace, retrieval, and feedback that leaves the thinking to the learner. The format already supported that. The page didn't.

## Decision

- **One small screen at a time.** `lesson-path.ts`, pure and tested, turns a lesson into screens: an idea with its visual, or one question. Long prose is split at paragraphs. This happens when a lesson is shown, so lessons already written get it too.
- **One main button**, always in reach: Start, Next step, Continue, Skip for now, Finish. It also plays a visual's steps. After a miss, "Try again" leads and "Continue" is quiet.
- **A miss gets another try before the answer.** The right option, the explanation and the AI's feedback wait until the answer is right or the learner asks for it.
- **What was missed or skipped comes back** after the lesson, unanswered. Right at the second try still comes back once.
- **Then the lesson's cards, from memory.** A card not known comes back, three times at most.
- **"I don't get this. Explain it more simply"** sends the words on the screen to the existing `elaborate_concept` action. It shows only when the AI answers.
- **The dashboard steps aside during a lesson.** The bar, figures and tabs are hidden; "All lessons" leads out.
- **The whole lesson on one page** stays, under Contents, for reading ahead or looking something up.
- **The place is part of the progress** (`place`), so it is saved and synced. The field is optional, and progress records accept unknown fields, so an API or a device on the older version keeps working.
- **Steps last as long as their narration takes to read**, with 2.4 seconds as the least.

## Consequences

- The lesson format, the prompts and the n8n workflow don't change.
- A lesson is more presses and less scrolling: 25 to 54 presses for the built-in ones, most of them steps of a visual.
- "Finished" now means the learner reached the end, not that every question was answered.
- `e2e` finishes all seven built-in lessons on a phone with the main button alone. It was added after a question wider than the phone pushed that button off the screen.
- The player's own text is still English only, as before.
