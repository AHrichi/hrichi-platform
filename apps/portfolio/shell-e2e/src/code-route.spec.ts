import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, test } from './support/test';
import { appIsPublic, chooseLanguage } from './support/site';

// Code de la Route, the driving course and its simulator (ADR-0071).
// Everything stays on the device: no server is called.
const STANDALONE = 'http://localhost:4321/';

// A cached app must not carry from one test to the next.
test.use({ serviceWorkers: 'block' });

const SCREENS = {
  driving: ['', 'drive', 'drive/quick', 'drive/first-start', 'garage'],
  learning: ['course', 'course/ch2', 'course/ch5', 'course/ch11', 'progress'],
  testing: [
    'tests',
    'tests/practice',
    'tests/exam',
    'tests/crossroads',
    'tests/cards',
    'tests/videos',
  ],
} as const;

/** The language and the car to start with, unless the test changed them. */
async function begin(
  page: Page,
  { language = 'en', theme = 'light', state = {} } = {},
): Promise<void> {
  await page.addInitScript(
    ([lang, look, saved]) => {
      localStorage.setItem('preferred_language', lang);
      localStorage.setItem('ah.theme', look);
      if (!localStorage.getItem('code-route.v1')) {
        localStorage.setItem('code-route.v1', saved);
      }
    },
    [language, theme, JSON.stringify({ sound: false, ...state })] as const,
  );
}

/** Opens a page and waits for it: a first load is slow on a busy machine. */
async function open(page: Page, url: string): Promise<void> {
  await page.goto(url);
  await expect(page.locator('cr-shell h1').first()).toBeVisible({
    timeout: 20_000,
  });
}

async function passesAxe(page: Page): Promise<void> {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(violations).toEqual([]);
}

/** The page shows the last tap: two frames, as one may be under way. */
const painted = (page: Page): Promise<void> =>
  page.evaluate(
    () =>
      new Promise<void>((done) => {
        requestAnimationFrame(() => requestAnimationFrame(() => done()));
      }),
  );

test.describe('Code de la Route, standalone', () => {
  for (const [language, theme, width] of [
    ['en', 'light', 1280],
    ['ar', 'dark', 390],
  ] as const) {
    for (const [area, screens] of Object.entries(SCREENS)) {
      test(`the ${area} screens pass axe, ${language}, ${theme}, ${width} px wide`, async ({
        page,
      }) => {
        test.slow();
        await page.setViewportSize({ width, height: 844 });
        await begin(page, { language, theme });
        for (const screen of screens) {
          await open(page, STANDALONE + screen);
          await expect(page.locator('html')).toHaveAttribute('lang', language);
          await test.step(screen || 'home', () => passesAxe(page));
          const over = await page.evaluate(
            () => document.documentElement.scrollWidth - window.innerWidth,
          );
          expect(over, `${screen} scrolls sideways`).toBeLessThanOrEqual(0);
        }
      });
    }
  }

  test('says why after a practice answer, and brings a mistake back', async ({
    page,
  }) => {
    await begin(page);
    await open(page, `${STANDALONE}tests/practice?chapter=ch2`);
    const options = page.locator('.options button');
    // Whichever is right, one of ten first options is wrong.
    for (let i = 1; i <= 10; i++) {
      await expect(page.locator('h1')).toHaveText(`Question ${i} of 10`);
      await options.first().click();
      await expect(page.locator('.verdict')).toBeVisible();
      const next = page.getByRole('button', { name: /^(Next|Finish)$/ });
      await expect(next).toBeFocused();
      await next.press('Enter');
    }
    await expect(page.locator('h1')).toContainText('of 10');
    await open(page, `${STANDALONE}tests`);
    await expect(page.locator('a[href$="tests/mistakes"]')).toBeVisible();
  });

  test('a crossroads is solved by tapping the cars in their order', async ({
    page,
  }) => {
    await begin(page);
    await open(page, `${STANDALONE}tests/crossroads`);
    const waiting = page.locator('.pick[aria-disabled="false"]');
    await expect(waiting.first()).toBeVisible();
    // A wrong tap says who goes and leaves the cars as they are.
    for (let left = await waiting.count(); left > 0;) {
      for (let i = 0; i < left; i++) {
        await waiting.nth(i).click();
        await painted(page);
        if ((await waiting.count()) < left) break;
      }
      const now = await waiting.count();
      expect(now).toBe(left - 1);
      left = now;
    }
    await expect(page.locator('.side ol li').first()).toBeVisible();
  });

  test('starts the engine and pulls away with the keyboard', async ({
    page,
  }) => {
    test.slow();
    await begin(page, { state: { car: 'hatch', view: 'top' } });
    await open(page, `${STANDALONE}drive/first-start`);
    await page.getByRole('button', { name: 'Start', exact: true }).click();
    const dash = page.locator('cr-dashboard');
    await expect(dash).toContainText('Engine off');
    await page.keyboard.down('KeyI');
    await expect(dash).not.toContainText('Engine off');
    await page.keyboard.up('KeyI');
    await page.keyboard.down('ShiftLeft');
    await page.keyboard.press('Digit1');
    await expect(dash).toContainText('Gear 1');
    await page.keyboard.press('Space');
    await page.keyboard.down('ArrowUp');
    await page.waitForTimeout(500);
    await page.keyboard.up('ShiftLeft');
    // The first decision of the drive: how it pulled away.
    await expect(page.locator('.said p')).toBeVisible({ timeout: 20_000 });
    await page.keyboard.up('ArrowUp');

    await page.keyboard.press('Escape');
    await expect(page.getByRole('heading', { name: 'Paused' })).toBeVisible();
    await passesAxe(page);
    await page.getByRole('button', { name: 'End the drive' }).click();
    await expect(page.locator('cr-drive-report')).toBeVisible();
    await passesAxe(page);
  });

  test('a quick decision is judged, and counts in the progress', async ({
    page,
  }) => {
    test.slow();
    await begin(page, { state: { car: 'old-saloon' } });
    await open(page, `${STANDALONE}drive/quick?skill=priority`);
    await page.getByRole('button', { name: 'Start', exact: true }).click();
    await page.getByRole('button', { name: 'Wait' }).click();
    // The figures it was judged on.
    await expect(page.locator('.verdict')).toContainText(/\d s away/);
    await passesAxe(page);
    await open(page, `${STANDALONE}progress`);
    await expect(page.getByText('Priority').first()).toBeVisible();
  });

  test('asks YouTube for nothing before play is pressed', async ({ page }) => {
    const asked: string[] = [];
    await page.route(/youtube/, (route) => {
      asked.push(route.request().url());
      return route.fulfill({ contentType: 'text/html', body: 'player' });
    });
    await begin(page);
    await open(page, `${STANDALONE}tests/videos`);
    await page.getByRole('button', { name: 'أ', exact: true }).first().click();
    await open(page, `${STANDALONE}tests/videos`);
    await expect(
      page.getByRole('button', { name: 'أ', exact: true }).first(),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(asked).toEqual([]);
    await page.locator('.poster button').click();
    await expect(page.locator('iframe')).toBeVisible();
    await expect.poll(() => asked.length).toBeGreaterThan(0);
    expect(asked[0]).toContain('https://www.youtube-nocookie.com/embed/');
  });
});

test.describe('Code de la Route, inside the portfolio', () => {
  test.skip(!appIsPublic('code-route'), 'Hidden in the portfolio');

  test('opens from the catalog and follows the site’s language', async ({
    page,
  }) => {
    await page.goto('/apps');
    await expect(
      page.locator('a[href$="/apps/code-route"]').first(),
    ).toBeAttached();
    await open(page, '/apps/code-route');
    await page.locator('cr-shell nav a[href$="course"]').click();
    await expect(page).toHaveURL(/\/apps\/code-route\/course$/);
    await chooseLanguage(page, 'ar');
    await expect(page.locator('cr-shell h1')).toHaveText('الدروس');
    // The drawings come from the app's own address, not the site's.
    await open(page, '/apps/code-route/course/ch6');
    const drawing = page.locator('cr-rule-card img').first();
    await drawing.scrollIntoViewIfNeeded();
    await expect
      .poll(() => drawing.evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBeGreaterThan(0);
    // Measured from the top: a box half under the sticky header isn't small.
    await page.evaluate(() => window.scrollTo(0, 0));
    await passesAxe(page);
  });
});
