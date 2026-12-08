# ADR-0036: Study Track's library: your PDFs on the device, YouTube in the app, a hand-off to StudyLM

- **Status:** Accepted
- **Date:** 2026-12-08
- **Milestone:** M2

## Context

The owner wants to do all the studying inside Study Track (ADR-0034):

- read the books he owns, and the ones he buys later, as PDFs;
- watch the plan's YouTube courses;
- have StudyLM (ADR-0021 to 0023) build a roadmap, flashcards and quizzes for what he is studying.

Constraints:

- Zero cost.
- Sync spaces (ADR-0032) cap a record at 128 KB and a space at 20 MB, so they can't carry books.
- The CSP is shared by every app (`prepare-hosting.mjs`) and must fit Cloudflare's 2,000-character `_headers` line.
- Android Chrome doesn't show a PDF inside a page; it downloads it.

The owner chose two things on 2026-12-08:

- PDFs stay **on each device** (over a private R2 bucket);
- StudyLM is reached **by a hand-off**, not by copying its practice screens into Study Track.

## Decision

**PDFs on the device.**

- A PDF is attached to a material: a book or an article from the plan, or any material the learner added except a video. Online docs and courses are read where they are.
- It is kept in IndexedDB (`studytrack-files`, one blob per material id), never synced and never sent anywhere.
- The app asks the browser to keep its storage (`navigator.storage.persist()`), so books aren't evicted, and shows the space used.
- Removing the PDF, or the material, frees it.
- On another device, the material says "Add your PDF on this device".

**A reader inside the app, on pdf.js.**

- `pdfjs-dist` (Apache-2.0, Mozilla) is loaded only when a book opens. Its worker and standard fonts are copied into the build under `pdfjs/` and served from `'self'`.
- No `unsafe-eval` and no `wasm-unsafe-eval`. pdf.js 6 has no eval path, and wasm is off (`useWasm: false`). JPEG 2000 and JBIG2 images decode through pdf.js's own JS fallbacks, copied under `pdfjs/wasm/`.
- Each page is a canvas plus pdf.js's text layer, so text can be selected and read by a screen reader.
- Controls: previous and next, a page number, fit to width, zoom, arrow keys.

**Where you are, synced.** A new record kind, `place`, keyed by material id, holds the page you were on. It's small, so it syncs, and a book opens on the laptop where the phone left it. The single-page tracker's backups have no `pl`, so they restore with none.

**YouTube in the app.**

- A material whose link is a YouTube video or playlist plays in a Watch view.
- The player is `youtube-nocookie.com/embed`, and the link is parsed into an id; nothing from the material is put into the page as HTML.
- `prepare-hosting.mjs` gets an opt-in `--youtube` flag that adds `https://www.youtube-nocookie.com` to `frame-src`. Only Study Track passes it.
- Where a video was paused isn't tracked yet: that needs YouTube's script in `script-src`.

**A study timer, in both.** Reading or watching runs a timer. **Log** turns it into a study session for the material's main skill, through `StudyActions.logSession` and so `StudyStore.commit`, with a note such as "Read Fluent Python, pp. 40–62".

**The hand-off to StudyLM.**

- Each skill, and the reader and Watch views, have **Study in StudyLM**.
- It opens StudyLM's standalone app at `/roadmap?new=<topic>&domain=<domain>&focus=<notes>&from=studytrack`. The skill's name is the topic, the domain comes from a table in Study Track's domain library, and the focus notes are the skill's materials.
- StudyLM reads those parameters once:
  - if a subject with that title exists, it opens it;
  - otherwise it opens New Subject filled in.
- The learner presses Create, or Create and Generate. StudyLM's own AI (the n8n workflow) builds the roadmap, flashcards and quizzes, and its screens run them.
- Nothing is generated without a press, and nothing from the PDFs leaves the device.

## Consequences

- **Cost:** $0. Books use the device's storage; video comes from YouTube.
- **Each device needs its own copy of a PDF.** That's the price of keeping books off servers. A private R2 bucket per space stays possible later: the PDF store is one service with a small port.
- **Bundle:** pdf.js (about 1 MB with its worker) loads only in the reader. The service worker fetches it lazily, so installing the PWA doesn't download it.
- **Privacy:**
  - YouTube's nocookie player sets no cookies until a video plays.
  - The StudyLM link carries only the skill's name, its domain and material titles, in the query.
- **StudyLM changes:** it reads the hand-off parameters on load and fills in New Subject. That is all.
- **Testing:**
  - Domain: link parsing, the StudyLM link, `place` records.
  - Feature: the PDF store over fake IndexedDB, the timer and logging.
  - StudyLM: the prefill.
  - E2e: attach a small PDF, turn pages, reload and land on the same page, log the time, open a video's Watch view; all axe-clean at phone and laptop width.
