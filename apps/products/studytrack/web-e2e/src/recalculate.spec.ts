import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

// Recalculating the plan's dates (ADR-0058), on Wednesday 23 December 2026:
// week 3, with a few hours logged and far behind.

async function openBehind(page: Page): Promise<void> {
  await page.clock.setFixedTime(new Date('2026-12-23T09:00:00'));
  await page.addInitScript(() => {
    if (localStorage.getItem('studytrack.v1')) return;
    const log = (id: string, d: string, h: number) => ({
      id,
      d,
      s: 1,
      h,
      n: '',
      at: 1,
    });
    localStorage.setItem(
      'studytrack.v1',
      JSON.stringify({
        v: 1,
        logs: [log('a', '2026-12-10', 3), log('b', '2026-12-16', 2.8)],
      }),
    );
  });
  await page.goto('/progress');
}

for (const [name, width, scheme] of [
  ['a phone, light', 390, 'light'],
  ['a tablet, dark', 820, 'dark'],
  ['a laptop, dark', 1280, 'dark'],
] as const) {
  test(`shows where the end is heading and moves the dates, on ${name}`, async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width, height: 844 },
      colorScheme: scheme,
      reducedMotion: 'reduce',
      serviceWorkers: 'block',
    });
    const page = await context.newPage();
    await openBehind(page);
    const status = page.locator('.status');
    await expect(status).toContainText('Behind');
    await expect(status).toContainText('about');
    await expect(status).toContainText('target 22 Aug 2027');

    await status.getByRole('button', { name: 'Recalculate my dates' }).click();
    const dialog = page.getByRole('dialog', { name: 'Recalculate my dates' });
    await expect(dialog).toContainText('At your last 14 days, 2.9 h a week');
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .include('dialog[open]')
      .analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
    // Nothing in it is wider than it.
    const cut = await dialog.evaluate((el) =>
      [...el.querySelectorAll('.ah-modal-body *')]
        .filter((child) => !child.closest('ah-ruler'))
        .filter(
          (child) =>
            child.getBoundingClientRect().right >
            el.getBoundingClientRect().right + 1,
        )
        .map((child) => child.className),
    );
    expect(cut).toEqual([]);

    // The keys move the ruler, and the dates follow.
    const ruler = dialog.getByRole('slider', {
      name: 'How many hours a week can you really study?',
    });
    await expect(ruler).toHaveAttribute('aria-valuenow', '25');
    const end = dialog.locator('.result b');
    const before = await end.innerText();
    await ruler.press('ArrowRight');
    await ruler.press('ArrowRight');
    await ruler.press('ArrowRight');
    await ruler.press('ArrowRight');
    await ruler.press('ArrowRight');
    await expect(ruler).toHaveAttribute('aria-valuenow', '30');
    await expect(end).not.toHaveText(before);
    const chosen = (await end.innerText()).replace(/^\w+ /, '');

    await dialog.getByRole('button', { name: 'Use these dates' }).click();
    await expect(dialog).toBeHidden();
    await expect(status).toContainText('On track');
    await expect(status).toContainText(`target ${chosen}, recalculated 23 Dec`);
    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);

    // Kept after a reload, with the sessions as they were.
    await page.reload();
    await expect(status).toContainText('recalculated 23 Dec');
    const logs = await page.evaluate(
      () => JSON.parse(localStorage.getItem('studytrack.v1') ?? '{}').logs,
    );
    expect(logs).toHaveLength(2);

    // And back.
    await status.getByRole('button', { name: 'Recalculate my dates' }).click();
    await dialog
      .getByRole('button', { name: "Back to the plan's own dates" })
      .click();
    await expect(status).toContainText('target 22 Aug 2027');
    await expect(status).toContainText('Behind');
    await context.close();
  });
}
