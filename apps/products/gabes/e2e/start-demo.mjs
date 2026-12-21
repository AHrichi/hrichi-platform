// Builds one of Gabès Adventure's demo apps and serves it under its real
// headers (CSP included), for the end-to-end tests. The demo builds need no
// server: the site keeps bookings in the browser, the team app its park.
//
// Usage: node apps/products/gabes/e2e/start-demo.mjs site|ops <port>
import { spawnSync } from 'node:child_process';
import { cpSync, readdirSync, readFileSync, rmSync } from 'node:fs';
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
// the tests see the same pages on every machine.
const build = () =>
  run('pnpm', ['exec', 'nx', 'run', `product-gabes-${app}:build:demo`], {
    GABES_SITE_OFFLINE: '1',
  });
/** A production build names the hosted project; the demo has no server. */
const isDemo = (folder) =>
  readdirSync(folder)
    .filter((f) => /^main-.*\.js$/.test(f))
    .every(
      (f) => !readFileSync(join(folder, f), 'utf8').includes('.supabase.co'),
    );

// As the deploy prepares it: the site's not-found page with a 404 status,
// and YouTube trailers allowed by the CSP.
const hosting =
  app === 'site'
    ? ['--not-found', '404/index.html', '--youtube']
    : ['--headers-only'];
// Copied right after its build; checked, since a production build of the
// same app can land in between.
for (let attempt = 1; ; attempt++) {
  build();
  rmSync(resolve(root, dir), { recursive: true, force: true });
  cpSync(resolve(root, built), resolve(root, dir), { recursive: true });
  if (isDemo(resolve(root, dir))) break;
  if (attempt === 3) {
    console.error(`start-demo: ${built} keeps holding a production build`);
    process.exit(1);
  }
}
run('node', ['tools/scripts/prepare-hosting.mjs', dir, ...hosting]);
run('node', ['tools/scripts/serve-static.mjs', dir, port]);
