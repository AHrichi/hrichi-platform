import type { Page } from '@playwright/test';

/**
 * Runs short changes of colour and entrances to their end, as a visitor sees
 * the page. A button is a plain link for a moment before it gets its look; a
 * test that happens to look right then starts its change of colour, and half
 * way through its words are hard to read.
 */
export async function settled(page: Page): Promise<void> {
  await page.evaluate(() => {
    for (const a of document.getAnimations()) {
      if (a.effect?.getComputedTiming().iterations !== Infinity) a.finish();
    }
  });
}
