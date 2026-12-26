// Films the Gabes Adventure how-to videos and writes them as MP4 files.
//   node tools/gabes-demo-videos/record.mjs                  all of them
//   node tools/gabes-demo-videos/record.mjs --only 3,movie   some of them
//   node tools/gabes-demo-videos/record.mjs --only 3 --dry   only try the clicks
//   node tools/gabes-demo-videos/record.mjs --only 3 --stills 4,12.5
// See README.md for the rest.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { compose } from './compose.mjs';
import { EPISODES } from './episodes.mjs';
import { Stage } from './stage.mjs';

const { chromium } = createRequire(import.meta.url)('@playwright/test');
const HERE = import.meta.dirname;
const ROOT = join(HERE, '../..');

const { values: args } = parseArgs({
  options: {
    only: { type: 'string' },
    lang: { type: 'string', default: 'en' },
    dry: { type: 'boolean', default: false },
    stills: { type: 'string' },
    // Uses what was filmed last time: for changes to the drawing alone.
    'keep-film': { type: 'boolean', default: false },
    jobs: { type: 'string', default: '2' },
    // 0 is perfect and huge, 51 is small and ugly.
    quality: { type: 'string', default: '24' },
    // Bits a second instead, for a computer that can't hold a quality.
    bitrate: { type: 'string' },
    site: { type: 'string', default: 'http://localhost:4361' },
    ops: { type: 'string', default: 'http://localhost:4362' },
    out: { type: 'string', default: join(ROOT, 'dist/gabes-demo-videos') },
  },
});

const { WORDS } = await import(`./words.${args.lang}.mjs`);
const work = join(args.out, '.work', args.lang);
const outDir = join(args.out, args.lang);
mkdirSync(join(work, 'voice'), { recursive: true });
mkdirSync(outDir, { recursive: true });

const only = args.only?.split(',').map((s) => s.trim());
const chosen = EPISODES.map((e, i) => ({ ...e, n: i + 1 })).filter(
  (e) => !only || only.some((o) => o === String(e.n) || e.id.includes(o)),
);
if (!chosen.length) throw new Error(`No video matches "${args.only}"`);

for (const [name, url] of [
  ['site', args.site],
  ['ops', args.ops],
]) {
  const up = await fetch(url).catch(() => null);
  if (!up?.ok)
    throw new Error(
      `The demo ${name} isn't running on ${url}. Start it: node apps/products/gabes/e2e/start-demo.mjs ${name} ${new URL(url).port}`,
    );
}

// ----------------------------------------------------------------- voice
const xml = (s) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** The words as they are read: names the voice would get wrong are respelt. */
function ssml(text) {
  let s = xml(text);
  for (const [written, read] of Object.entries(WORDS.sayAs))
    s = s.replaceAll(
      xml(written),
      `<sub alias="${xml(read)}">${xml(written)}</sub>`,
    );
  return `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="${WORDS.voiceLang}"><prosody rate="${WORDS.rate}">${s}</prosody></speak>`;
}
/** How long someone speaks in a WAV, without the silence at its end. */
function spoken(file) {
  const b = readFileSync(file);
  const at = b.indexOf('data');
  const rate = b.readUInt32LE(24);
  const pcm = b.subarray(at + 8, at + 8 + b.readUInt32LE(at + 4));
  let last = pcm.length - (pcm.length % 2) - 2;
  while (last > 0 && Math.abs(pcm.readInt16LE(last)) < 250) last -= 2;
  return last / 2 / rate;
}
/** Without a voice, a line stays as long as it takes to read it calmly. */
const reading = (text) => Math.max(2.2, 0.8 + text.length / 15);
function speak(lines) {
  const todo = lines.map((l) => {
    const s = ssml(l.text);
    const id = createHash('sha1')
      .update(WORDS.voice + s)
      .digest('hex')
      .slice(0, 16);
    return { ...l, ssml: s, out: join(work, 'voice', `${id}.wav`) };
  });
  const missing = todo.filter((l) => !existsSync(l.out));
  if (missing.length) {
    const list = join(work, 'lines.json');
    writeFileSync(
      list,
      JSON.stringify(missing.map(({ ssml, out }) => ({ ssml, out }))),
    );
    const run = spawnSync(
      'powershell',
      [
        '-NoProfile',
        '-ExecutionPolicy',
        'Bypass',
        '-File',
        join(HERE, 'speak.ps1'),
        '-Lines',
        list,
        '-Voice',
        WORDS.voice,
      ],
      { encoding: 'utf8' },
    );
    if (run.status !== 0) throw new Error(run.stderr || run.stdout);
  }
  return todo;
}

/** No line starts with a French “:” or “?”: its space doesn't break. */
const glued = (o) =>
  Object.fromEntries(
    Object.entries(o).map(([k, v]) => [
      k,
      typeof v === 'string' ? v.replace(/ (?=[:;?!])/g, '\u00a0') : v,
    ]),
  );

// ---------------------------------------------------------------- videos
const browser = await chromium.launch({
  args: ['--force-device-scale-factor=2', '--hide-scrollbars'],
});
const chrome = args.dry ? null : await chromium.launch({ channel: 'chrome' });

async function make(e) {
  const words = WORDS.videos[e.id];
  const dir = join(work, e.id);
  const voice = join(dir, 'voice');
  const say = {
    title: words.said ?? `${words.title}. ${words.lead}`,
    ...words.lines,
    end: words.end,
  };
  const clips = {};
  mkdirSync(voice, { recursive: true });
  const all = Object.entries(say).map(([id, text]) => ({ id, text }));
  if (WORDS.voice) {
    for (const l of speak(all)) {
      copyFileSync(l.out, join(voice, `${l.id}.wav`));
      clips[l.id] = { seconds: spoken(l.out) };
    }
  } else for (const l of all) clips[l.id] = { seconds: reading(l.text) };
  const kept = join(dir, 'film.json');
  let film;
  if (args['keep-film'] && existsSync(kept)) {
    film = JSON.parse(readFileSync(kept, 'utf8'));
  } else {
    rmSync(join(dir, 'frames'), { recursive: true, force: true });
    const stage = new Stage({ browser, dir, clips, dry: args.dry });
    const said = new Set();
    const lineOf = stage.say.bind(stage);
    stage.say = (id, act) => {
      said.add(id);
      return lineOf(id, act);
    };
    const next = EPISODES[e.n];
    const card = {
      series: WORDS.series,
      over: WORDS.over(e.n, EPISODES.length),
      note: WORDS.note,
    };
    try {
      await e.film({
        s: stage,
        ui: WORDS.ui,
        text: words.typed ?? {},
        lang: args.lang,
        site: args.site,
        ops: args.ops,
        title: () =>
          stage.card(
            { ...card, kind: 'title', title: words.title, lead: words.lead },
            'title',
          ),
      });
    } catch (error) {
      if (stage.on) {
        const file = join(dir, 'stuck.png');
        await stage.page
          .screenshot({ path: file, scale: 'css' })
          .catch(() => undefined);
        console.error(`${e.id} stopped after "${[...said].at(-1)}": ${file}`);
      }
      throw error;
    }
    stage.card(
      {
        ...card,
        kind: 'end',
        over: next ? WORDS.next : WORDS.last,
        title: next ? WORDS.videos[next.id].title : WORDS.thanks,
        lead: words.end,
      },
      'end',
      1.4,
    );
    const unsaid = Object.keys(words.lines).filter((id) => !said.has(id));
    if (unsaid.length)
      throw new Error(`${e.id}: never said ${unsaid.join(', ')}`);
    film = await stage.finish();
    const errors = [...new Set(stage.errors)];
    if (errors.length)
      console.warn(`${e.id}: the page reported\n  ${errors.join('\n  ')}`);
    writeFileSync(kept, JSON.stringify(film));
  }
  const name = `${String(e.n).padStart(2, '0')}-${e.id}`;
  if (args.dry) return { name, seconds: Math.round(film.seconds) };
  const job = {
    film: {
      ...film,
      cards: film.cards.map(glued),
      audio: WORDS.voice ? film.audio : [],
    },
    rtl: args.lang === 'ar',
    words: glued(say),
    title: words.title,
    quality: +args.quality,
    bitrate: +(args.bitrate ?? 0),
  };
  const stills = args.stills?.split(',').map(Number);
  const out = join(stills ? dir : outDir, stills ? 'still' : `${name}.mp4`);
  const made = await compose({ chrome, dir, voice, job, out, stills });
  return stills
    ? { name, seconds: film.seconds, stills: made }
    : {
        name,
        seconds: Math.round(film.seconds),
        mb: +(made.bytes / 1e6).toFixed(1),
        colour: made.colour,
      };
}

const queue = [...chosen];
let failed = 0;
// The voice is made first and one video at a time: it is quick and shared.
await Promise.all(
  Array.from({ length: Math.min(+args.jobs, queue.length) }, async () => {
    for (let e = queue.shift(); e; e = queue.shift()) {
      const t = Date.now();
      try {
        const done = await make(e);
        console.log(
          JSON.stringify({
            ...done,
            took: Math.round((Date.now() - t) / 1000),
          }),
        );
      } catch (error) {
        failed++;
        console.error(
          `${e.id}: ${error.stack.split('\n').slice(0, 12).join('\n')}`,
        );
      }
    }
  }),
);
await browser.close();
await chrome?.close();
process.exitCode = failed ? 1 : 0;
