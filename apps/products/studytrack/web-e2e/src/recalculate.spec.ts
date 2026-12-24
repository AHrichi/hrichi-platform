import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

// Recalculating the plan's dates (ADR-0058), on Wednesday 20 January 2027:
// the plan's fourth week, with an hour logged in each of the last two.

async function openBehind(page: Page): Promise<void> {
  await page.clock.setFixedTime(new Date('2027-01-20T09:00:00'));
  await page.addInitScript(() => {
    if (localStorage.getItem('studytrack.v1')) return;
    const log = (id: string, d: string) => ({
      id,
      d,
      s: 36,
      h: 1,
      n: '',
      at: 1,
    });
    localStorage.setItem(
      'studytrack.v1',
      JSON.stringify({
        v: 1,
        plan: 2,
        logs: [log('a', '2027-01-12'), log('b', '2027-01-18')],
      }),
    );
  });
  await page.goto('/progress');
}

const axe = async (page: Page) => {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .include('dialog[open]')
    .analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
};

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
    await expect(dialog).toContainText(
      "At your last 14 days, 1 h a week on the plan's skills",
    );
    // It opens on the plan's own weeks.
    await expect(
      dialog.getByRole('radio', { name: "The plan's weeks" }),
    ).toBeChecked();
    await expect(dialog).toContainText(
      '22 h a week now, up to 30 h while you look for a job, then 10 h beside it',
    );
    await axe(page);

    // The same hours every week: the keys move the ruler, the dates follow.
    await dialog.getByRole('radio', { name: 'The same every week' }).click();
    const ruler = dialog.getByRole('slider', {
      name: 'How many hours a week can you really study?',
    });
    await expect(ruler).toHaveAttribute('aria-valuenow', '22');
    await axe(page);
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
    const end = dialog.locator('.result b');
    const before = await end.innerText();
    for (let i = 0; i < 5; i++) await ruler.press('ArrowRight');
    await expect(ruler).toHaveAttribute('aria-valuenow', '27');
    await expect(end).not.toHaveText(before);
    const chosen = (await end.innerText()).replace(/^\w+ /, '');

    await dialog.getByRole('button', { name: 'Use these dates' }).click();
    await expect(dialog).toBeHidden();
    await expect(status).toContainText('On track');
    await expect(status).toContainText(`target ${chosen}, recalculated 20 Jan`);
    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);

    // Kept after a reload, with the sessions as they were.
    await page.reload();
    await expect(status).toContainText('recalculated 20 Jan');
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
