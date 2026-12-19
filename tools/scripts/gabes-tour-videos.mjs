#!/usr/bin/env node
// Records the Gabes app tour's demo videos: one per chapter and language,
// on the demo park (made-up data, no server), at phone size, with the
// wizard walking each step. Writes the videos to the app's public folder
// and the time each step starts and ends to tour-videos.ts, so the app
// can play the right clip while someone takes the same step.
//
//   pnpm nx run product-gabes-ops:esbuild:demo-park
//   node tools/scripts/gabes-tour-videos.mjs [--langs ar,fr,en] [--chapters basics,daily] [--step-ms 3500]
//
// Re-run after the wizard's steps or the screens change for good. Uses
// Playwright's own browser and its ffmpeg to compress (VP9), nothing else.
import { spawn } from 'node:child_process';
import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from '@playwright/test';

const ROOT = process.cwd();
const BUILD = join(ROOT, 'dist/apps/products/gabes/ops-tour/browser');
const OUT = join(ROOT, 'apps/products/gabes/ops/public/videos/tour');
const TIMES = join(
  ROOT,
  'libs/products/gabes/feature/src/lib/wizard/tour-videos.ts',
);
const PORT = 4398;
const ALL_CHAPTERS = [
  'basics',
  'daily',
  'info',
  'safety',
  'incidents',
  'planning',
  'admin',
  // The app's areas (ADR-0039).
  'today',
  'site',
  'guides',
  'tools',
  'team',
  'signs',
];
const SIZE = { width: 390, height: 844 };

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : fallback;
};
const langs = arg('langs', 'ar,fr,en').split(',');
const chapters = arg('chapters', ALL_CHAPTERS.join(',')).split(',');
const stepMs = Number(arg('step-ms', '3500'));

if (!existsSync(join(BUILD, 'index.html'))) {
  console.error(
    'Build the demo first: pnpm nx run product-gabes-ops:esbuild:demo-park',
  );
  process.exit(1);
}

function ffmpeg() {
  const base = join(
    process.env.LOCALAPPDATA ?? join(process.env.HOME ?? '', '.cache'),
    'ms-playwright',
  );
  const dir = readdirSync(base).find((d) => d.startsWith('ffmpeg-'));
  if (!dir)
    throw new Error(
      'Playwright’s ffmpeg is missing: pnpm exec playwright install ffmpeg',
    );
  const exe = readdirSync(join(base, dir)).find((f) => f.startsWith('ffmpeg'));
  return join(base, dir, exe);
}

const server = spawn(
  process.execPath,
  ['tools/scripts/serve-static.mjs', BUILD, String(PORT)],
  {
    stdio: 'ignore',
  },
);
await new Promise((r) => setTimeout(r, 1500));
const base = `http://localhost:${PORT}`;
const raw = mkdtempSync(join(tmpdir(), 'gabes-tour-'));
const browser = await chromium.launch();
const timings = {};

// Shows where a tap lands: video has no cursor.
const TAPS = () => {
  addEventListener(
    'pointerdown',
    (e) => {
      const dot = document.createElement('div');
      dot.style.cssText = `position:fixed;z-index:2147483647;pointer-events:none;left:${e.clientX - 18}px;top:${e.clientY - 18}px;width:36px;height:36px;border-radius:50%;background:rgba(255,190,60,.55);border:2px solid #fff;transition:transform .45s,opacity .45s`;
      document.documentElement.append(dot);
      requestAnimationFrame(() => {
        dot.style.transform = 'scale(1.8)';
        dot.style.opacity = '0';
      });
      setTimeout(() => dot.remove(), 600);
    },
    true,
  );
};

try {
  for (const lang of langs) {
    timings[lang] = {};
    for (const chapter of chapters) {
      const context = await browser.newContext({
        viewport: SIZE,
        deviceScaleFactor: 1,
        recordVideo: { dir: raw, size: SIZE },
      });
      await context.addInitScript(
        ({ lang }) => {
          localStorage.setItem('preferred_language', lang);
          localStorage.setItem(
            'gabes.wizard',
            JSON.stringify({ version: 1, done: [], answered: true }),
          );
        },
        { lang },
      );
      await context.addInitScript(TAPS);
      // The floating player would film itself: hidden while recording.
      await context.addInitScript(() => {
        addEventListener('DOMContentLoaded', () => {
          const style = document.createElement('style');
          style.textContent =
            'ga-tour-video-player .player { display: none !important; }';
          document.head.append(style);
        });
      });
      const page = await context.newPage();
      const t0 = Date.now();
      await page.goto(`${base}/tour`);
      await page.waitForSelector(`[data-chapter="${chapter}"]`);
      await page.waitForTimeout(800);
      await page.click('.choose-none');
      await page.click(`[data-chapter="${chapter}"]`);
      await page.waitForTimeout(600);
      await page.click('.start-chosen');
      const steps = {};
      let last = null;
      for (;;) {
        const id = await page
          .waitForFunction(
            (prev) => {
              const s = document
                .querySelector('main')
                ?.getAttribute('data-tour-step');
              // The tour closed after its last step.
              if (!s && prev) return 'END';
              return s && s !== prev ? s : null;
            },
            last,
            { timeout: 8000 },
          )
          .then((h) => h.jsonValue())
          .catch(() => null);
        if (!id || id === 'END') break;
        await page.waitForTimeout(500); // the screen opens, the card settles
        const start = (Date.now() - t0) / 1000;
        await page.waitForTimeout(stepMs);
        steps[id] = [Math.max(0, start - 0.4), (Date.now() - t0) / 1000];
        last = id;
        await page.click('ah-coachmark .actions button:last-child');
      }
      await page.waitForTimeout(600);
      const duration = (Date.now() - t0) / 1000;
      const video = page.video();
      await context.close();
      const source = await video.path();
      const dir = join(OUT, lang);
      mkdirSync(dir, { recursive: true });
      const out = join(dir, `${chapter}.webm`);
      execFileSync(ffmpeg(), [
        '-y',
        '-loglevel',
        'error',
        '-i',
        source,
        '-an',
        '-c:v',
        'libvpx-vp9',
        '-b:v',
        '0',
        '-crf',
        '44',
        '-r',
        '15',
        '-deadline',
        'good',
        '-cpu-used',
        '4',
        '-row-mt',
        '1',
        out,
      ]);
      timings[lang][chapter] = {
        src: `/videos/tour/${lang}/${chapter}.webm`,
        duration: Math.round(duration * 10) / 10,
        steps: Object.fromEntries(
          Object.entries(steps).map(([k, [a, b]]) => [
            k,
            [Math.round(a * 10) / 10, Math.round(b * 10) / 10],
          ]),
        ),
      };
      console.log(
        `${lang} ${chapter}: ${Object.keys(steps).length} steps, ${(statSync(out).size / 1024).toFixed(0)} KB`,
      );
    }
  }
} finally {
  await browser.close();
  server.kill();
  rmSync(raw, { recursive: true, force: true });
}

// Keep earlier recordings of chapters and languages not re-recorded.
let kept = {};
if (existsSync(TIMES)) {
  const text = (await import('node:fs')).readFileSync(TIMES, 'utf8');
  const json = text.slice(text.indexOf('= {') + 2, text.lastIndexOf('};') + 1);
  try {
    kept = JSON.parse(json);
  } catch {
    kept = {};
  }
}
for (const [lang, byChapter] of Object.entries(timings)) {
  kept[lang] = { ...(kept[lang] ?? {}), ...byChapter };
}
writeFileSync(
  TIMES,
  `// Written by tools/scripts/gabes-tour-videos.mjs: do not edit by hand.
import type { TourVideos } from './tour-video.model';

export const TOUR_VIDEOS: TourVideos = ${JSON.stringify(kept, null, 2)};
`,
);
console.log(`Wrote ${TIMES}`);
