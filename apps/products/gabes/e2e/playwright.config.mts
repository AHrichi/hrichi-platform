import { defineConfig, devices } from '@playwright/test';
import { nxE2EPreset } from '@nx/playwright/preset';
import { workspaceRoot } from '@nx/devkit';

const isCI = !!process.env['CI'];

/**
 * Where each demo app is served; the team app on the next port. Another copy
 * of the repository testing at the same time needs its own (`GABES_E2E_PORT`):
 * a server already running is reused, whatever code it serves.
 */
const port = Number(process.env['GABES_E2E_PORT'] ?? 4341);
export const SITE = `http://localhost:${port}`;
export const OPS = `http://localhost:${port + 1}`;

/**
 * Gabès Adventure end to end: the public website and the team app, each as
 * its demo build (no server, data kept in the browser), under its real
 * headers. Every scenario runs on a phone and on a desktop; the page-by-page
 * checks on a tablet too.
 */
export default defineConfig({
  ...nxE2EPreset(import.meta.dirname, { testDir: './src' }),
  // The demo apps keep no state between tests; a failure is a bug to read.
  retries: isCI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  use: {
    trace: 'retain-on-failure',
    locale: 'fr-FR',
    timezoneId: 'Africa/Tunis',
    // No service worker: on localhost Angular's holds every request until
    // it has cached the whole app (every chunk and picture), and each test
    // is a new browser that installs it again, so a tap's lazy page could
    // wait past the test's timeout. No test here is about working offline.
    serviceWorkers: 'block',
  },
  webServer: [
    {
      command: `node apps/products/gabes/e2e/start-demo.mjs site ${port}`,
      url: `${SITE}/fr/`,
      reuseExistingServer: !isCI,
      cwd: workspaceRoot,
      timeout: 600_000,
    },
    {
      command: `node apps/products/gabes/e2e/start-demo.mjs ops ${port + 1}`,
      url: `${OPS}/`,
      reuseExistingServer: !isCI,
      cwd: workspaceRoot,
      timeout: 600_000,
    },
  ],
  projects: [
    { name: 'phone', use: { ...devices['Pixel 7'] } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    {
      // A tablet held upright: only the page-by-page checks.
      name: 'tablet',
      testMatch: /pages\.spec\.ts/,
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 768, height: 1024 },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
});
