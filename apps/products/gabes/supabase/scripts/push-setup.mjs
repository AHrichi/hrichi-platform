// Sets up push notifications (feature 17) on one project: a VAPID key
// pair and a shared secret for push-send, kept where each side needs
// them. No secret is printed or written to the repo; only the VAPID
// PUBLIC key is printed, for the app's environment file.
//
//   node apps/products/gabes/supabase/scripts/push-setup.mjs --local
//     Writes apps/products/gabes/supabase/functions/.env (git-ignored)
//     for `supabase functions serve --env-file …`, and tells the local
//     database where push-send is (http://kong:8000, inside Docker).
//     Keeps existing keys unless --rotate. --test-prefix <url> lets
//     push-send post to a local test receiver.
//
//   node apps/products/gabes/supabase/scripts/push-setup.mjs --remote
//     Sets the function secrets on the linked project and tells its
//     database where push-send is. Run only with the owner's go-ahead.
//     Makes a new key pair each time: phones then turn notifications on
//     again, since a subscription is tied to the public key.
import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const WORKDIR = 'apps/products/gabes';
const CLI = ['-y', 'supabase@3.1.0', '--workdir', WORKDIR];
const ENV_FILE = join(WORKDIR, 'supabase', 'functions', '.env');

const args = process.argv.slice(2);
const remote = args.includes('--remote');
const local = args.includes('--local');
const rotate = args.includes('--rotate');
const prefixAt = args.indexOf('--test-prefix');
const testPrefix = prefixAt >= 0 ? (args[prefixAt + 1] ?? '') : '';
if (remote === local) {
  console.error(
    'Usage: push-setup.mjs --local [--rotate] [--test-prefix <url>] | --remote',
  );
  process.exit(2);
}

function cli(...rest) {
  return execFileSync('npx', [...CLI, ...rest], {
    encoding: 'utf8',
    shell: process.platform === 'win32',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

const b64url = (bytes) => Buffer.from(bytes).toString('base64url');

async function vapidPair() {
  const pair = await crypto.subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' },
    true,
    ['sign', 'verify'],
  );
  const jwk = await crypto.subtle.exportKey('jwk', pair.privateKey);
  const raw = new Uint8Array(
    await crypto.subtle.exportKey('raw', pair.publicKey),
  );
  return { publicKey: b64url(raw), privateKey: jwk.d };
}

const secret = () => b64url(crypto.getRandomValues(new Uint8Array(32)));

function readEnv(path) {
  if (!existsSync(path)) return {};
  return Object.fromEntries(
    readFileSync(path, 'utf8')
      .split(/\r?\n/)
      .filter((l) => /^[A-Z_]+=/.test(l))
      .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]),
  );
}

function writeEnv(path, values) {
  writeFileSync(
    path,
    Object.entries(values)
      .map(([k, v]) => `${k}=${v}`)
      .join('\n') + '\n',
    { mode: 0o600 },
  );
}

async function setHook(apiUrl, serviceKey, hookUrl, hookSecret) {
  const res = await fetch(`${apiUrl}/rest/v1/rpc/set_push_hook`, {
    method: 'POST',
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ hook_url: hookUrl, hook_secret: hookSecret }),
  });
  if (!res.ok) throw new Error(`set_push_hook answered ${res.status}`);
}

if (local) {
  const status = JSON.parse(cli('status', '-o', 'json').replace(/^[^{]*/, ''));
  const apiUrl = status.API_URL;
  if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(apiUrl ?? '')) {
    throw new Error(`Not a local stack: ${apiUrl}`);
  }
  const serviceKey = status.SECRET_KEY ?? status.SERVICE_ROLE_KEY;
  const kept = readEnv(ENV_FILE);
  const pair =
    !rotate && kept.VAPID_PUBLIC_KEY && kept.VAPID_PRIVATE_KEY
      ? { publicKey: kept.VAPID_PUBLIC_KEY, privateKey: kept.VAPID_PRIVATE_KEY }
      : await vapidPair();
  const hookSecret =
    !rotate && kept.PUSH_HOOK_SECRET ? kept.PUSH_HOOK_SECRET : secret();
  writeEnv(ENV_FILE, {
    ...kept,
    VAPID_PUBLIC_KEY: pair.publicKey,
    VAPID_PRIVATE_KEY: pair.privateKey,
    PUSH_HOOK_SECRET: hookSecret,
    ...(testPrefix ? { PUSH_TEST_ENDPOINT_PREFIX: testPrefix } : {}),
  });
  await setHook(
    apiUrl,
    serviceKey,
    'http://kong:8000/functions/v1/push-send',
    hookSecret,
  );
  console.log(
    `Local push set up. Serve the functions with --env-file ${ENV_FILE}.`,
  );
  console.log(`VAPID public key (for environment.local.ts): ${pair.publicKey}`);
} else {
  const ref = readFileSync(
    join(WORKDIR, 'supabase', '.temp', 'project-ref'),
    'utf8',
  ).trim();
  if (!/^[a-z0-9]{20}$/.test(ref)) throw new Error('No linked project');
  const keys = JSON.parse(
    cli('projects', 'api-keys', '--project-ref', ref, '-o', 'json').replace(
      /^[^[{]*/,
      '',
    ),
  );
  const list = Array.isArray(keys) ? keys : (keys.keys ?? []);
  const service =
    list.find((k) => k.type === 'secret')?.api_key ??
    list.find((k) => k.name === 'service_role')?.api_key;
  if (!service) throw new Error('No secret key for the project');
  const pair = await vapidPair();
  const hookSecret = secret();
  const dir = mkdtempSync(join(tmpdir(), 'gabes-push-'));
  const file = join(dir, 'push.env');
  try {
    writeEnv(file, {
      VAPID_PUBLIC_KEY: pair.publicKey,
      VAPID_PRIVATE_KEY: pair.privateKey,
      PUSH_HOOK_SECRET: hookSecret,
    });
    cli('secrets', 'set', '--env-file', file, '--yes');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  await setHook(
    `https://${ref}.supabase.co`,
    service,
    `https://${ref}.supabase.co/functions/v1/push-send`,
    hookSecret,
  );
  console.log('Hosted push set up.');
  console.log(
    `VAPID public key (for environment.production.ts): ${pair.publicKey}`,
  );
}
