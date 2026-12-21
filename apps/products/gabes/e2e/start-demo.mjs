// Builds one of Gabès Adventure's demo apps and serves it under its real
// headers (CSP included), for the end-to-end tests. The demo builds need no
// server: the site keeps bookings in the browser, the team app its park.
//
// Usage: node apps/products/gabes/e2e/start-demo.mjs site|ops <port>
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

const [app, port] = process.argv.slice(2);
if (!['site', 'ops'].includes(app) || !port) {
  console.error('Usage: start-demo.mjs site|ops <port>');
  process.exit(1);
}
const root = resolve(import.meta.dirname, '../../../..');
const dir = `dist/apps/products/gabes/${app}/browser`;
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
run('pnpm', ['exec', 'nx', 'run', `product-gabes-${app}:build:demo`], {
  GABES_SITE_OFFLINE: '1',
});
// As the deploy prepares it: the site's not-found page with a 404 status,
// and YouTube trailers allowed by the CSP.
const hosting =
  app === 'site'
    ? ['--not-found', '404/index.html', '--youtube']
    : ['--headers-only'];
run('node', ['tools/scripts/prepare-hosting.mjs', dir, ...hosting]);
run('node', ['tools/scripts/serve-static.mjs', dir, port]);
