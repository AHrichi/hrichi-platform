# ADR-0062: StudyLM writes a whole roadmap, and says what to study today

- **Status:** Accepted
- **Date:** 2026-12-25
- **Extends:** [ADR-0023](0023-studylm-lesson-generation.md) (generation) and [ADR-0061](0061-studylm-guided-lessons.md) (lessons)

## Context

The owner asked for flashcards and quizzes in bulk, for the app to be better at making things stick, and for an n8n workflow that wastes less and uses current sources. What was there:

- Bulk writing covered lessons only, in fixed batches. A busy model lost its lesson, and sections nobody had approved were counted but never written.
- Ratings only moved a counter. No card had a date, so nothing said what to review.
- "Submit" in the quiz hid its own button and showed no result. "Reset" cleared the whole subject.
- Cards and questions took two requests per section, without a schema. They cited documents the model had never opened, under the label "verified".
- Two sections' cards could share an id, so rating one card rated another.
- With the service worker in charge, StudyLM's calls to n8n came back as 504 and the AI showed as offline.

## Decision

**Writing**

- **One panel**, on the Roadmap and Lessons screens: choose lessons, flashcards and quizzes, each with how many are missing.
- **Section by section, in roadmap order**, so the first can be studied while the rest is written. Everything is saved as it arrives; starting again goes on where it stopped.
- **Two lanes**, as the workflow has. A lesson takes both, a section's practice takes one.
- **When every free model is busy the run waits** (20, 45, 60, then 120 seconds; free quotas are per minute) and says when it goes on. Still busy after that: it stops and says so, because the daily quota is then the likely cause.
- **Cards and questions come from one request**, so the pages are read once.

**Sources**

- The workflow gives the section's official pages to Gemini's URL context, which is free, and asks for JSON to a schema in the same call. If that fails, the older ladder answers without pages.
- Flash-Lite reads them, not Flash: the free tier allows Flash 20 requests a day, about ten sections, and the learner's other automations share them.
- The app says "Written from" only for a page the reply lists as read. Other official links are "Read more". Material written without a page says it comes from the AI's memory and may be wrong: in the first run on the real models, a set on Angular signals written that way marked an invented API right and the real one wrong. The same section written from the pages had it right.
- **A lesson's plan brings back facts for its screens.** Letting each of a lesson's dozen screens open the pages would spend the free tier on reading. So the one call that reads them returns up to 14 short facts beside the plan, copied from the pages, and every screen is written from those, on Groq. The facts are kept with the lesson's draft, for a screen written again later. The outline's format doesn't change, so saved lessons and older apps are not affected. A lesson says which pages it was written from, or that the AI wrote it from memory; lessons written before this say the latter.
- **A page counts as read only when it is about the section.** Half the addresses in a real Angular roadmap didn't exist. That site then shows its home page, Gemini reports it as opened, and the model wrote "facts" from memory under that page's name, one of them false. So a reply that read pages starts with each page's own heading and whether it is on topic, and the workflow drops the rest. Asked that way, the model judged six test pages out of six correctly. It remains the model's word: Google Search, which could find the right page, isn't free on these models, and this server doesn't fetch pages itself.
- **The app also offers the page above, and related ones.** For `/guide/signals/derived`, which doesn't exist, it adds `/guide/signals`, which does, then pages of other sections on the same words, three in all. The model that reads them says which are about the section, so an extra page does no harm. A real lesson on a section with no page of its own was written from the page above.
- **Reading gets three tries.** Gemini often answers "high demand" within seconds, and the page call had one try, so lessons were quietly written from memory: 5 of 7 calls within ten minutes on 2026-12-25. Those lessons had more mistakes than the ones written from pages.
- **Then the app waits, and never writes from memory unasked.** Three quick tries aren't enough when the model is in demand for minutes. So the workflow answers `PAGES_BUSY` at once instead of spending the other models on a text that is often wrong. The app says when it tries again (after 30, 60 and 120 seconds), and only then offers "Write it from memory". Cards and quizzes do the same on their section, and a bulk run waits for all its work together and offers it for the rest. The app asks for this with `waitForPages`, so older copies of it keep getting an answer, and an older workflow ignores it. A failure that waiting can't cure (a refused request, a reply that doesn't fit) still goes on from memory, and says so.
- Google Search grounding was left out: it isn't free on current Gemini models.

**A second look**

- **A plan is shortened, or asked for once more, before it is refused.** One note to the AI of 271 characters, where 240 fit, used to cost the whole lesson.
- **Questions and code walkthroughs are proofread before the learner sees them**, one call each, through `block-repair` with the facts. In five real lessons, small models marked a working option wrong, marked a false statement right, invented an import path and miscounted lines. The proofreading corrected the first two and the lines. It corrects the import path only sometimes, although the prompts also ask for the import line among the facts, and for no import the AI isn't sure of. So the app cuts an Angular path that doesn't exist back to its package, from the list of real entry points (`real-imports.ts`).
- It is one try. If the models are busy, or the reply doesn't fit or numbers the options (a small model got the numbers wrong), the block stays as it was written.
- **Code the app runs is run once before it is kept.** A trace that imports a library fits the format and then shows an error. It goes back once for plain JavaScript, and is left out if that fails too.

**Studying**

- **FSRS** (`ts-fsrs`, as in Study Track) schedules cards. Older mastery counts become a plausible starting memory, so nothing is lost.
- **A review is a sitting:** think, show the answer, rate. Ratings show when the card would come back, and appear only after the answer. "Again" brings the card back three cards later. 15 new cards a day, 40 cards a sitting.
- **Today** lists what to do in the order that helps most: cards about to be forgotten, quiz mistakes, the next lesson, new cards.
- **The quiz ends with a result**, what was missed by section, and a retry of the mistakes only.

## Consequences

- The workflow must be re-imported into n8n ([how](../studylm/ai-workflow.md#re-importing)). Until then the app notices the older one (no `features` in its `ping`) and uses the two older actions.
- In the portfolio's demo, one click writes at most three pieces: visitors share one free quota.
- Regenerating a section's cards keeps those that were rated, bookmarked or written by hand.
- A rewritten roadmap keeps a section's id when its title is unchanged, and gives any other section an id never used before. Ids were positions, so an old lesson and its cards could open under a new topic. A renamed section counts as new: its old cards stay in the deck, without a section.
- The Learning Engine link still sends ratings to the engine. Its schedule and StudyLM's own are separate.
- FSRS adds one package to StudyLM's bundle.
