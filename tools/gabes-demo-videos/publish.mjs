// Gets the finished videos ready for the team app (Guides, How-to videos):
//   node tools/gabes-demo-videos/publish.mjs             the app's side of them
//   node tools/gabes-demo-videos/publish.mjs --upload    and a draft release
//
// It writes, from the MP4 files in dist/gabes-demo-videos/ and the words files:
//   - a small picture of each video, in the team app's public folder;
//   - `app-videos.ts` (titles, length, size) and `app-video-words.ts` (what is
//     said), for the app's pages;
//   - `published.json`: the release that holds the files, with their sums.
//
// The MP4 files are too big for git. They are the assets of a GitHub release,
// and the team app's deploy takes them from there (host.mjs), so the release
// must be published (`gh release edit <tag> --draft=false`) before the merge.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  copyFileSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { parseArgs } from 'node:util';

const { chromium } = createRequire(import.meta.url)('@playwright/test');
const HERE = import.meta.dirname;
const ROOT = join(HERE, '../..');
const LANGS = ['en', 'fr', 'ar'];
/**
 * In the order of the series, with the second that makes a good picture in
 * English, French and Arabic: look at them again after filming.
 */
const VIDEOS = {
  'find-your-way': [32, 31.5, 36.5],
  'change-the-words': [51, 51.5, 48.5],
  'change-the-look': [55.5, 57.5, 55],
  'open-day': [42, 42, 46.5],
  'movie-night': [40, 46.5, 42],
  'book-seats': [17, 17.5, 16.5],
  'film-evening': [36, 37.5, 35],
  'visit-requests': [38, 46.5, 44.5],
  camping: [55, 55.5, 28.5],
  courses: [6, 6, 6],
};

const { values: args } = parseArgs({
  options: {
    from: { type: 'string', default: join(ROOT, 'dist/gabes-demo-videos') },
    tag: { type: 'string', default: '' },
    upload: { type: 'boolean', default: false },
  },
});
const day = new Date().toISOString().slice(0, 10);
const tag = args.tag || `gabes-howto-videos-${day}`;

const words = {};
for (const lang of LANGS)
  words[lang] = (await import(`./words.${lang}.mjs`)).WORDS;

// ------------------------------------------------------------- the files
const names = Object.keys(VIDEOS).map((id, i) => ({
  id,
  file: `${String(i + 1).padStart(2, '0')}-${id}`,
}));
const files = {};
for (const lang of LANGS)
  for (const { file } of names) {
    const data = readFileSync(join(args.from, lang, `${file}.mp4`));
    files[`${lang}/${file}.mp4`] = {
      bytes: data.length,
      sha256: createHash('sha256').update(data).digest('hex'),
    };
  }

// ---------------------------------------------------- pictures and lengths
// Chrome plays H.264; it only seeks in a file served in ranges, or a blob.
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (path === '/') {
    res.setHeader('content-type', 'text/html');
    res.end('<!doctype html><title>Pictures</title>');
    return;
  }
  if (!files[path.slice(1)]) return void res.writeHead(404).end();
  res.setHeader('content-type', 'video/mp4');
  res.end(readFileSync(join(args.from, path)));
}).listen(0, '127.0.0.1');
await new Promise((done) => server.once('listening', done));

const pictures = join(ROOT, 'apps/products/gabes/ops/public/videos/howto');
rmSync(pictures, { recursive: true, force: true });
const browser = await chromium.launch({ channel: 'chrome' });
const seconds = {};
try {
  const page = await browser.newPage();
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  for (const lang of LANGS) {
    mkdirSync(join(pictures, lang), { recursive: true });
    for (const { id, file } of names) {
      const { length, picture } = await page.evaluate(
        async ({ src, at }) => {
          const blob = await (await fetch(src)).blob();
          const video = document.createElement('video');
          video.muted = true;
          video.src = URL.createObjectURL(blob);
          await new Promise((ok, no) => {
            video.onloadeddata = ok;
            video.onerror = () => no(new Error(`${src} doesn't play`));
          });
          const canvas = new OffscreenCanvas(640, 360);
          const g = canvas.getContext('2d', { willReadFrequently: true });
          g.imageSmoothingQuality = 'high';
          await new Promise((ok) => {
            video.onseeked = ok;
            video.currentTime = at;
          });
          // "seeked" can come before the frame does: until then it draws
          // nothing at all.
          for (let i = 0; i < 50; i++) {
            g.drawImage(video, 0, 0, 640, 360);
            if (g.getImageData(5, 5, 1, 1).data[3]) break;
            await new Promise((ok) => setTimeout(ok, 100));
          }
          if (!g.getImageData(5, 5, 1, 1).data[3])
            throw new Error(`${src} shows nothing at ${at} s`);
          const out = await canvas.convertToBlob({
            type: 'image/webp',
            quality: 0.72,
          });
          URL.revokeObjectURL(video.src);
          return {
            length: video.duration,
            picture: [...new Uint8Array(await out.arrayBuffer())],
          };
        },
        { src: `/${lang}/${file}.mp4`, at: VIDEOS[id][LANGS.indexOf(lang)] },
      );
      writeFileSync(join(pictures, lang, `${file}.webp`), Buffer.from(picture));
      (seconds[id] ??= {})[lang] = Math.round(length);
    }
  }
} finally {
  await browser.close();
  server.close();
}

// ----------------------------------------------------------- the app's data
const each = (of) => Object.fromEntries(LANGS.map((lang) => [lang, of(lang)]));
const note =
  '// Written by tools/gabes-demo-videos/publish.mjs: do not edit by hand.\n';
const data = names.map(({ id, file }) => ({
  id,
  file,
  title: each((l) => words[l].videos[id].title),
  lead: each((l) => words[l].videos[id].lead),
  seconds: seconds[id],
  bytes: each((l) => files[`${l}/${file}.mp4`].bytes),
}));
const lib = join(ROOT, 'libs/products/gabes/feature/src/lib/build/howto');
writeFileSync(
  join(lib, 'app-videos.ts'),
  `${note}import type { AppVideo, AppVideoId } from './app-video.model';
import type { Lang } from '@ah/products/gabes/domain';

/** The languages whose videos are read aloud; the others have captions only. */
export const SPOKEN: Readonly<Record<Lang, boolean>> = ${JSON.stringify(each((l) => !!words[l].voice))};

export const APP_VIDEOS: readonly AppVideo[] = ${JSON.stringify(data)};

export const APP_VIDEO_IDS: readonly AppVideoId[] = APP_VIDEOS.map((v) => v.id);
`,
);
writeFileSync(
  join(lib, 'app-video-words.ts'),
  `${note}import type { Lang } from '@ah/products/gabes/domain';
import type { AppVideoId } from './app-video.model';

/** What each video says, in order: to read when it can't be watched. */
export const APP_VIDEO_WORDS: Readonly<
  Record<AppVideoId, Readonly<Record<Lang, readonly string[]>>>
> = ${JSON.stringify(
    Object.fromEntries(
      names.map(({ id }) => [
        id,
        each((l) => Object.values(words[l].videos[id].lines)),
      ]),
    ),
  )};
`,
);
writeFileSync(
  join(HERE, 'published.json'),
  `${JSON.stringify({ release: tag, files }, null, 2)}\n`,
);
execFileSync(
  'pnpm',
  [
    'exec',
    'prettier',
    '--log-level=warn',
    '--write',
    'tools/gabes-demo-videos/published.json',
    'libs/products/gabes/feature/src/lib/build/howto/app-videos.ts',
    'libs/products/gabes/feature/src/lib/build/howto/app-video-words.ts',
  ],
  { cwd: ROOT, stdio: 'inherit', shell: process.platform === 'win32' },
);
const total = Object.values(files).reduce((sum, f) => sum + f.bytes, 0);
console.log(
  `${Object.keys(files).length} videos, ${(total / 1e6).toFixed(0)} MB, for the release ${tag}.`,
);

// ------------------------------------------------------------- the release
if (args.upload) {
  // Assets have no folders: the language goes in front of the name.
  const flat = join(args.from, '.release');
  rmSync(flat, { recursive: true, force: true });
  mkdirSync(flat, { recursive: true });
  const assets = Object.keys(files).map((path) => {
    const to = join(flat, path.replace('/', '-'));
    copyFileSync(join(args.from, path), to);
    return to;
  });
  execFileSync(
    'gh',
    [
      'release',
      'create',
      tag,
      '--draft',
      '--latest=false',
      '--title',
      `Gabes Adventure: how-to videos (${day})`,
      '--notes',
      'The how-to videos of the Gabes Adventure team app, in English, French and Arabic. Filmed in the demo park: every name, price and booking is made up. The app takes them from here when it is deployed (tools/gabes-demo-videos).',
      ...assets,
    ],
    { cwd: ROOT, stdio: 'inherit' },
  );
  rmSync(flat, { recursive: true, force: true });
  console.log(
    `Draft release ${tag} made. Publish it before the merge: gh release edit ${tag} --draft=false`,
  );
}
