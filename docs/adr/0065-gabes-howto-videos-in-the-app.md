# ADR-0065: The how-to videos play inside the Gabes team app

- **Status:** Accepted
- **Date:** 2026-12-26
- **Milestone:** M2
- **Extends:** [ADR-0040](0040-gabes-guides-hub.md) (the guides) and [ADR-0052](0052-gabes-first-glance.md) (the "?" on every page)

## Context

Thirty short videos show how to run the visitors' website from the team app: ten each in English, French and Arabic ([`tools/gabes-demo-videos/`](../../tools/gabes-demo-videos/README.md)). They were files on one computer. The owner wants them on the platform.

- They weigh 189 MB, 4 to 10 MB each. The repository is 52 MB, and git keeps every version for ever.
- The hosting must stay free. Cloudflare Workers takes files up to 25 MiB with the app, at no cost.
- It answers a request for part of a file with the whole file. An iPhone refuses to play a video served that way.
- The staff read three languages, often on a phone's data plan, sometimes with no signal.

## Decision

**The videos are part of the app, on Guides, How-to videos. Their files stay out of git: a GitHub release holds them, and the app's deploy takes them from there.**

### In the app

- `/guides/howto` has two tabs: **The app and the website** (ours, first) and **Building work** (`?tab=build`, the checked YouTube videos of ADR-0037).
- Each video has its own page, `/guides/howto/<id>`, so it can be linked: the "?" of the page it shows offers it, and the search finds it.
- **Nothing is fetched until Play is pressed.** The size is written beside the length. The whole file then comes, with its progress and a Cancel button, and plays from memory. That works on an iPhone and lets people skip through it.
- It starts in the app's language; the two others are one tap away. The Arabic ones say that they have no voice yet.
- What each video says can be read under it: with no signal, or for someone who can't hear it. It opens by itself when the video doesn't come.

### The files

- `publish.mjs` writes what the app needs from the finished videos: a small picture of each, their titles, lengths, sizes and words, and `published.json`, with the release's name and each file's SHA-256.
- `publish.mjs --upload` puts the files in a **draft** release. Someone publishes it, then merges.
- `host.mjs` runs in the team app's deploy, between the headers and `wrangler`. It downloads the files, refuses one whose sum is wrong, and puts them in the build. If it can't, that deploy stops and the version online stays.

## Alternatives considered

- **In git:** four times the repository, and again with each new filming.
- **Git LFS:** its free plan counts downloads by the month, and each build in CI is one.
- **YouTube:** free, but it needs an account, shows other videos around ours, and ties staff training to a third party.
- **Supabase Storage:** the free plan has 1 GB of files and 5 GB of downloads a month, shared with the park's photos.
- **Cloudflare R2:** free at this size, but it needs a payment card on file.

## Consequences

- New films need a new release: film, `publish.mjs --upload`, open the pull request, publish the release, merge. Deploying before the release is published fails, loudly.
- Deleting the release breaks the next deploy of the team app, not the version online.
- The files are public, as the repository is. Everything in them is made up, and the videos say so.
- They aren't kept for offline use: too big for a phone. Their words are.
- The build tests check the pictures, sizes and words, not the videos themselves: the deploy checks those.
