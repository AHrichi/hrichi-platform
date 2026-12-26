import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

/** Where each demo app is served (see playwright.config.mts). */
const port = Number(process.env['GABES_E2E_PORT'] ?? 4341);
export const SITE = `http://localhost:${port}`;
export const OPS = `http://localhost:${port + 1}`;

/**
 * Fails the test on any page error, console error or Content-Security-Policy
 * violation: a visitor never sees them, but they are bugs.
 */
export function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`);
  });
  return errors;
}

/**
 * The map's tiles come from here, not from OpenStreetMap: its servers are for
 * people, and a test shouldn't need them.
 */
export async function drawTilesHere(page: Page): Promise<void> {
  const grey = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAAAAAA6fptVAAAACklEQVR4nGO4CwAA3wDeKXlwtgAAAABJRU5ErkJggg==',
    'base64',
  );
  await page.route(/^https:\/\/[a-z.]*(?:openstreetmap|opentopomap)\./, (r) =>
    r.fulfill({ contentType: 'image/png', body: grey }),
  );
}

/** Nothing on the page is wider than the screen. */
export async function expectNoSideScroll(page: Page): Promise<void> {
  const widths = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    client: document.documentElement.clientWidth,
  }));
  expect(widths.scroll, 'the page scrolls sideways').toBeLessThanOrEqual(
    widths.client,
  );
}

export async function expectAccessible(page: Page): Promise<void> {
  // Run the entrance animations to their end first: axe measures colours as
  // they are, and a fading-in hero button reads as low contrast.
  await page.evaluate(() => {
    for (const a of document.getAnimations()) {
      if (a.effect?.getComputedTiming().iterations !== Infinity) a.finish();
    }
  });
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(
    results.violations.map(
      (v) => `${page.url()} ${v.id}: ${v.nodes[0]?.html.slice(0, 160)}`,
    ),
  ).toEqual([]);
}

/** A date `days` from today, as a date input takes it (yyyy-mm-dd). */
export function dayFromNow(days: number): string {
  const d = new Date(Date.now() + days * 86_400_000);
  return d.toISOString().slice(0, 10);
}

/** An 8-digit Tunisian mobile number. */
export const PHONE = '22123456';

/**
 * The website as published with an open day three days on, its banner on:
 * the demo reads what the owner "published" from here (`demo-site-api.ts`).
 */
export async function publishOpenDay(page: Page): Promise<void> {
  await page.addInitScript(({ key, site }) => localStorage.setItem(key, site), {
    key: 'gabes-site.demo-published',
    site: JSON.stringify({
      version: 1,
      content: {
        openDay: {
          enabled: true,
          day: dayFromNow(3),
          from: '10:00',
          to: '18:00',
          banner: true,
        },
      },
    }),
  });
}
