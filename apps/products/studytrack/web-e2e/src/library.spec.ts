import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { type Browser, expect, type Page, test } from '@playwright/test';

// The library (ADR-0036): a PDF kept on the device and read with pdf.js, a
// YouTube course in the Watch view, the study timer, and the StudyLM link.
const PDF = join(__dirname, 'fixtures', 'three-pages.pdf');

async function device(browser: Browser, width = 1280) {
  const context = await browser.newContext({
    viewport: { width, height: 900 },
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
  });
  const page = await context.newPage();
  const csp: string[] = [];
  page.on('console', (m) => {
    if (/Content Security Policy/i.test(m.text())) csp.push(m.text());
  });
  // No real YouTube in tests: the player's frame gets a blank page.
  await page.route('https://www.youtube-nocookie.com/**', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><html lang="en"><title>Player</title><body></body></html>',
    }),
  );
  return { context, page, csp };
}

async function axe(page: Page, label: string): Promise<void> {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(
    results.violations.map(
      (v) =>
        `${label}: ${v.id}: ${v.help} @ ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`,
    ),
  ).toEqual([]);
}

const sheet = (page: Page, n: number) =>
  page.getByRole('region', { name: `Page ${n} of 3` });

test.describe('Study Track, the library', () => {
  test('reads a PDF kept on this device, comes back to the page, and logs the reading', async ({
    browser,
  }) => {
    const { context, page, csp } = await device(browser);
    await page.clock.install();
    await page.goto('/read/fluent');
    await expect(page.getByText("isn't on this device")).toBeVisible();
    await page.locator('st-read input[type=file]').setInputFiles(PDF);

    await expect(sheet(page, 1)).toContainText('Study Track test page 1');
    await page.getByRole('button', { name: 'Next' }).click();
    await expect(sheet(page, 2)).toContainText('Chapter 2');
    await page.keyboard.press('ArrowRight');
    await expect(sheet(page, 3)).toContainText('Study Track test page 3');

    // The page is remembered (and synced) once you stay on it a moment.
    await page.clock.fastForward(2000);
    await page.reload();
    await expect(sheet(page, 3)).toContainText('Study Track test page 3');
    const studyLm = new URL(
      (await page
        .getByRole('link', { name: /Study in StudyLM/ })
        .getAttribute('href')) ?? '',
    );
    expect(studyLm.pathname).toBe('/roadmap');
    expect(studyLm.searchParams.get('new')).toBe('Python for backend');
    expect(studyLm.searchParams.get('from')).toBe('studytrack');
    await axe(page, 'read');

    // Five minutes of reading, logged on the book's skill.
    const log = page.getByRole('button', { name: /^Log/ });
    await expect(log).toBeDisabled();
    await page.clock.fastForward('05:00');
    await expect(log).toHaveText(/Log 0\.1 h/);
    await log.click();
    await expect(page.getByText('Logged 0.1 h on #1')).toBeVisible();
    await page.goto('/today');
    await expect(
      page.getByText('Read Fluent Python, 2nd edition (your copy), p. 3'),
    ).toBeVisible();

    // Learn says where you are, and frees the PDF.
    await page.goto('/learn');
    const read = page.getByRole('link', {
      name: /^Read Fluent Python, 2nd edition \(your copy\)/,
    });
    await expect(read.first()).toContainText('p. 3');
    await page
      .getByRole('button', {
        name: 'Remove PDF of Fluent Python, 2nd edition (your copy)',
      })
      .first()
      .click();
    await expect(read).toHaveCount(0);
    expect(csp).toEqual([]);
    await context.close();
  });

  for (const [name, width] of [
    ['a phone', 390],
    ['a laptop', 1280],
  ] as const) {
    test(`plays a YouTube course in the Watch view, axe-clean on ${name}`, async ({
      browser,
    }) => {
      const { context, page, csp } = await device(browser, width);
      // Learn offers Watch on its YouTube courses; one opens the Watch view.
      await page.goto('/learn');
      expect(
        await page.locator('st-material a[href^="/watch/"]').count(),
      ).toBeGreaterThan(0);
      await page.goto('/watch/fastapi-bc');
      await expect(
        page.getByRole('heading', { name: 'FastAPI Beyond CRUD' }),
      ).toBeVisible();
      const frame = page.locator('iframe');
      await expect(frame).toHaveAttribute(
        'src',
        /^https:\/\/www\.youtube-nocookie\.com\/embed\//,
      );
      await expect(frame).toHaveAttribute('title', /^Video: /);
      await axe(page, `watch on ${name}`);
      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);

      // The reader's empty state, on this width too.
      await page.goto('/read/ddia');
      await expect(page.getByText("isn't on this device")).toBeVisible();
      await axe(page, `read, no PDF, on ${name}`);
      expect(csp).toEqual([]);
      await context.close();
    });
  }
});
