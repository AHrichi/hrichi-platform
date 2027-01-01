import AxeBuilder from '@axe-core/playwright';
import { type Browser, expect, type Page } from '@playwright/test';

// The Plan screen on the plan's second week, for the specs that change it.

export async function open(
  browser: Browser,
  width: number,
  scheme: 'light' | 'dark',
) {
  const context = await browser.newContext({
    viewport: { width, height: 844 },
    colorScheme: scheme,
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
  });
  const page = await context.newPage();
  await page.clock.setFixedTime(new Date('2027-01-06T09:00:00'));
  await page.goto('/plan');
  return { context, page };
}

export async function axe(page: Page, where: string) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(
    results.violations.map(
      (v) =>
        `${where}: ${v.id}: ${v.help} @ ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`,
    ),
  ).toEqual([]);
}

/** How far the page, or an open form, runs past its own width. */
export const overflow = (page: Page) =>
  page.evaluate(() => {
    const body = document.querySelector('dialog[open] .ah-modal-body');
    return Math.max(
      document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
      body ? body.scrollWidth - body.clientWidth : 0,
    );
  });

export const phase = (page: Page, n: number) =>
  page.locator('st-fold-card', {
    has: page.getByRole('button', { name: new RegExp(`^Phase ${n} ·`) }),
  });
/** The skills of a phase, by name, in order. */
export const skills = (page: Page, n: number) =>
  phase(page, n).locator('.skill-head .st-link');
