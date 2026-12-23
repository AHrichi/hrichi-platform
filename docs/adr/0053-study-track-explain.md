# ADR-0053: Study Track's Explain: an AI beside what you read, on your own machine by default

- **Status:** Accepted
- **Date:** 2026-12-23
- **Milestone:** M2

## Context

While studying, the owner reads a section and asks an AI to simplify it, go deeper or give an example. He does it by hand: he copies the text out of Study Track into a local Ollama or an online AI. He asked for it inside the app, reusing another app of the platform if one fits, and extending it where it doesn't.

What the platform already had:

- **The shared assistant (ADR-0031):** profiles, `handleChat`, a model ladder, a Worker with free online models, and the conversation loop in the browser. It fits, but it lacked four things: a Study Track profile, room for a long passage (its limit was 4 KB of state), a way to reach the reader's own Ollama from a deployed site, and answers that appear as they are written.
- **StudyLM's "elaboration":** hints and deep dives on a roadmap's topics, as structured JSON through n8n. It takes no passage and no follow-up question, so it doesn't fit.
- **WhatsApp's Ollama service:** finding the installed models and ranking them. The ranking moves to the shared engine.

ADR-0036 says that nothing from the owner's PDFs leaves the device. An online AI breaks that rule, so it needs a decision.

Measured on the owner's laptop (GTX 1650 Max-Q, `qwen2.5:7b`, 8,192 tokens of context): about 2 minutes to load the model the first time, then about 90 tokens a second read and 7 to 8 written.

## Decision

**Explain is a panel in the reader, and a fold in the Study and Watch views.** In the reader, the passage is the selected text, the page, or the section (from its heading to the next one, over as many pages as it takes). The other two views can't read a website or a video, so the passage is pasted. One press asks to explain, simplify, go deeper, give an example or quiz; any other question can be typed. The conversation lasts as long as the view, and a new passage starts a new one.

**This device answers unless the learner chooses Online.**

- **This device:** the page talks to Ollama at `127.0.0.1:11434`. The passage never leaves the machine, and it works without a connection.
- **Online:** the passage, where it is from, the material's title, the skill and the conversation go to the assistant's Worker, which asks Groq or Cloudflare. The panel says so where the choice is made. Nothing else is sent: not the rest of the book, the notes or the tracker.
- One never falls back to the other by itself. When Ollama is off, the panel says so and waits.

This amends ADR-0036: a passage leaves the device only after the learner chooses Online and asks.

**The same `handleChat` runs in the browser.** `LocalAi` (`@ah/platform/assistant`) runs the engine in the page with an `OllamaModel`, so the prompt, the checks and the limits are the Worker's. `OllamaModel` uses Ollama's own API, because the OpenAI-compatible one can't set the context size: a long passage would be cut without a word. It streams, keeps the model in memory for 30 minutes, and gives up after 4 minutes without a word. It has no tools, so apps whose assistant acts still use the Worker.

**A profile may set its own limits.** `limits.contextBytes` and `limits.maxOutputTokens`, within the same 48 KB request. Study Track takes 12,000 bytes and 1,000 tokens. A passage is cut at 10,000 bytes, at the end of a sentence, and the panel says that only the start is used. The conversation loop now drops the oldest turns by size as well as by count.

**Nothing an AI writes enters the review cards.** ADR-0038 keeps cards in the learner's own words. An answer can be copied, or saved as the note of the selected text, which stays on the device (ADR-0036).

**The library's views load when opened.** Explain would have added about 25 kB (gzip) to every first load. The reader, Watch and Study are now separate chunks; the service worker still fetches them ahead, so they open offline.

## Consequences

- **The deployed site must be allowed in Ollama.** Ollama answers only `localhost` pages by default. The owner sets `OLLAMA_ORIGINS` to the site's address once per computer. The panel detects a refusal and shows the command. Chrome also asks before a site may reach programs on the device: the panel says so, waits a minute for the answer, and says when the browser refused.
- **A phone has no Ollama,** so there Explain works online only.
- **A 7B model makes mistakes,** most of all when it says what code prints. The prompt asks it not to, and it doesn't always listen. The panel warns about it under the question box.
- The Worker holds one more profile, and Study Track's origins are in `ALLOWED_ORIGINS`. Its rate limits are shared with the other apps.
- Any app can use `LocalAi` and streaming answers, and `<ah-rich-text>` now draws blocks of code.

## Alternatives considered

- **StudyLM's elaboration:** built for topics, not passages, and it depends on n8n running.
- **The Worker with an Ollama ladder:** works only while `wrangler dev` runs on the laptop.
- **A tunnel to the laptop's Ollama:** would send the passage through a third party and expose the model to the internet.
- **Falling back to online when Ollama is off:** easier, but it would send the book's text without a choice.
- **Sending the whole chapter or book:** too slow on the laptop, and more of the book than a question needs.
