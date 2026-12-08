import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { type Browser, expect, type Page, test } from '@playwright/test';

// The library (ADR-0036): a PDF kept on the device and read with pdf.js, a
// YouTube course in the Watch view, links studied from the Study view, the
// study session that times all three, and the StudyLM link.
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
    // The focus notes carry the plan: the milestones and the page you're on.
    const focus = studyLm.searchParams.getAll('focus').join('');
    expect(focus).toContain('By the end I must be able to:');
    expect(focus).toContain('at page 3');

    // The book's contents, its own links, and a search across it.
    await page.getByRole('button', { name: 'Contents' }).click();
    await page.getByRole('button', { name: 'Chapter 1' }).click();
    await expect(sheet(page, 1)).toContainText('Study Track test page 1');
    await expect(
      page.getByRole('link', {
        name: 'https://docs.python.org/3/ (opens in a new tab)',
      }),
    ).toHaveAttribute('href', 'https://docs.python.org/3/');
    await page
      .getByRole('button', { name: 'Go to the linked place in the book' })
      .click();
    await expect(sheet(page, 3)).toContainText('Study Track test page 3');
    await page.getByRole('button', { name: 'Search', exact: true }).click();
    await page
      .getByRole('searchbox', { name: 'Words to find' })
      .fill('chapter');
    await page.getByRole('button', { name: 'Find' }).click();
    await expect(page.getByText('3 matches on 3 pages.')).toBeVisible();
    await page.getByRole('button', { name: /^p\. 2 / }).click();
    await expect(sheet(page, 2)).toContainText('Chapter 2');
    await expect(page.locator('.text-layer .hit')).not.toHaveCount(0);
    await axe(page, 'read, with search');
    await page.keyboard.press('End');
    await expect(sheet(page, 3)).toContainText('Study Track test page 3');

    // Opening the book started the timer: five minutes, logged on its
    // skill with the pages read.
    const log = page.locator('st-study-panel').getByRole('button', {
      name: /^Log/,
    });
    await expect(log).toBeDisabled();
    await page.clock.fastForward('05:00');
    await expect(log).toHaveText(/Log 0\.1 h/);
    await log.click();
    await expect(page.getByText('Logged 0.1 h on #1')).toBeVisible();
    await page.goto('/today');
    await expect(
      page.getByText('Read Fluent Python, 2nd edition (your copy), pp. 1–3'),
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

  test('studies a link from the Study view, timed across the app', async ({
    browser,
  }) => {
    const { context, page, csp } = await device(browser);
    await page.route('https://docs.python.org/**', (route) =>
      route.fulfill({ contentType: 'text/html', body: '<title>Docs</title>' }),
    );
    await page.clock.install();
    await page.goto('/learn');
    await page
      .locator('st-material')
      .getByRole('link', { name: 'The Python Tutorial', exact: true })
      .first()
      .click();
    await expect(
      page.getByRole('heading', { name: 'The Python Tutorial' }),
    ).toBeVisible();

    // Opening the link starts the timer, and puts it in progress.
    const popup = page.waitForEvent('popup');
    await page.getByRole('link', { name: /^Open docs\.python\.org/ }).click();
    await (await popup).close();
    await expect(page.getByRole('timer')).toBeVisible();
    await expect(
      page.getByRole('combobox', { name: 'Status of The Python Tutorial' }),
    ).toHaveValue('doing');
    await axe(page, 'study');

    // Elsewhere in the app, the bar keeps it, and logs it.
    await page.clock.fastForward('10:00');
    await page
      .getByRole('navigation', { name: 'Views' })
      .getByRole('link', { name: /^Today/ })
      .click();
    const bar = page.getByRole('region', { name: 'Study timer' });
    await expect(bar).toContainText('Studying The Python Tutorial');
    await axe(page, 'today, with the timer bar');
    await bar.getByRole('button', { name: 'Log 0.15 h' }).click();
    await expect(page.getByText('Logged 0.15 h on #1')).toBeVisible();
    await expect(bar).toHaveCount(0);
    await expect(page.getByText('Studied The Python Tutorial')).toBeVisible();
    expect(csp).toEqual([]);
    await context.close();
  });

  test('a video picks up where you stopped, and playing it starts the timer', async ({
    browser,
  }) => {
    const { context, page } = await device(browser);
    // A stand-in player that talks like YouTube's: it plays at 2:05, then
    // pauses there.
    await page.route('https://www.youtube-nocookie.com/**', (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: `<!doctype html><html lang="en"><title>Player</title><body><script>
          let told = false;
          addEventListener('message', () => {
            if (told) return;
            told = true;
            const say = (info) => parent.postMessage(
              JSON.stringify({ event: 'infoDelivery', info }), '*');
            say({ currentTime: 125.4, playerState: 1 });
            setTimeout(() => say({ currentTime: 125.4, playerState: 2 }), 200);
          });
        </script></body></html>`,
      }),
    );
    // A single video: a playlist's spot spans videos, so it isn't kept.
    await page.goto('/watch/pg-course');
    const panel = page.locator('st-study-panel');
    await expect(panel.getByRole('button', { name: 'Pause' })).toBeVisible();
    await expect(page.getByText('At 2:05.')).toBeVisible();

    await page.reload();
    await expect(page.locator('iframe')).toHaveAttribute('src', /start=122/);
    await expect(page.getByText('Picks up at 2:02')).toBeVisible();
    await page.getByRole('button', { name: 'Play from the start' }).click();
    await expect(page.locator('iframe')).not.toHaveAttribute('src', /start=/);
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

      // The reader's empty state and the Study view, on this width too.
      await page.goto('/read/ddia');
      await expect(page.getByText("isn't on this device")).toBeVisible();
      await axe(page, `read, no PDF, on ${name}`);
      await page.goto('/study/pg-docs');
      await expect(page.getByRole('link', { name: /^Open / })).toBeVisible();
      await axe(page, `study, on ${name}`);
      expect(csp).toEqual([]);
      await context.close();
    });
  }
});
