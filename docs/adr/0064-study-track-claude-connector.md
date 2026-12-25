# ADR-0064: Claude reads, adds and updates job applications in Study Track

- **Status:** Accepted
- **Date:** 2026-12-25
- **Milestone:** M2
- **Extends:** [ADR-0063](0063-study-track-follow-up.md) (applications and their texts) and [ADR-0032](0032-sync-spaces.md) (device sync)

## Context

The owner writes applications with Claude, then types the same company, role, link and letter into Study Track by hand. They asked for a way to let Claude add the jobs itself, "like an MCP".

MCP (Model Context Protocol) is how Claude uses another program's tools. Claude reaches a custom connector from Anthropic's servers, over HTTPS. It can't reach a page in a browser, and Study Track keeps its data in the browser. The copy it can reach is the one in the sync server, when device sync is on.

Two things make this delicate. An application holds personal text. And the ads come from websites, so an ad can hold instructions meant for an AI that reads it.

## Decision

**Claude joins as a guest of the sync space, with a key that opens the applications and nothing else.**

### The key

- A linked device makes it (`POST /v1/connectors`), in Your devices, Connect Claude. The app shows it once and keeps no copy; neither does the server.
- It is a signed token of its own kind (`c1.…`, next to the devices' `s1.…`). A key is refused on every device route, and a device's token on `/mcp`.
- **Each app says what a key may reach** (`connector` in its `SyncAppSpec`). Study Track names `application`, `job-track` and `job-text`. An app that names nothing has no keys: SerraCalc, for one.
- It lasts 180 days and isn't renewed by use. After that, a new one is pasted in.
- It is a row among the linked devices, with "applications only", when it was last used and until when it works. Removing the row stops the key at once.
- The row holds the time zone of the device that made it, so that "today" is the owner's day, not the server's.

### The tools

`sync-edge` serves them at `/mcp`, without sessions, through the official SDK (`@modelcontextprotocol/server`). It speaks the 2026-07-28 version of the protocol and the ones before it.

| Tool                    | What it does                                                             |
| ----------------------- | ------------------------------------------------------------------------ |
| `list_applications`     | the applications, each with its next step; only those to do now if asked |
| `get_application`       | one, with its texts and its history                                      |
| `add_application`       | adds one, with its ad, letter, answers and notes                         |
| `update_application`    | its status, the follow-up written, its next step, its details            |
| `save_application_text` | one text; it keeps the one already there unless told otherwise           |

- **The rules are the app's own** (`follow-up.ts`), so Claude and the Jobs screen always give the same next step.
- **No tool deletes an application or empties a field.** What hidden instructions in an ad could still do is make Claude change an application, or replace a saved text, which is then lost. Replacing has to be asked for by name, the tools that change something say so, and Claude asks before using a tool until the owner chooses "Always allow".
- **Saved texts are marked as information, not instructions,** in the server's instructions and in the answer that carries them.
- Adding a second open application at the same company for the same role is refused until the owner says it is another one.
- What a tool writes are ordinary records, stamped by the server. The devices get them at their next sync, and the later edit wins, as between two devices.

### The way in

- `/mcp` takes requests without an `Origin`, or from `claude.ai` and `claude.com`. A page of any other website is refused, with or without a key.
- It has the same limit per address as sync; making a key has the stricter one that joining a space has.
- The log holds a tool's name and whether it worked. Never what it was given, never the key.

## Not chosen

- **Sign-in with OAuth.** It is what Claude's documentation prefers for a connector many people use. This one has a single owner and no accounts, and a key in a header is a supported way in. It would need a login page, a consent page and stored grants, to protect the same thing.
- **A program on the owner's computer** (a local MCP server). It would work only there, not on the phone or claude.ai, and it can't read the browser's storage either.
- **The key in the address** (`/mcp/<key>`). Addresses end up in logs and history.
- **The whole tracker.** The request was the jobs. A wider key would let a hidden instruction in an ad reach the study log.
- **Attaching the CV's file.** Files don't leave the device (ADR-0063). Claude can write down the CV's name.
- **Deleting, with a confirmation.** Claude asks before using a tool, until the owner chooses "Always allow". Deleting takes two taps in the app.

## Consequences

- **What Claude reads goes to Anthropic,** as part of the chat. The panel says so before the key is made.
- **Whoever has the key can read and change the applications** until it is removed or expires. The panel says that too.
- **A key outlives the device that made it.** Removing a lost laptop doesn't remove the keys it made, but they are in the same list, each with its own Remove. Deleting the cloud copy ends them all.
- It needs device sync, and it costs nothing: the same Worker, the same database, both on Cloudflare's free plan.
- The database has a new column (`0002_connectors.sql`). The deploy applies migrations before the Worker, and the earlier Worker ignores the column.
- `sync-edge` grew to 202 KiB compressed; the free plan's limit is 3 MB.
- The devices panel now loads after the first screen (`@defer`), so the Plan view's first download is smaller than before.
- Claude sees an edit made in the app only once that device has synced, and the app shows Claude's at its next sync: when it opens, when it comes back to the front, or every five minutes.
