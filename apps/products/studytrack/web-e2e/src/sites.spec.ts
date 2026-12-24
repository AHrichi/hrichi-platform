import AxeBuilder from '@axe-core/playwright';
import {
  type Browser,
  type BrowserContextOptions,
  expect,
  type Page,
  test,
} from '@playwright/test';

// Websites inside the app (ADR-0060): a course under Study Track's own bar,
// timed and kept open; a site that refuses; StudyLM. The sites are stand-ins
// answering for their real addresses, so the app's real security policy and
// the browser's own rules decide what shows.

const html = (title: string, body = '') => `<!doctype html>
<html lang="en">
  <head>
    <meta name="viewport" content="width=device-width">
    <title>${title}</title>
  </head>
  <body><main><h1>${title}</h1>${body}</main></body>
</html>`;

async function device(browser: Browser, options: BrowserContextOptions = {}) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
    ...options,
  });
  const page = await context.newPage();
  const csp: string[] = [];
  page.on('console', (m) => {
    if (/Content Security Policy/i.test(m.text())) csp.push(m.text());
  });
  // Explain looks for Ollama on this device: there is none.
  await page.route('http://127.0.0.1:11434/**', (route) => route.abort());
  await page.route('https://react.dev/**', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: route.request().url().endsWith('/thinking')
        ? html(
            'Thinking in React',
            '<p><a href="https://react.dev/away" target="_top">Take over</a></p>',
          )
        : html(
            'Quick Start',
            '<p><a href="https://react.dev/learn/thinking">Next page</a></p>',
          ),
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

/** How far the page scrolls sideways: it never should. */
const sideways = (page: Page) =>
  page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );

/** The material's row, in the Learn view of its skill. */
const row = (page: Page, name: string) =>
  page.locator('st-material').getByRole('link', { name, exact: true }).first();

const site = (page: Page) => page.frameLocator('st-site-view iframe');
const heading = (page: Page, name: string) =>
  site(page).getByRole('heading', { name });

test.describe('Study Track, websites inside the app', () => {
  test('a course opens in the app, keeps its page while it is timed, and is logged', async ({
    browser,
  }) => {
    const { context, page, csp } = await device(browser);
    await page.clock.install({ time: new Date('2026-12-08T09:00:00') });
    await page.goto('/learn?skill=39#skill');
    await row(page, 'Learn React').click();
    await expect(page).toHaveURL('/site/react-learn');
    await expect(heading(page, 'Quick Start')).toBeVisible();
    // The site has the screen: the tabs step aside.
    const views = page.getByRole('navigation', { name: 'Views' });
    await expect(views).toHaveCount(0);
    await axe(page, 'a site');

    // Its links move the site, and can't take the app's place.
    await site(page).getByRole('link', { name: 'Next page' }).click();
    await expect(heading(page, 'Thinking in React')).toBeVisible();
    await site(page).getByRole('link', { name: 'Take over' }).click();
    await expect(heading(page, 'Thinking in React')).toBeVisible();
    await expect(page).toHaveURL('/site/react-learn');

    // Elsewhere in the app the time goes on, and the site waits out of sight.
    await page.clock.fastForward('10:00');
    await page.getByRole('link', { name: 'Back to Learn' }).click();
    await expect(views).toBeVisible();
    const bar = page.getByRole('region', { name: 'Study timer' });
    await expect(bar).toContainText('Studying Learn React');
    await expect(page.locator('st-site-view iframe')).toBeHidden();
    await axe(page, 'learn, with a site kept open');
    await bar.getByRole('link', { name: 'Learn React' }).click();
    await expect(heading(page, 'Thinking in React')).toBeVisible();

    // The session is beside it: its state, then the log.
    await page.getByRole('button', { name: 'Study session' }).click();
    const side = page.getByRole('region', { name: 'Study session' });
    await expect(
      side.getByRole('combobox', { name: 'Status of Learn React' }),
    ).toHaveValue('doing');
    await axe(page, 'a site, with its session');
    await side.getByRole('button', { name: 'Log 0.15 h' }).click();
    await page
      .getByRole('dialog', { name: 'What do you remember?' })
      .getByRole('button', { name: 'Log 0.15 h' })
      .click();
    await expect(page.getByText('Logged 0.15 h on #39')).toBeVisible();
    expect(csp).toEqual([]);
    await context.close();
  });

  test('on a phone: one row above the site, a menu, and Explain with what was copied', async ({
    browser,
  }) => {
    const { context, page, csp } = await device(browser, {
      viewport: { width: 390, height: 800 },
      hasTouch: true,
      isMobile: true,
      permissions: ['clipboard-read', 'clipboard-write'],
    });
    await page.goto('/site/react-learn');
    await expect(heading(page, 'Quick Start')).toBeVisible();
    const bar = await page.locator('st-site-view .topbar').boundingBox();
    expect(bar?.height).toBeLessThanOrEqual(64);
    expect(await sideways(page)).toBeLessThanOrEqual(0);
    await axe(page, 'a site on a phone');

    await page.locator('st-site-view .menu > summary').tap();
    await expect(
      page.getByRole('link', { name: 'Open in a new tab' }),
    ).toHaveAttribute('href', 'https://react.dev/learn');
    await axe(page, 'a site on a phone, its menu');
    await page.keyboard.press('Escape');

    // The app can't read the site, so what was copied is one press away.
    await page.evaluate(() =>
      navigator.clipboard.writeText('A component is a function.'),
    );
    await page.getByRole('button', { name: 'Explain', exact: true }).tap();
    await page.getByRole('button', { name: 'Paste what you copied' }).tap();
    await expect(page.locator('st-tutor blockquote')).toHaveText(
      'A component is a function.',
    );
    expect(await sideways(page)).toBeLessThanOrEqual(0);
    await axe(page, 'a site on a phone, Explain');
    expect(csp).toEqual([]);
    await context.close();
  });

  test('a site that refuses moves to its own tab, until it is asked back', async ({
    browser,
  }) => {
    const { context, page } = await device(browser);
    await context.route('https://www.example.com/**', (route) =>
      route.fulfill({
        contentType: 'text/html',
        headers: { 'x-frame-options': 'DENY' },
        body: html('My course'),
      }),
    );
    // A link of the learner's own, which nobody checked.
    await page.goto('/learn?skill=39#skill');
    await page.getByRole('button', { name: /^Add your own/ }).click();
    await page.getByLabel('Title').fill('My course');
    await page
      .getByLabel('Link', { exact: true })
      .fill('https://www.example.com/course');
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    await row(page, 'My course').click();

    // The browser doesn't tell an app that a site refused, so it asks.
    await expect(page.getByText('Is example.com showing below?')).toBeVisible();
    await expect(heading(page, 'My course')).toHaveCount(0);
    await axe(page, 'a site nobody checked');
    const popup = page.waitForEvent('popup');
    await page.getByRole('link', { name: 'No, open it in a new tab' }).click();
    const tab = await popup;
    await expect(tab.getByRole('heading', { name: 'My course' })).toBeVisible();
    await tab.close();

    // The Study view takes over, timed; the choice can be undone.
    await expect(page).toHaveURL(/\/study\/u/);
    await expect(page.getByRole('timer')).toBeVisible();
    await expect(
      page.getByText('You chose a new tab for example.com on this device.'),
    ).toBeVisible();
    await axe(page, 'the Study view of a site that refused');
    await page
      .getByRole('button', { name: 'Show it in the app again' })
      .click();
    await page.getByRole('link', { name: 'Study it here' }).click();
    await expect(page).toHaveURL(/\/site\/u/);
    await context.close();
  });

  test('a page counts as open while its trackers still load', async ({
    browser,
  }) => {
    const { context, page } = await device(browser);
    await page.route('https://react.dev/**', (route) =>
      // The picture never comes, so the browser never says "loaded".
      route.request().url().endsWith('/tracker.png')
        ? undefined
        : route.fulfill({
            contentType: 'text/html',
            body: html('Quick Start', '<img alt="" src="/tracker.png">'),
          }),
    );
    await page.goto('/site/react-learn', { waitUntil: 'commit' });
    await expect(heading(page, 'Quick Start')).toBeVisible();
    await expect(page.locator('st-site-view .where-line')).toHaveText(
      'react.dev',
    );
    await expect(page.locator('st-site-view .progress')).toHaveCount(0);
    await context.close();
  });

  test('without a connection it waits, then opens by itself', async ({
    browser,
  }) => {
    const { context, page } = await device(browser);
    await page.goto('/learn?skill=39#skill');
    await row(page, 'Learn React').click();
    await expect(heading(page, 'Quick Start')).toBeVisible();
    await page.getByRole('button', { name: 'Study session' }).click();
    await page
      .getByRole('button', { name: 'Stop timing, without logging' })
      .click();
    await page.getByRole('link', { name: 'Back to Learn' }).click();
    // Nothing times it now, so the site is closed.
    await expect(page.locator('st-site-view')).toHaveCount(0);

    await context.setOffline(true);
    await row(page, 'Learn React').click();
    await expect(
      page.getByText(/You're offline, and react\.dev needs the internet/),
    ).toBeVisible();
    await axe(page, 'a site, offline');
    await context.setOffline(false);
    await expect(heading(page, 'Quick Start')).toBeVisible();
    await context.close();
  });

  test('StudyLM opens in the app with the plan, and can still ask its questions', async ({
    browser,
  }) => {
    const { context, page, csp } = await device(browser);
    await page.route('http://localhost:4307/**', (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: html(
          'Roadmap',
          `<button onclick="this.textContent = confirm('Sure?') ? 'Deleted' : 'Kept'">Delete</button>
           <label>Answer <input></label>`,
        ),
      }),
    );
    page.on('dialog', (dialog) => void dialog.accept());
    await page.goto('/site/react-learn');
    await expect(heading(page, 'Quick Start')).toBeVisible();
    await page.locator('st-site-view .menu > summary').click();
    await page.getByRole('link', { name: 'Study in StudyLM' }).click();
    await expect(page).toHaveURL('/studylm/39?m=react-learn');

    const lm = page.frameLocator('st-study-lm iframe');
    await expect(lm.getByRole('heading', { name: 'Roadmap' })).toBeVisible();
    const address = new URL(
      (await page.locator('st-study-lm iframe').getAttribute('src')) ?? '',
    );
    expect(address.pathname).toBe('/roadmap');
    expect(address.searchParams.get('new')).toBe('React');
    expect(address.searchParams.getAll('focus').join('')).toContain(
      'By the end I must be able to:',
    );
    // It asks before it deletes, with the browser's own dialog.
    await lm.getByRole('button', { name: 'Delete' }).click();
    await expect(lm.getByRole('button', { name: 'Deleted' })).toBeVisible();
    await axe(page, 'StudyLM');

    // It works on while you're back in the course, as another tab would.
    const answer = lm.getByRole('textbox', { name: 'Answer' });
    await answer.fill('half an ans');
    await page.getByRole('link', { name: 'Back to Learn React' }).click();
    await expect(page).toHaveURL('/site/react-learn');
    await expect(heading(page, 'Quick Start')).toBeVisible();
    // The course has the keyboard again.
    await expect(page.locator('st-site-view iframe')).toBeFocused();
    await expect(answer).toBeHidden();

    await page.locator('st-site-view .menu > summary').click();
    await page.getByRole('link', { name: 'Study in StudyLM' }).click();
    await expect(answer).toHaveValue('half an ans');
    await page
      .getByRole('button', { name: 'Start again with your latest notes' })
      .click();
    await expect(answer).toHaveValue('');
    await axe(page, 'StudyLM, come back to');
    expect(csp).toEqual([]);
    await context.close();
  });
});
