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
- `prepare-hosting.mjs` gets an opt-in `--youtube` flag that adds `https://www.youtube-nocookie.com` to `frame-src`. Only Study Track passes it. (Amended by [ADR-0060](0060-study-track-websites-inside.md): Study Track passes `--sites`, for any `https` website.)
- Where a video was paused isn't tracked yet: that needs YouTube's script in `script-src`.

**A study timer, in both.** Reading or watching runs a timer. **Log** turns it into a study session for the material's main skill, through `StudyActions.logSession` and so `StudyStore.commit`, with a note such as "Read Fluent Python, pp. 40–62".

**The hand-off to StudyLM.**

- Each skill, and the reader and Watch views, have **Study in StudyLM**.
- It opens StudyLM's standalone app at `/roadmap?new=<topic>&domain=<domain>&focus=<notes>&from=studytrack`. The skill's name is the topic, the domain comes from a table in Study Track's domain library, and the focus notes are the skill's materials. (Amended by [ADR-0060](0060-study-track-websites-inside.md): it opens inside Study Track.)
- StudyLM reads those parameters once:
  - if a subject with that title exists, it opens it;
  - otherwise it opens New Subject filled in.
- The learner presses Create, or Create and Generate. StudyLM's own AI (the n8n workflow) builds the roadmap, flashcards and quizzes, and its screens run them.
- Nothing is generated without a press, and nothing from the PDFs leaves the device. (Amended by [ADR-0053](0053-study-track-explain.md): a passage does, when the learner chooses an online AI to explain it.)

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

## Amendment, 2026-12-08: one study session, a Study view, a fuller reader, detailed StudyLM notes

The owner asked for everything to open from the app with its time logged, a reader with more features, and richer notes for StudyLM's roadmaps.

**One study session across the app** (`StudySession`) replaces the per-view timer.

- One material is timed at a time, wherever the learner goes. It survives a reload, kept in `localStorage` like the theme: it is device state and doesn't sync.
- Opening a book, playing a video or opening a link starts it, unless another material is being timed. Then the view offers "Log it and time this" or "Drop it and time this".
- A first start puts the material in progress.
- A session left running while the app was closed more than ten minutes stops where the app last saw it, so a forgotten tab doesn't log hours.
- **Log** still goes through `StudyActions.logSession`, so `StudyStore.commit`, with a note written from what was studied ("Read Fluent Python, pp. 40–62", "Watched …", "Studied …"), or the learner's own.
- A bar above every other view shows the session, with Pause and Log, and links back to it.

**A Study view** (`/study/:id`) for every material that isn't a PDF or a video: an Open button that opens the link in a new tab and starts the timer, the material's status, the latest sessions logged on its skill, adding its PDF where it takes one, and the StudyLM hand-off. Material titles now open the material in the app (the reader, the Watch view or the Study view). (Amended by [ADR-0060](0060-study-track-websites-inside.md): a website that allows it opens in the app; the Study view is for the others.)

**The reader** adds:

- the book's contents (pdf.js's outline), and a search across the book with each match in context and highlighted on the page;
- the PDF's own links, laid over the page as real elements: a web address opens in a new tab (http and https only), a link inside the book turns to its page;
- fit page as well as fit width, + / − / 0 and Home / End keys, a zoom kept on the device, full screen where the browser allows it, swipe to turn pages on a touch screen when the page isn't zoomed in, and how far through the book you are.

**Where a video was paused is now tracked**, without YouTube's script. The nocookie player is embedded with `enablejsapi=1` and the page's origin. The page asks it, by `postMessage`, to report its state, and accepts messages only from `https://www.youtube-nocookie.com` and from that frame. The second a single video was left at goes in `place` (now "the page of a book, or the second of a video"). The player starts a few seconds before it, and playing starts the timer. Playlists aren't tracked: their position spans videos.

**Detailed focus notes for StudyLM.** `studyLmFocus` writes the notes in the learner's voice:

- the plan and its phases;
- the skill's place in it, its hours, its gate date and what is logged so far;
- the milestones it must reach and what the phase gate checks;
- the materials still to do, in order, with Fluent Python's chapters;
- where the learner is now, and what comes next;
- how the roadmap should be built.

They are capped at 2,000 characters, dropping the least useful parts first. StudyLM raises its cap to match and shows the notes with their line breaks.

## Amendment, 2026-12-09: a premium reader

The owner asked for a PDF reader on a par with dedicated readers. The reader keeps pdf.js and the device-only rule, and adds the following.

**Pages are laid out continuously** (`PdfPage`, one component per page), or one at a time, one or two across.

- Every page keeps its place at its size, but only pages within two of the one you're on are drawn: canvas, text layer, links. Pages further away let their canvas go.
- A page is drawn off screen and then copied in, so a zoom doesn't flash blank.
- Zoom keeps your place in the page, with + / −, Ctrl and the wheel, or two fingers on a touch screen.

**Around the pages:**

- thumbnails, drawn when they scroll into view;
- the book's own page labels ("iv", "12"), which the page box also accepts;
- turning the pages (rotation);
- reading themes: paper, sepia and night. They are CSS filters on the drawn page, so the PDF isn't changed;
- Back after a link, the contents, a thumbnail or a typed page (Alt+←);
- a keyboard shortcuts dialog (`?`).

The layout, fit, zoom, theme and reading speed are kept on the device. The page you're on is saved a moment after you stop turning, and at once when the tab is hidden or closed.

**Highlights, notes and bookmarks** (`ReaderMarks`):

- Select text on a page and the tools appear beside it: four highlight colours, Note, and Copy.
- A highlight stores the selected text and its boxes in PDF units, so it lands on the words at any zoom or rotation.
- Notes are written on a highlight in the Notes panel. Bookmarks can be named.
- Everything can be copied or downloaded as Markdown.
- Marks are kept in their own IndexedDB database, `studytrack-marks`, one record per book. Like the PDF, they **stay on the device and never sync**, because they quote the book. Removing the PDF leaves them, so adding the PDF again brings them back.

**Search** (`ReaderSearch`):

- match case and whole words;
- a counter ("2 of 31") and next and previous, with Enter, Shift+Enter or F3;
- the current match drawn apart and scrolled into view;
- Ctrl+F opens the book's search instead of the browser's.

Matches are boxed exactly over their words, measured from pdf.js's text layer. Each page's text is read once per visit.

**Read aloud** (`ReaderSpeech`) uses the browser's own `speechSynthesis`. It reads from the page you're on, sentence by sentence, turning the pages as it goes, at a speed you choose. Study Track sends nothing anywhere for it, though a browser may use an online voice.

**The PDF's links** are laid over the page as real links where they are at least 24 px (WCAG 2.5.8). Smaller ones, as on a phone, are pointer-only shortcuts. Every link on the page you're on is also listed full size in the Contents panel, so a keyboard or screen reader reaches each one.

**Still out of scope:**

- drawing and handwriting;
- filling in PDF forms;
- signing PDFs;
- saving marks into the PDF file itself;
- OCR for scanned books. A scanned book has no text to search or select, and the reader says so.

## Amendment, 2026-12-09: an immersive reader

The owner reads with the ReadEra app and wanted the same feel. The reader keeps everything from the amendment above and changes its frame:

- **The book fills the screen.** On `/read/…` the app's header and tabs step aside (`StudyShell.reading`). On a phone the pages run edge to edge with a thin line between them; on a wide screen they keep a small margin.
- **A tap shows or hides the bars**, which float over the page:
  - the top bar: back to Learn, the title, the chapter you're in and the page; read aloud, search, contents, reading settings, and a More menu (notes and bookmarks, thumbnails, the study session, StudyLM, hiding the browser, shortcuts);
  - the bottom bar: the page box, a slider across the book, Back after a jump, bookmark, the session timer and thumbnails.
- Scrolling on puts the bars away. Escape shows and hides them, and they come back whenever one of their buttons takes the focus, so a keyboard never loses them.
- A tap waits 220 ms, so a double tap still selects a word. Page by page, a tap near either edge turns the page, like a swipe.
- **The panels** open as a sheet from the bottom on a phone, and as a drawer between the bars on a wide screen. A tap on the page or Escape closes them.
- The chapter name is the last heading of the book's outline that starts on or before the page you're on (`sectionAt`).
- The icons are the reader's own inline SVGs (`ReaderIcon`), always decorative: each button carries its name.
