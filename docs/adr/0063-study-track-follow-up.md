# ADR-0063: Study Track follows applications up, and keeps what was sent with each

- **Status:** Accepted
- **Date:** 2026-12-25
- **Milestone:** M2
- **Extends:** [ADR-0034](0034-study-track.md) (the tracker and its sync) and [ADR-0059](0059-study-track-job-first.md) (what the numbers say)

## Context

The Jobs view counted applications: a table with a company, a day, a channel and a status. The owner asked it to help with three groups, and to keep what goes with an application:

- jobs applied for, still waiting for an answer;
- jobs that answered;
- jobs whose CV is made but not sent yet;
- the application itself, the cover letter, and maybe the CV.

None of that had a place. An application began on the day it was sent, a reply that wasn't an interview couldn't be noted, and nothing said what to do today.

Three limits shape the answer. A sync space holds records of a set size. An earlier version of the app, still open in a tab or on another device, drops what it doesn't know each time it saves. And files have never left the device (ADR-0036).

## Decision

### Following up

- **Two new statuses:** "Ready to send" and "Got a reply". The list has four groups with their counts: to send, sent, replies, closed. "Applied" now reads "Sent"; its stored value is the same.
- **Every open application has one next step and a day for it** (`jobTask` in `follow-up.ts`):

  | It is                      | The next step                             | Due                    |
  | -------------------------- | ----------------------------------------- | ---------------------- |
  | ready                      | send it                                   | at once                |
  | sent, no answer            | write to them                             | 7 days later           |
  | written to once, no answer | write again                               | 7 days later           |
  | written to twice           | close it as "No reply"                    | 14 days later          |
  | answered                   | answer them                               | at once                |
  | answered, and you wrote    | write again if they go silent             | 7 days later           |
  | at the interview stage     | set its day; read the ad and letter again | from 2 days before     |
  | past the interview's day   | say thank you, and ask what comes next    | the day after          |
  | an offer                   | answer it                                 | at once, or by the day |

  The learner can set another day for any step. Two messages are the most the app suggests: a third rarely changes the answer.

- **"What to do next"** heads the Jobs view, the most pressing first: a person who waits for an answer comes before a message to someone silent. One button notes each step as done ("I sent it", "I wrote to them", "No reply"), with Undo. Today shows the first three while the search is on, and the Jobs tab carries the count.
- **A message to start from,** in French or English: a question about where the application is, or a thank-you after the interview. The app fills in the company, the role and the day. It sends nothing: the learner copies it.
- **The numbers count only what was sent.** An application that is only ready counts neither for the week nor for the odds.

### Keeping the application

- **A page for each application,** `/jobs/:id`: the next step, the cover letter, what was sent (the message, the answers to the form), the ad, notes, the CV, who to write to, and what happened when. The ad is there because it often goes offline before the interview.
- **Texts are saved as they are typed,** up to 12,000 characters each.
- **The CV's file stays on the device where it was added** (IndexedDB, PDF or Word, 10 MB). Only its name syncs, so another device says which CV went out and that the file is elsewhere. It isn't in the backup either. The app removes a file a month after its application is gone, so Undo and a late sync find it.

### Storing it

- **Two new record kinds:** `job-track` (the link, who to write to, the day, the CV's name, the history) and `job-text` (one record for each text). The application's own record keeps its shape, so an earlier version still reads it.
- **On the device, the texts have a key of their own** (`studytrack.job-texts`). An earlier version never writes there, so it can't lose them, and a tick on a to-do doesn't write every letter again. Another open tab has to listen to both keys: a letter that comes by sync changes only this one.
- **`DATA_VERSION` (3) says which version saved last.** ADR-0059 used `PLAN_VERSION` for that, but the plan's number also decides whether recalculated dates still hold (ADR-0058): raising it would have thrown them away. From now on, `PLAN_VERSION` changes with the plan and `DATA_VERSION` with what a tracker holds.
- **A push is cut by weight too.** The sync engine sent up to 50 records at a time. Fifty long letters are more than the server takes in one request, and it would have refused the same batch for ever. Each batch now also stays under the server's limit. SerraCalc and StudyLM use the same engine.
- **Undo leaves later writing alone:** taking a status back doesn't take back a letter written since.

Not chosen:

- syncing the CV's file: it needs storage beside the sync database, and an owner's call (the same one ADR-0036 left open for PDFs);
- writing the letter with an AI: the request was for a place to keep letters, not for a writer;
- reading replies from a mailbox: it needs an account's permission and a server, to save one tap;
- a board with columns to drag cards between: it shows where things stand, not what to do today, and it doesn't fit a phone;
- reminders outside the app: Web Push stays on ADR-0038's list.

## Consequences

- With sync on, letters, answers, ads, notes and the contact reach the sync server, like the rest of the tracker. Anyone with the sync code can read them. CV files don't.
- **`sync-edge` deploys before the app,** as in ADR-0059: it refuses kinds it doesn't know.
- **A device on an earlier version** shows "Ready to send" and "Got a reply" as sent, and counts them so, until it is updated. The new version puts the status back.
- `TrackState` has `jobs`, `jt` and `ver`.
- `ah-segmented-control` has `wrap`: a second row instead of scrolling sideways, for options that carry a count. Off unless asked for.

## Amendment, 2026-12-25: reading the CV and the letter in the app

The owner asked to see the CV and the cover letter without downloading one or scrolling a text box for the other.

- **One viewer for both** (`st-job-papers`), a dialog with a switch between them. It opens from "View CV" and "View letter" on each application in the list, and from View on the application's page.
- **The CV is drawn by pdf.js,** like a book in the reader (ADR-0036): a phone's browser can't show a PDF inside a page. Its text can be selected, its links work, and it can be made larger. A page's styles moved from the reader to the page (`pdf-page.scss`), so both views share them.
- **A Word document isn't shown.** It would need a converter that never gives quite the document that was sent. The viewer says so and offers the download.
- **The file still stays on its device.** Elsewhere the viewer shows the letter, and says where the CV is.
- **The list loads the viewer when it is first opened,** so it adds nothing to the first screen.
