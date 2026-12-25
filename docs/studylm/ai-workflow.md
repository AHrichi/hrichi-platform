# StudyLM and its n8n workflow

StudyLM calls this action when a learner presses **Write a Lesson** on a roadmap section, and for feedback on self-explanations (ADR-0023). If the workflow in n8n predates the action, StudyLM asks you to re-import it.

StudyLM's AI runs in the n8n workflow defined by `tools/scripts/update-studylm-workflow.mjs`, which writes `tools/scripts/studylm_workflow.json`. The `study-synthesizer` webhook has these actions:

| Action                                                 | For                                                                        |
| ------------------------------------------------------ | -------------------------------------------------------------------------- |
| `ping`                                                 | Is it up, and what can it do: `version` (2) and `features`                 |
| `generate_roadmap`                                     | A subject's sections                                                       |
| `generate_section_practice`                            | A section's flashcards and quiz, in one request (ADR-0062)                 |
| `generate_section_flashcards`, `generate_section_quiz` | The same, one kind at a time; used when `ping` lists no `section-practice` |
| `generate_lesson_part`                                 | Lessons, described below                                                   |
| `elaborate_concept`                                    | Hints and simpler explanations. A hint never receives the answer           |
| `evaluate_answer`                                      | Feedback on a written answer                                               |
| `synthesize_sources`                                   | An overview of the learner's own sources                                   |

An action it doesn't know is answered with `BAD_INPUT`.

## Cards and quizzes

```json
{
  "action": "generate_section_practice",
  "subject": "React",
  "domain": "frontend-frameworks",
  "branchTitle": "Rendering",
  "section": {
    "code": "1.2",
    "title": "...",
    "officialDocs": [{ "url": "..." }]
  },
  "cards": 0,
  "lane": 0
}
```

`cards: 0` or `questions: 0` leaves that kind out. `lane` (0 or 1) picks the model to start on, so two requests at once draw on two budgets. The reply holds `flashcards`, `quiz`, `provider` and `readPages`. When every model is busy it is `{ "success": false, "code": "AI_FAILOVER_EXHAUSTED" }`, which the app waits for. `waitForPages: true`, also taken beside a lesson outline's `input`, is explained below.

## Reading the official pages

A practice request, and a lesson outline with `pages`, first goes to Gemini 3.5 Flash-Lite with [URL context](https://ai.google.dev/gemini-api/docs/url-context) and the task's schema. It opens up to three public `https` pages. The app picks them with `pagesFor` (`domain`): the section's own, the page above, then pages of other sections on the same words. `readPages` lists the ones it really opened, and only those are shown as a source. It gets three tries of up to 25 seconds, five seconds apart, because Gemini is often busy for a moment. The models that can't open a page are not told of any.

What happens when the pages can't be read depends on why:

| Why                                                                      | With `waitForPages: true`                      | Without it (older apps, or "Write it from memory") |
| ------------------------------------------------------------------------ | ---------------------------------------------- | -------------------------------------------------- |
| Gemini is busy, limited or silent (408, 429, 5xx, a timeout) three times | `PAGES_BUSY` at once; no other model is called | The ladder below answers without pages             |
| Gemini refuses the request (another 4xx), or its reply doesn't fit       | The ladder below answers without pages         | The ladder below answers without pages             |

The app waits 30, 60, then 120 seconds after `PAGES_BUSY` (`whenPagesOpen`), a bulk run 20, 45, 60, then 120 (`BUSY_WAITS_MS`). After that it offers to write without the pages. It marks what was written that way as from memory.

An outline that read its pages also returns `facts`: up to 14 short statements and code examples from them. They come beside `data`, never inside it. The app sends them with every `lesson-block` request, because the models that write the blocks can't open a page. When no page was opened, `facts` is empty.

Every reply that read pages starts with `pages`: each address, the page's own heading, and `onTopic`. A wrong address on some sites (Angular, NestJS) shows the home page, which Gemini reports as opened. `readPages` lists only pages that opened and are on topic, and `pages` itself is not passed on.

## Who may call it

The webhook answers browsers from the portfolio, StudyLM's own site and local development only (`ALLOWED_ORIGINS` in the generator). This is a browser rule, not a lock: anything else that knows the address can still call it, which is why no prompt or schema can be sent in.

## Lesson requests

```json
{
  "action": "generate_lesson_part",
  "task": "lesson-outline | lesson-block | block-repair | self-explain-feedback",
  "specVersion": 1,
  "input": { "...": "the task's input" }
}
```

The app builds it with `buildGenerateRequest(task, input)` from `@ah/products/studylm/lessons`, which checks the input against `TASK_INPUT_SCHEMAS`:

| Task                    | Input                                                                                                                              | Reply (`data`)         | Check it with               |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ---------------------- | --------------------------- |
| `lesson-outline`        | subject, section title and summary, subtopics, tier, minutes, official pages (optional)                                            | `LessonOutline`        | `validateOutline`           |
| `lesson-block`          | lesson and section titles, intent, tier, kind, block id, brief, ids of the section's checks, neighbouring briefs, facts (optional) | one block of that kind | `validateBlock(data, kind)` |
| `block-repair`          | kind, the block, the issues (`path`, `message`), facts (optional)                                                                  | the corrected block    | `validateBlock(data, kind)` |
| `self-explain-feedback` | prompt, rubric, model answer, the learner's answer                                                                                 | `SelfExplainFeedback`  | `validateFeedback`          |

`block-repair` has two uses: a block that failed the checks, and the second look at every question and code walkthrough (`block-review.ts` in `feature`). So a lesson makes about three to five more calls than it has blocks.

The request carries no prompts and no schemas. The workflow embeds the generated kit (`libs/products/studylm/lessons/src/generated/lesson-kit.json`): a system prompt per task, and per block kind its card, its strict JSON Schema and a real example from the golden lessons. So the open webhook can't be used as a free model proxy, and the app and the workflow can't drift apart.

The workflow puts the input in the user message as data, fenced in `<data>` tags; a `</data>` inside the input is escaped. Inputs over 16,000 characters are refused.

## Reply

```json
{
  "success": true,
  "code": "OK",
  "provider": "Groq LPU (openai/gpt-oss-120b)",
  "specVersion": 1,
  "data": { "...": "the model's JSON" },
  "message": null
}
```

| `code`                  | Meaning                                                                                                                    |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `OK`                    | `data` fits the task's schema. The app still runs the matching validator for the semantic checks.                          |
| `SPEC_MISMATCH`         | The app and the workflow serve different spec versions: re-import the workflow.                                            |
| `BAD_INPUT`             | An unknown task or kind, or input that is missing or too large.                                                            |
| `AI_FAILOVER_EXHAUSTED` | All five models failed, or replied with JSON that doesn't fit the schema. The app waits 20 s, then 60 s, before giving up. |
| `PAGES_BUSY`            | The official pages can't be read for now, and the request said `waitForPages`.                                             |

## Models and failover

Groq's free tier gives each model its own budget of 8K tokens a minute, and a lesson outline alone asks for about 5K. So every request climbs a ladder of five models until one answers with JSON that fits:

| Attempt | Model                                                         | How it gets the schema                                        |
| ------- | ------------------------------------------------------------- | ------------------------------------------------------------- |
| 1–2     | Groq `openai/gpt-oss-120b`, `openai/gpt-oss-20b`              | Strict structured output (`json_schema`), except for outlines |
| 3       | Groq `qwen/qwen3.8-27b`                                       | In the prompt, with `json_object` mode                        |
| 4       | Google `gemini-3.5-flash-lite` (the Google Gemini credential) | In the prompt, with a JSON response type                      |
| 5       | Google `gemini-flash-latest`                                  | In the prompt, with a JSON response type                      |

- **Order.** Groq attempts go 120b, 20b, Qwen. Blocks are written two at a time, one per lane, and lane 1 starts on 20b, so two blocks in flight draw on two budgets. Gemini, on Google's quota, comes last: Flash-Lite, then Flash. Flash allows 20 free requests a day, so it had usually run out, and in high demand it once held a request for 34 s before refusing it. Each Gemini call is retried once after 3 s.
- **Budget.** gpt-oss runs with `reasoning_effort: "low"`, and every call caps its tokens (outline 4,500, block and repair 3,000, feedback 1,500, older actions 6,000), so a call fits the per-minute budget.
- **Checks.** After each attempt, **Check Attempt n** parses the reply and tests it against the task's schema. It first drops keys the schema doesn't have and nulls missing fields that may be null. When Groq refuses a reply for not fitting the schema, the check salvages what it generated from the error. Qwen loops under strict mode, and gpt-oss drops fields from whole outlines under it, so those get the schema in the prompt.
- **Exhausted.** If all five fail, the reply is `AI_FAILOVER_EXHAUSTED`. The app never receives canned content dressed up as AI output.

The other actions climb the same ladder, each with its own schema and a fixed system prompt. The prompt comes first and never changes, so Groq's prompt cache applies: cached tokens don't count towards the limits. A list cut off at the token cap keeps the items that arrived whole.

## Changing the format

1. Change the schemas in `libs/products/studylm/lessons`, and bump `SPEC_VERSION` if a generated lesson or the workflow could notice.
2. Rewrite the generated files: `pnpm nx test product-studylm-lessons -u`.
3. Regenerate the workflow: `node tools/scripts/update-studylm-workflow.mjs`.
4. [Re-import it](#re-importing).

`workflow.spec.ts` fails if the committed workflow embeds an older kit than the code generates. It also runs the workflow's Code nodes along its connections against a fake model. It covers:

- a good reply, and lane 1 starting on another model;
- failover after an unparsable reply, a reply that breaks the schema, or an HTTP error;
- salvaging a reply Groq refused for one stray key;
- the whole ladder down to Gemini, then Flash-Lite, and every model failing;
- outlines going to gpt-oss with the schema in the prompt;
- the official pages being busy, for an app that waits and one that doesn't;
- version and input refusals;
- `ping` and `generate_roadmap` unchanged.

## Re-importing

1. In n8n, open the StudyLM workflow.
2. In the menu at the top right choose **Import from File** and pick `tools/scripts/studylm_workflow.json`. It keeps the same id and the same Groq and Google Gemini credentials.
3. Save and publish it.
4. Wait about a minute: right after a start, n8n can still answer with the older version. Then open **n8n Engine** in StudyLM and test the connection.

To check from a terminal, `ping` should answer with `"version": 2`. That doesn't tell two builds of version 2 apart. For that, export the workflow and compare its nodes with the file in git.

The same without the editor, and without restarting n8n (tried on n8n 2.43.7; the new version answers after about 15 seconds):

```bash
docker cp tools/scripts/studylm_workflow.json n8n:/tmp/studylm.json
docker exec n8n n8n import:workflow --input=/tmp/studylm.json
docker exec n8n n8n publish:workflow --id=DeA78ziIV0C4jZZ9
```

n8n says a restart is needed. For this workflow, which only has a webhook, it isn't.

The stored version can be ahead of the running one for some seconds. On 2026-12-25 a throwaway n8n, restarted right after an import, answered `ping` and seven more requests with the old version. The running one is in n8n's database: `workflow_publication_trigger_status.versionId` must equal `workflow_entity.activeVersionId`.

Testing in a real n8n instance needs a separate throwaway container (for example on port 5679), never the n8n instance you run day to day.
