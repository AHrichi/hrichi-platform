# ADR-0074: BARQ: five languages for players, a team app that explains itself, and pages that say how it all runs

- Status: Accepted (software only)
- Date: 2026-12-29
- Changes: [ADR-0033](0033-barq-laser-tag.md) (the languages), [ADR-0072](0072-lasertag-two-apps.md) (what the team's tabs show on a phone)

## Context

The owner asked for four things: every language, one round on how both apps look and feel based on research, a team app that explains itself and is easy to look after, and pages inside it about the app (hosting, cost, limits, architecture, reasons) and about the project.

What the research says, and how sure it is:

- **Hidden menus are used less**, and what is in them is found less often. A phone can show about four places; the rest needs a door that says what it is ([NN/g](https://www.nngroup.com/articles/hamburger-menus/)).
- **Tutorials shown up front are skipped or forgotten.** Help works beside the thing it explains ([NN/g](https://www.nngroup.com/articles/onboarding-tutorials/)). So does an empty page that says what comes and how to begin ([NN/g](https://www.nngroup.com/articles/empty-state-interface-design/)).
- **People remember the best moment and the end** ([Laws of UX](https://lawsofux.com/peak-end-rule/)). In laser tag the end is the score.
- Reviews of other laser tag apps praise seeing one's own numbers and complain about sign-in, lost games and crashes. They are opinions, not a survey. **We found no formal study of laser tag players, and nothing about which languages players in Tunisia prefer.** The friends' evenings are where to ask.

## Decision

### 1. Players read it in five languages

Arabic, French, English, Italian and German: the languages the site already has. Each is its own download, so nobody waits for four they don't read, and English comes with the app in case another can't be fetched. The type of the English words makes a missing phrase a build error.

**The team's app stays in English for now.** Its guides are instructions for building and using the gear, where a wrong word can hurt someone, so a person who knows both languages has to write them. `node tools/scripts/lasertag-words.mjs` makes the table they fill in and reads it back.

**Changed the same day: a language joins part by part.** The first version waited until all 14,000 words were there. Now the table has nine parts. A language appears once the four parts that every page needs are whole; the guides, the words, the tour and the two pages about the project join one by one, and stay in English, marked as English, until then. A line whose English has changed loses its translation, because an old instruction is worse than an English one. Until a language is there, the pages say in the reader's language that they are in English.

### 2. The players' app: the score first

- **A game's page** starts with the reader's own result, large, with a picture of it to send; then what they did well, everyone's scores, and all the numbers for who wants them.
- **Home** shows a visitor what it is in three steps, and a player their next evening, their last game and how far the next level is.
- **The same five places for every player**, whatever opens later. A tab that moves is one people press by mistake.

### 3. The team's app: ask, don't search

- **"What do you want to do?"** on Today, and "All pages" among the tabs, open one list of every page, guide and special word. It answers to the words people would type ("change prices", "a kit is broken").
- **A phone shows four places and "All pages".** The Arena and the Workshop are computer work, one press further.
- **Words**: every special term in plain language, with the page where it matters.
- Until a kit is ready, Today starts with the next step of the project instead of an empty counter.
- **A match that couldn't be saved can be saved again.** The service knows a match by its session, start and seed, so sending it twice counts once.

### 4. Two pages about the whole thing

- **How the app runs** (`/venue/app`): the cost, live numbers with the database's size against its limit, a drawing of the parts, each part's place, free limit, what happens when it is full and why it is there, what would cost money later, the choices with what each gives up, and what to do every month. The date the limits were read is on the page.
- **Our project** (`/venue/project`): what it is, the stage it is at, the seven rules we go by, what can stop us, what is ready and what isn't, and the story so far.
- **Private notes** on that page are for the managers only. The app's code is a public file that anyone can download, so amounts and agreements can't be written in it. They live in the database (`venue_notes`), behind the same check as the prices. `rev` counts the saves, so two managers writing at once don't erase each other.

### 5. Words load with the page that needs them

The guides' steps and the arena tools' words left the first download, which went from 194 kB to 185 kB although four pages joined. `TeamI18n.pick` gives a page its own words, and a test fails if a language lacks a piece.

## Alternatives

| Option                                        | Why not                                                                                                   |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Translate the team's app by machine           | Battery, wiring and safety steps that nobody checked                                                      |
| Six tabs on a phone                           | They fit only as icons without words                                                                      |
| The whole report in the app's code            | Anyone could read the figures                                                                             |
| A link from the app to the report             | One more place with its own access; the notes are where the managers already are                          |
| Read the limits from Cloudflare automatically | It needs an access key in the service. The page says when they were read and to look again each half year |

## Consequences

- Migration `0011_project_notes.sql`, applied by the deploy.
- A new phrase for players has to be written five times.
- The limits on "How the app runs" are read by a person. When they are read again, change `CHECKED` in `team/keeping/app-facts.ts`.
- The page counts what the database holds. It can't see how much of the day's share the owner's other apps have used, and says so.
