// Turns on BARQ's news on phones (ADR-0070): makes the Web Push (VAPID) key
// pair once and gives it to the lasertag-edge Worker as two secrets. Nothing
// is printed or written to disk; only the Worker keeps the private key.
//
// Keys that are already there stay: a new pair would cut off every phone
// that turned news on. `--replace` makes a new pair anyway (say, because the
// old one leaked); those phones then have to turn news on again.
//
// Usage: node tools/scripts/lasertag-push.mjs [--replace]
// Needs `pnpm exec wrangler login` once.
import { spawnSync } from 'node:child_process';
import { webcrypto } from 'node:crypto';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stripVTControlCharacters } from 'node:util';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const config = join(root, 'apps', 'lasertag-edge', 'wrangler.jsonc');
const NAMES = ['VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY'];
const wranglerBin = join(
  dirname(createRequire(import.meta.url).resolve('wrangler/package.json')),
  'bin',
  'wrangler.js',
);

function stop(message) {
  console.error(`\n  Stopping: ${message}`);
  process.exit(1);
}

/** Runs wrangler without a shell; secrets go through its standard input. */
function wrangler(args, input) {
  const result = spawnSync(
    process.execPath,
    [wranglerBin, ...args, '--config', config],
    { cwd: root, encoding: 'utf8', input: input ?? '' },
  );
  return {
    ok: result.status === 0,
    out: result.stdout ?? '',
    said: `${result.stdout ?? ''}\n${result.stderr ?? ''}`,
  };
}

/** Wrangler's own words, without the colours and the banner. */
const lastWords = (said) =>
  stripVTControlCharacters(said)
    .split(/\r?\n/)
    .filter((line) => /error|✘/i.test(line))
    .slice(0, 3)
    .join('\n  ') || 'Wrangler gave no reason.';

/** The two halves as the Worker reads them: raw point and scalar. */
async function keyPair() {
  const pair = await webcrypto.subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' },
    true,
    ['sign', 'verify'],
  );
  const raw = await webcrypto.subtle.exportKey('raw', pair.publicKey);
  const { d } = await webcrypto.subtle.exportKey('jwk', pair.privateKey);
  return [Buffer.from(raw).toString('base64url'), d];
}

console.log("BARQ's news on phones. The keys are never printed.");

const listed = wrangler(['secret', 'list', '--format', 'json']);
if (!listed.ok) {
  stop(
    `couldn't read the Worker's list of secrets.\n  ${lastWords(listed.said)}\n  Not signed in? Run: pnpm exec wrangler login`,
  );
}
let there;
try {
  const start = listed.out.indexOf('[');
  const secrets = JSON.parse(listed.out.slice(start));
  there = NAMES.filter((name) => secrets.some((s) => s.name === name));
} catch {
  stop("couldn't understand the Worker's list of secrets.");
}
if (there.length === NAMES.length && !process.argv.includes('--replace')) {
  console.log('\n  Already on: the Worker has its keys. Nothing was changed.');
  process.exit(0);
}

const [publicKey, privateKey] = await keyPair();
const saved = wrangler(
  ['secret', 'bulk'],
  JSON.stringify({ [NAMES[0]]: publicKey, [NAMES[1]]: privateKey }),
);
if (!saved.ok) stop(`the keys weren't saved.\n  ${lastWords(saved.said)}`);
console.log(
  '\n  Done. Phones can turn news on once this version of the app is live.',
);
