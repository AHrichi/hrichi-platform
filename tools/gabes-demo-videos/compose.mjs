// Turns what stage.mjs filmed into an MP4. Chrome draws and encodes it: its
// H.264 and AAC encoders are the only ones on the computer, and Playwright's
// own Chromium and ffmpeg have neither.
import { createReadStream, existsSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';

const HERE = import.meta.dirname;
const ROOT = join(HERE, '../..');
const TYPES = {
  html: 'text/html; charset=utf-8',
  js: 'text/javascript',
  json: 'application/json',
  jpg: 'image/jpeg',
  png: 'image/png',
  wav: 'audio/wav',
  woff2: 'font/woff2',
};

/**
 * @param chrome Google Chrome, opened by Playwright
 * @param dir what was filmed: frames/, voice/ and job.json
 * @param out the MP4 to write
 * @param stills moments (in seconds) to draw as pictures instead of the video
 */
export async function compose({ chrome, dir, voice, job, out, stills }) {
  const fixed = {
    '/': join(HERE, 'composer/index.html'),
    '/composer.js': join(HERE, 'composer/composer.js'),
    '/mp4.js': join(HERE, 'composer/mp4.js'),
    '/font.woff2': join(
      ROOT,
      'node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2',
    ),
    '/logo.png': join(
      ROOT,
      'libs/products/gabes/site-ui/src/brand/gabes-adventure-logo.png',
    ),
  };
  let received = null;
  const server = createServer((req, res) => {
    const path = decodeURIComponent(req.url.split('?')[0]);
    if (req.method === 'POST') {
      const parts = [];
      req.on('data', (d) => parts.push(d));
      req.on('end', () => {
        received = Buffer.concat(parts);
        res.end();
      });
      return;
    }
    if (path === '/job.json') {
      res.setHeader('content-type', TYPES.json);
      return void res.end(JSON.stringify(job));
    }
    const file =
      fixed[path] ??
      (path.startsWith('/frames/')
        ? join(dir, path)
        : path.startsWith('/voice/')
          ? join(voice, path.slice(7))
          : '');
    if (!file || path.includes('..') || !existsSync(file)) {
      res.statusCode = 404;
      return void res.end();
    }
    res.setHeader('content-type', TYPES[file.split('.').at(-1)] ?? '');
    createReadStream(file).pipe(res);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const page = await chrome.newPage();
  const problems = [];
  page.on('pageerror', (e) => problems.push(e.message));
  try {
    await page.goto(`http://localhost:${server.address().port}/`);
    await page
      .waitForFunction(() => window.ready, null, { timeout: 30_000 })
      .catch((e) => {
        throw new Error(problems[0] ?? e.message);
      });
    if (stills) {
      const files = [];
      for (const [i, t] of stills.entries()) {
        await page.evaluate((x) => window.still(x), t);
        const file = `${out}-${String(i + 1).padStart(2, '0')}.jpg`;
        writeFileSync(file, received);
        files.push(file);
      }
      return files;
    }
    const made = await page.evaluate(() => window.make());
    if (problems.length) throw new Error(problems[0]);
    writeFileSync(out, received);
    return made;
  } finally {
    await page.close();
    server.close();
  }
}
