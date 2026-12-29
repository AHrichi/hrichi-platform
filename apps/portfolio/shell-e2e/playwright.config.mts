import { defineConfig, devices } from '@playwright/test';
import { nxE2EPreset } from '@nx/playwright/preset';
import { getReadyUrl, workspaceRoot } from '@nx/devkit';

const isCI = !!process.env['CI'];
// For CI, you may want to set BASE_URL to the deployed application.
// getReadyUrl moves the address to the port the dev server task reported.
const baseURL = process.env['BASE_URL'] || getReadyUrl('http://localhost:4200');

/**
 * Read environment variables from file.
 * https://github.com/motdotla/dotenv
 */
// import 'dotenv/config';

/**
 * See https://playwright.dev/docs/test-configuration.
 *
 * Generated as a .mts file so Node forces ESM regardless of workspace
 * `type`. Playwright routes `.mts` through its ESM loader (dynamic import,
 * bypassing the pirates CJS-compile path), and Nx's native TS strip loads
 * `.mts` directly. Playwright's configLoader auto-discovers
 * `playwright.config.mts` via its extension list
 * (.ts/.js/.mts/.mjs/.cts/.cjs).
 */
export default defineConfig({
  ...nxE2EPreset(import.meta.dirname, { testDir: './src' }),
  /* Shared settings for all the projects below. See https://playwright.dev/docs/api/class-testoptions. */
  use: {
    baseURL,
    /* Collect trace when retrying the failed test. See https://playwright.dev/docs/trace-viewer */
    trace: 'on-first-retry',
  },
  // The shell needs its remotes running to exercise federation.
  webServer: [
    {
      command: isCI
        ? 'pnpm exec nx run lab-sky:serve-static'
        : 'pnpm exec nx run lab-sky:serve',
      url: 'http://localhost:4302/remoteEntry.json',
      reuseExistingServer: true,
      cwd: workspaceRoot,
    },
    {
      // LuxPath runs from its production build here too: its spec covers
      // the embedded app under the real CSP.
      command: 'pnpm exec nx run product-lighting:serve-static',
      url: 'http://localhost:4309/remoteEntry.json',
      reuseExistingServer: true,
      cwd: workspaceRoot,
    },
    {
      // Basecamp too: its spec covers the forecast under the real CSP.
      command: 'pnpm exec nx run product-basecamp:serve-static',
      url: 'http://localhost:4310/remoteEntry.json',
      reuseExistingServer: true,
      cwd: workspaceRoot,
    },
    {
      // StudyLM: its spec stubs every n8n request, so no real n8n is called.
      command: 'pnpm exec nx run product-studylm:serve-static',
      url: 'http://localhost:4307/remoteEntry.json',
      reuseExistingServer: true,
      cwd: workspaceRoot,
    },
    {
      // ChatPulse, standalone (hidden in the portfolio): its spec stubs n8n
      // and Ollama, so no AI is ever called.
      command: 'pnpm exec nx run product-whatsapp:serve-static',
      url: 'http://localhost:4308/remoteEntry.json',
      reuseExistingServer: true,
      cwd: workspaceRoot,
    },
    {
      // The Learning Engine's demo: its own database, never synced.
      command: 'pnpm exec nx run product-learning:serve-static',
      url: 'http://localhost:4311/remoteEntry.json',
      reuseExistingServer: true,
      cwd: workspaceRoot,
    },
    {
      // The System Design course (ADR-0025): static, local-first, no API.
      command: 'pnpm exec nx run product-system-design:serve-static',
      url: 'http://localhost:4312/remoteEntry.json',
      reuseExistingServer: true,
      cwd: workspaceRoot,
    },
    {
      // The Greenhouse Labor Planner's dashboard (ADR-0026): the demo farm
      // in memory; the default build never calls Supabase.
      command: 'pnpm exec nx run product-greenhouse:serve-static',
      url: 'http://localhost:4313/remoteEntry.json',
      reuseExistingServer: true,
      cwd: workspaceRoot,
    },
    {
      // SerraCalc (ADR-0027): static, local-first, no API.
      command: 'pnpm exec nx run product-serracalc:serve-static',
      url: 'http://localhost:4314/remoteEntry.json',
      reuseExistingServer: true,
      cwd: workspaceRoot,
    },
    {
      // Code de la Route (ADR-0071): static, everything on the device.
      command: 'pnpm exec nx run product-code-route:serve-static',
      url: 'http://localhost:4321/remoteEntry.json',
      reuseExistingServer: true,
      cwd: workspaceRoot,
    },
    {
      command: isCI
        ? 'pnpm exec nx run shell:serve-static'
        : 'pnpm exec nx run shell:serve',
      url: getReadyUrl('http://localhost:4200'),
      reuseExistingServer: true,
      cwd: workspaceRoot,
    },
  ],
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        // Headless Chromium has no GPU; this lets WebGL fall back to software
        // so the hero's 3D path can be tested (it still treats it as slow).
        launchOptions: { args: ['--enable-unsafe-swiftshader'] },
      },
    },

    // Uncomment for mobile browsers support
    /* {
      name: 'Mobile Chrome',
      use: { ...devices['Pixel 5'] },
    },
    {
      name: 'Mobile Safari',
      use: { ...devices['iPhone 12'] },
    }, */

    // Uncomment for branded browsers
    /* {
      name: 'Microsoft Edge',
      use: { ...devices['Desktop Edge'], channel: 'msedge' },
    },
    {
      name: 'Google Chrome',
      use: { ...devices['Desktop Chrome'], channel: 'chrome' },
    } */
  ],
});
