# ADR-0060: Study Track: websites open inside the app

- **Status:** Accepted
- **Date:** 2026-12-24
- **Milestone:** M2

## Context

Books are read in Study Track and videos play in it, but every course and every page of documentation opened in another browser tab ([ADR-0036](0036-study-track-library.md)). So did StudyLM. The owner asked for everything to happen in one app.

A web app can only show another site in a frame, and the browser sets the terms:

- **The site decides.** A header (`X-Frame-Options`, or `frame-ancestors` in its policy) can forbid it. Many do, against clickjacking.
- **A refusal can't be seen by the app.** A refused frame looks like a loaded one from outside.
- **The app can't look inside a site it shows:** not at the text, the page that is open, or the scroll.

All 122 materials were tried in a real browser, in the frame the app uses:

| Materials                                                                   | How they open now     | Count |
| --------------------------------------------------------------------------- | --------------------- | ----- |
| Sites that allow it (react.dev, docs.python.org, docs.spring.io, MOOC.fi …) | in the app            | 44    |
| The owner's System Design course                                            | in the app            | 1     |
| Videos                                                                      | in the app, as before | 14    |
| Sites that refuse (GitHub, Microsoft Learn, SAP, O'Reilly, PortSwigger …)   | in a new tab          | 62    |
| Angular's live tutorial: it shows, but its editor only runs in its own tab  | in a new tab          | 1     |

## Decision

### The site view

- **`/site/:id`** shows the material's site under one slim bar: back, the title and the site's name, Explain, a new tab, the timer, and a menu. The header and the tabs step aside, as in the reader. On a phone the bar stays one row and the side opens as a sheet.
- **Opening it starts the study session** (a new kind, `site`). A site looked at for less than a minute leaves nothing: the material isn't marked as in progress, and opening another one takes its place without a question.
- **The site keeps its place while it is timed.** A browser reloads a frame that leaves the page, so the view lives in the shell, not in the route: elsewhere in the app it is only out of sight. Once its session is logged or dropped, leaving the view closes it. After a reload it starts at its first page, because the app never knew which one was open.
- **StudyLM opens the same way,** at `/studylm/:skill`, with the notes it was given before. Its AI works inside its page for minutes at a time, so it stays loaded, timed or not, while the learner goes back to the book. Each skill has its own, and coming back finds it as it was left. Three stay loaded at most, since each is a whole app in memory: a fourth closes the one not seen for the longest, and what that one was writing. "Start again" in the bar opens it at New Subject with the latest notes.
- **Copies of StudyLM tell each other what they save.** Each holds its subjects in memory and saves them whole, so a copy left open for hours would have written its older version over newer progress. Tabs had the same fault. Now whoever saves a subject or a lesson says so (`BroadcastChannel`), and the others read it again from the database they share.
- **A new version of Study Track waits** while a site or StudyLM is loaded. It used to load itself at the next change of view, which would now lose the learner's page or StudyLM's work. The offer to reload is there meanwhile.
- **Explain can't read the site,** so the learner copies a passage and presses "Paste what you copied". The clipboard is read only on that press, the text is shown first, and nothing is asked about it until the learner asks. If the browser refuses, the box to paste into opens instead.

### Which sites

- **Two lists in the domain** (`sites.ts`): the sites that show, and the ones that refuse, by host. A material leads to the site view or to the Study view from them, so nobody meets a blank frame. The Study view says why a site isn't in the app.
- **A site in neither list,** such as a learner's own link, is tried. Once it has loaded, the view asks "Is it showing?", and the answer is kept on the device. A site moved to its own tab can be asked back.
- **`pnpm check:study-sites`** asks every site again in a real browser and fails when a list is out of date. It is run by hand: other people's sites would fail CI at random.

### Safety

- **The frame is sandboxed.** The site can run, save its own data, open tabs, ask with a dialog and download. It can't take the app's place in the tab. It gets no referrer, but a site that looks can see Study Track's address around it (`ancestorOrigins`), and nothing else.
- **Only `https` addresses, without a name or password in them,** reach the frame, and only through `SiteFrame`. A material's address can't be anything else, and there is no route that shows an address from a link: it would let anyone put a page under this app's bar.
- **`prepare-hosting.mjs` has two new flags.** `--sites` lets a page frame any `https` site; only Study Track passes it. `--framed-by <origin>` lets one named origin show the app; StudyLM and the portfolio pass it for Study Track. Every other app still refuses to be framed, and so does Study Track.
- **No address bar and no padlock.** The app doesn't know where a site has gone inside its frame, so it doesn't claim to. The side says it, and advises a new tab to sign in.

Not chosen:

- **a proxy or a browser extension that removes the sites' refusal:** it would break a protection that is theirs to set, and sign-ins with it;
- **a popup window beside the app:** phones have none, and on a computer it is one more window to arrange;
- **a native app around the web one:** it could show more sites, but every update would have to be installed by hand on each device;
- **the browser's own split view** as the main way: Chrome on a computer can put a link beside the app, but that takes a right-click the app can't do for the learner. The Study view mentions it where the browser has it.

## Consequences

- 59 of the 122 materials are studied without leaving the app. For the other 63 the app opens a tab, times it, and says why.
- **What a site saves in the app is usually apart from its own tab.** Browsers keep the two separate. Progress saved by the page itself (`localStorage`) lasts; cookies without `SameSite=None` don't, so some cookie notices come back and a sign-in may not hold. The platform's own apps share one site, so StudyLM and the System Design course have the same data here and there.
- **StudyLM's notifications are turned on in its own tab.** Browsers never ask for that permission inside a frame, and StudyLM now says so there. A daily reminder that is already on keeps coming. The notice that its AI has finished can't show from inside Study Track.
- Links inside a PDF and "Open it on YouTube" still open a new tab. A PDF's links can lead anywhere, and there is no material behind them to time.
- Pages opened inside a site add steps to the browser's Back. After the site is dropped, a few Back presses can lead to the same view.
- StudyLM and the portfolio must be deployed with this version. Until they are, their frame is refused.
- A site can change its mind at any time. The lists then lag until someone runs the check, and until then the learner sees the browser's refusal, with "New tab" in the bar and "Always use a new tab" in the menu.
