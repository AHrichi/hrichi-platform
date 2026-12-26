# Gabes Adventure how-to videos

Films the demo builds of the two Gabes Adventure apps and writes ten captioned MP4 files in each language: how to run the visitors' website from the team app, and what visitors see. English and French are read aloud; Arabic is captions only, until this computer has an Arabic voice (see [Languages](#languages)).

| File                  | What it shows                                                                   |
| --------------------- | ------------------------------------------------------------------------------- |
| `01-find-your-way`    | The website and the team app, the Visitors area, search, help, language         |
| `02-change-the-words` | The big title in three languages, a missing one, draft, publish                 |
| `03-change-the-look`  | Seasons, the top of the page, the page builder, an announcement                 |
| `04-open-day`         | Announce it, a visitor signs up, the list of who comes                          |
| `05-movie-night`      | Plan a film, its licence, its story, its page on the website                    |
| `06-book-seats`       | A visitor picks seats on a phone, gets the ticket, finds it again               |
| `07-film-evening`     | Tickets and payments, tickets for free chairs, the gate (scan, code, no signal) |
| `08-visit-requests`   | A company asks to come, the team confirms, the calendar, the visitor's answer   |
| `09-camping`          | The camping site, a camp and its plan, a booking, tents, roll call              |
| `10-courses`          | Courses, dates, a request, giving a date, attendance and certificates           |

The videos go to `dist/gabes-demo-videos/<lang>/`, which git ignores. Staff watch them in the team app, on Guides, How-to videos: see [Put them in the app](#put-them-in-the-app).

## Make them

Windows only (the voice is Windows' own, offline), with Google Chrome installed (it does the H.264 and AAC encoding). Nothing is sent anywhere and nothing is paid.

```bash
# Once, in two terminals: the demo builds. Free ports, not the e2e's.
node apps/products/gabes/e2e/start-demo.mjs site 4361
node apps/products/gabes/e2e/start-demo.mjs ops 4362

node tools/gabes-demo-videos/record.mjs                    # all ten in English, about 8 minutes
node tools/gabes-demo-videos/record.mjs --lang fr          # or ar
node tools/gabes-demo-videos/record.mjs --only 5,camping   # by number or part of the name
```

| Option                     | For                                                                                                                  |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `--dry`                    | Only tries the clicks, in seconds. A picture after each line in `.work/<lang>/<name>/`, `stuck.png` where it stopped |
| `--stills 4,12.5`          | Pictures of the finished video at those seconds                                                                      |
| `--keep-film`              | Draws it again from the last filming (a change in `composer/`)                                                       |
| `--jobs 2`                 | How many at once. It films in real time: more than 2 or 3 makes it stutter                                           |
| `--quality 24`             | Lower is better and bigger. `--bitrate` instead, where Chrome has no hardware encoder                                |
| `--site`, `--ops`, `--out` | Other addresses, another folder                                                                                      |

Node warns about `site-paths.ts` (`MODULE_TYPELESS_PACKAGE_JSON`): harmless, the recorder reads the website's own address words from it.

It fails when a click can't be made or a line is never said, and it names the errors a page logged. So `--dry` also says whether the apps still work as the videos show: run it after changing a page.

## Put them in the app

The files are too big for git (189 MB). A GitHub release holds them, and the team app's deploy takes them from there ([ADR-0065](../../docs/adr/0065-gabes-howto-videos-in-the-app.md)).

```bash
node tools/gabes-demo-videos/publish.mjs             # the app's side: pictures, titles, sizes, words
node tools/gabes-demo-videos/publish.mjs --upload    # and a draft release with the thirty files
gh release edit gabes-howto-videos-<date> --draft=false
```

1. Film all ten in the three languages: it wants the thirty files.
2. Run it with `--upload` and commit what it wrote (`published.json`, `app-videos.ts`, `app-video-words.ts`, the pictures). Look at the pictures: `VIDEOS` in `publish.mjs` says at which second each is taken.
3. Open the pull request. **Publish the release before the merge:** the deploy can't read a draft, and stops.

`host.mjs` is the deploy's part. To watch them in the demo, give it the files of this computer:

```bash
node tools/gabes-demo-videos/host.mjs dist/e2e/gabes-ops --from dist/gabes-demo-videos
```

A new video also needs its id in `app-video.model.ts`, with the pages whose "?" offers it.

## How it works

- `words.<lang>.mjs`: everything said, shown and typed. The caption is the line that is read.
- `episodes.mjs`: what the hand does during each line, the same in every language. `s.say('publish', () => s.click(…))` reads the line called `publish` while it clicks, and waits for the longer of the two.
- `stage.mjs`: the hand (moves, clicks, typing, marks, zooms) and the film clock. Loading is cut out.
- `composer/`: a page that draws the frames (window or phone, pointer, captions, cards), encodes them and writes the MP4. In Arabic it is drawn from right to left.
- `speak.ps1`: the voice.

**Two apps, one story.** The demo apps don't talk to each other. When the team publishes something in one, `episodes.mjs` gives the same thing to the website's demo (`gabes-site.demo-published` in its storage: texts, look, open day, films). References and seats are fixed so that they match in both. Every name, price and booking is made up; the note on each title card says so.

**The day is fixed** (12 April 2027, a Monday with no feast near), so a video made again looks the same.

## Languages

One file each, `words.<lang>.mjs`: the lines, the titles, what is typed, and `ui`, the apps' own words for what is clicked. A page or a button renamed in the app is renamed there too, in the lines that name it.

| Language | Voice                                                              |
| -------- | ------------------------------------------------------------------ |
| English  | Microsoft Zira                                                     |
| French   | Microsoft Julie (Hortense and Paul are on Windows too)             |
| Arabic   | None yet: `voice: null`, each caption stays long enough to be read |

**To give Arabic its voice:** in Windows, Settings, Time & language, Speech, Add voices, Arabic. Put the name it gets in `words.ar.mjs` (`voice: 'Microsoft Naayf'`, for example; `speak.ps1` lists the names when it doesn't find one) and film again with `--lang ar`.

The video about the website's words writes its own language first, then the two others (`ORDER` in `episodes.mjs`): its lines `second`, `third` and `thirdSite` name them.
