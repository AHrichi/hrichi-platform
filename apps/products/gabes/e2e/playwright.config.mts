import { defineConfig, devices } from '@playwright/test';
import { nxE2EPreset } from '@nx/playwright/preset';
import { workspaceRoot } from '@nx/devkit';

const isCI = !!process.env['CI'];

/** Where each demo app is served. */
export const SITE = 'http://localhost:4341';
export const OPS = 'http://localhost:4342';

/**
 * Gabès Adventure end to end: the public website and the team app, each as
 * its demo build (no server, data kept in the browser), under its real
 * headers. Every scenario runs on a phone and on a desktop.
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
  },
  webServer: [
    {
      command: 'node apps/products/gabes/e2e/start-demo.mjs site 4341',
      url: `${SITE}/fr/`,
      reuseExistingServer: !isCI,
      cwd: workspaceRoot,
      timeout: 600_000,
    },
    {
      command: 'node apps/products/gabes/e2e/start-demo.mjs ops 4342',
      url: `${OPS}/`,
      reuseExistingServer: !isCI,
      cwd: workspaceRoot,
      timeout: 600_000,
    },
  ],
  projects: [
    { name: 'phone', use: { ...devices['Pixel 7'] } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
  ],
});
