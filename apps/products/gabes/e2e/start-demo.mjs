// Builds one of Gabès Adventure's demo apps and serves it under its real
// headers (CSP included), for the end-to-end tests. The demo builds need no
// server: the site keeps bookings in the browser, the team app its park.
//
// Usage: node apps/products/gabes/e2e/start-demo.mjs site|ops <port>
import { execFileSync, spawnSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join, resolve } from 'node:path';

const [app, port] = process.argv.slice(2);
if (!['site', 'ops'].includes(app) || !port) {
  console.error('Usage: start-demo.mjs site|ops <port>');
  process.exit(1);
}
const root = resolve(import.meta.dirname, '../../../..');
const built = `dist/apps/products/gabes/${app}/browser`;
// Served from a copy: other tasks of the same run (another e2e project's
// production builds) write or restore `built` while the tests run.
const dir = `dist/e2e/gabes-${app}`;
const run = (cmd, args, env = {}) => {
  const r = spawnSync(cmd, args, {
    cwd: root,
    stdio: 'inherit',
    shell: process.platform === 'win32',
    env: { ...process.env, ...env },
  });
  if (r.status !== 0) process.exit(r.status ?? 1);
};

// The site's content is the committed snapshot, never the live database's:
// the tests see the same pages on every machine. Offline, the content step
// keeps whatever the file holds, and an earlier task of the same run (any
// non-offline site build) may have filled it from the live database: so
// the snapshot is written before each build, and what the file held is put
// back afterwards.
const contentFile = 'apps/products/gabes/site/src/content/published.json';
const snapshot =
  app === 'site'
    ? execFileSync('git', ['show', `HEAD:${contentFile}`], {
        cwd: root,
        encoding: 'utf8',
      })
    : '';
const contentPath = resolve(root, contentFile);
const contentBefore =
  app === 'site' && existsSync(contentPath)
    ? readFileSync(contentPath, 'utf8')
    : null;
const build = () => {
  if (app === 'site') writeFileSync(contentPath, snapshot);
  run('pnpm', ['exec', 'nx', 'run', `product-gabes-${app}:build:demo`], {
    GABES_SITE_OFFLINE: '1',
  });
  // Rewritten by another task while this build read it: build again.
  return app !== 'site' || readFileSync(contentPath, 'utf8') === snapshot;
};
/** A production build names the hosted project; the demo has no server. */
const isDemo = (folder) =>
  readdirSync(folder)
    .filter((f) => /^main-.*\.js$/.test(f))
    .every(
      (f) => !readFileSync(join(folder, f), 'utf8').includes('.supabase.co'),
    );

// As the deploy prepares it: the site's not-found page with a 404 status,
// and YouTube trailers allowed by the CSP; the team app plays its how-to
// videos from memory (blob:).
const hosting =
  app === 'site'
    ? ['--not-found', '404/index.html', '--youtube']
    : ['--headers-only', '--media-blob'];
// Copied right after its build; checked, since a production build of the
// same app can land in between.
for (let attempt = 1; ; attempt++) {
  const fromSnapshot = build();
  rmSync(resolve(root, dir), { recursive: true, force: true });
  cpSync(resolve(root, built), resolve(root, dir), { recursive: true });
  if (fromSnapshot && isDemo(resolve(root, dir))) break;
  if (attempt === 3) {
    console.error(
      `start-demo: ${built} keeps holding a production build or live content`,
    );
    process.exit(1);
  }
}
if (contentBefore !== null) writeFileSync(contentPath, contentBefore);
run('node', ['tools/scripts/prepare-hosting.mjs', dir, ...hosting]);
run('node', ['tools/scripts/serve-static.mjs', dir, port]);
