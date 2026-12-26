// Puts the how-to videos in the team app's build, before it is deployed:
//   node tools/gabes-demo-videos/host.mjs <build/browser dir> [--from <folder>]
//
// They are too big for git: `published.json` names the GitHub release that
// holds them and the sum of each file, and a file that doesn't match is
// refused. A failure stops this app's deploy, so the version online stays.
// `--from dist/gabes-demo-videos` takes them from this computer instead.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { parseArgs } from 'node:util';

const REPO = 'https://github.com/AHrichi/hrichi-platform';
const { values, positionals } = parseArgs({
  options: { from: { type: 'string' } },
  allowPositionals: true,
});
const [dir] = positionals;
if (!dir) {
  console.error('Usage: host.mjs <build/browser dir> [--from <folder>]');
  process.exit(1);
}
const { release, files } = JSON.parse(
  readFileSync(join(import.meta.dirname, 'published.json'), 'utf8'),
);

async function read(path) {
  if (values.from) return readFileSync(join(values.from, path));
  const url = `${REPO}/releases/download/${release}/${path.replace('/', '-')}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(120_000) });
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}
async function place([path, { sha256 }]) {
  for (let attempt = 1; ; attempt++) {
    try {
      const data = await read(path);
      const sum = createHash('sha256').update(data).digest('hex');
      if (sum !== sha256) throw new Error(`${path} isn't the published file`);
      const to = join(dir, 'videos/howto', path);
      mkdirSync(dirname(to), { recursive: true });
      writeFileSync(to, data);
      return;
    } catch (error) {
      if (attempt === 3 || values.from) throw error;
      await new Promise((done) => setTimeout(done, attempt * 2000));
    }
  }
}

const queue = Object.entries(files);
await Promise.all(
  Array.from({ length: 5 }, async () => {
    for (let next = queue.shift(); next; next = queue.shift())
      await place(next);
  }),
);
const total = Object.values(files).reduce((sum, f) => sum + f.bytes, 0);
console.log(
  `${Object.keys(files).length} how-to videos (${(total / 1e6).toFixed(0)} MB) in ${dir}/videos/howto, from ${values.from ?? release}.`,
);
