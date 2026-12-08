import { defineConfig, devices } from '@playwright/test';
import { nxE2EPreset } from '@nx/playwright/preset';
import { workspaceRoot } from '@nx/devkit';

/**
 * Study Track end to end (ADR-0034): the production build under its real
 * CSP on :4316. Device sync answers from a real SyncService in this
 * process, one browser context per device, so no Worker is needed.
 */
export default defineConfig({
  ...nxE2EPreset(import.meta.dirname, { testDir: './src' }),
  use: {
    baseURL: 'http://localhost:4316',
    trace: 'on-first-retry',
  },
  webServer: [
    {
      command: 'pnpm exec nx run product-studytrack:serve-static',
      url: 'http://localhost:4316/manifest.webmanifest',
      reuseExistingServer: true,
      cwd: workspaceRoot,
      timeout: 600_000,
    },
  ],
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
