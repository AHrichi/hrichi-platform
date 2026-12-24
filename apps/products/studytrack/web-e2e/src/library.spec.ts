import { readFileSync } from 'node:fs';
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
  // Nor StudyLM itself.
  await page.route('http://localhost:4307/**', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><html lang="en"><title>StudyLM</title><body></body></html>',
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

/** A page of the book, once the reader is on it. */
const sheet = (page: Page, n: number) => {
  const where = page.locator('st-read .where input');
  return {
    toContainText: async (text: string) => {
      await expect(where).toHaveValue(String(n));
      await expect(
        page.getByRole('group', { name: `Page ${n}`, exact: true }),
      ).toContainText(text);
    },
  };
};
/** Opens the reader's More menu and picks an item. */
const more = async (page: Page, item: RegExp) => {
  await page.locator('st-read .menu > summary').click();
  await page.getByRole('button', { name: item }).click();
};
/** A page of the book, wherever the reader is. */
const sheetAt = (page: Page, n: number) =>
  page.getByRole('group', { name: `Page ${n}`, exact: true });

test.describe('Study Track, the library', () => {
  test('reads a PDF kept on this device, comes back to the page, and logs the reading', async ({
    browser,
  }) => {
    const { context, page, csp } = await device(browser);
    await page.clock.install();
    await page.goto('/read/fluent');
    await expect(page.getByText("isn't on this device")).toBeVisible();
    await page.locator('st-read input[type=file]').setInputFiles(PDF);

    await sheet(page, 1).toContainText('Study Track test page 1');
    // Like a reading app, the book fills the screen: no header, no tabs.
    await expect(page.getByRole('navigation', { name: 'Views' })).toHaveCount(
      0,
    );
    await page.getByRole('button', { name: 'Next page' }).click();
    await sheet(page, 2).toContainText('Chapter 2');
    // The top bar names the chapter you're in.
    await expect(page.locator('st-read .where-line')).toContainText(
      'Chapter 2',
    );
    await page.keyboard.press('ArrowRight');
    await sheet(page, 3).toContainText('Study Track test page 3');

    // The page is remembered (and synced) once you stay on it a moment.
    await page.clock.fastForward(2000);
    await page.reload();
    await sheet(page, 3).toContainText('Study Track test page 3');
    await page.locator('st-read .menu > summary').click();
    // StudyLM opens inside the app too, and the book is where it was.
    await page.getByRole('link', { name: /Study in StudyLM/ }).click();
    await expect(page).toHaveURL('/studylm/1?m=fluent&p=3');
    const studyLm = new URL(
      (await page.locator('st-study-lm iframe').getAttribute('src')) ?? '',
    );
    expect(studyLm.pathname).toBe('/roadmap');
    expect(studyLm.searchParams.get('new')).toBe('Python for backend');
    expect(studyLm.searchParams.get('from')).toBe('studytrack');
    // The focus notes carry the plan: the milestones and the page you're on.
    const focus = studyLm.searchParams.getAll('focus').join('');
    expect(focus).toContain('By the end I must be able to:');
    expect(focus).toContain('at page 3');
    await page.getByRole('link', { name: /^Back to / }).click();
    await sheet(page, 3).toContainText('Study Track test page 3');
    await page.locator('st-read .menu > summary').click();
    await page.keyboard.press('Escape');
    await expect(page.locator('st-read .menu')).not.toHaveAttribute('open');

    // The book's contents, its own links, and a search across it.
    await page.getByRole('button', { name: 'Contents' }).click();
    await page.getByRole('button', { name: 'Chapter 1' }).click();
    await sheet(page, 1).toContainText('Study Track test page 1');
    // The page's links: over the page, and listed in Contents.
    const pageOne = page.locator('st-pdf-page[data-page="1"]');
    await expect(
      pageOne.getByRole('link', {
        name: 'https://docs.python.org/3/ (opens in a new tab)',
      }),
    ).toHaveAttribute('href', 'https://docs.python.org/3/');
    const side = page.locator('st-read .side');
    await expect(
      side.getByRole('link', {
        name: 'https://docs.python.org/3/ (opens in a new tab)',
      }),
    ).toHaveAttribute('href', 'https://docs.python.org/3/');
    await expect(
      side.getByRole('button', { name: 'Go to p. 3' }),
    ).toBeVisible();
    await pageOne
      .getByRole('button', { name: 'Go to the linked place in the book' })
      .click();
    await sheet(page, 3).toContainText('Study Track test page 3');
    await page.getByRole('button', { name: 'Search', exact: true }).click();
    await page
      .getByRole('searchbox', { name: 'Words to find' })
      .fill('chapter');
    await page.getByRole('button', { name: 'Find' }).click();
    await expect(page.getByText('3 matches on 3 pages.')).toBeVisible();
    await page.getByRole('button', { name: /^p\. 2 / }).click();
    await sheet(page, 2).toContainText('Chapter 2');
    await expect(page.locator('.hit-box')).not.toHaveCount(0);
    await axe(page, 'read, with search');
    await page.keyboard.press('End');
    await sheet(page, 3).toContainText('Study Track test page 3');

    // A tap on the page puts the bars away; Escape brings them back.
    await page
      .locator('#read-side')
      .getByRole('button', { name: 'Close' })
      .click();
    const reader = page.locator('st-read .reader');
    await page
      .locator('st-read .stage')
      .click({ position: { x: 200, y: 300 } });
    await expect(reader).not.toHaveClass(/\bchrome\b/);
    await page.keyboard.press('Escape');
    await expect(reader).toHaveClass(/\bchrome\b/);
    // The slider at the bottom goes to a page.
    await page.getByRole('slider', { name: 'Go to page' }).fill('2');
    await sheet(page, 2).toContainText('Chapter 2');
    await page.keyboard.press('End');
    await sheet(page, 3).toContainText('Study Track test page 3');

    // Opening the book started the timer: five minutes, logged on its
    // skill with the pages read.
    await page.getByRole('button', { name: /^Study session/ }).click();
    const log = page.locator('st-study-panel').getByRole('button', {
      name: /^Log/,
    });
    await expect(log).toBeDisabled();
    await page.clock.fastForward('05:00');
    await expect(log).toHaveText(/Log 0\.1 h/);
    await log.click();
    await page
      .getByRole('dialog', { name: 'What do you remember?' })
      .getByRole('button', { name: 'Log 0.1 h' })
      .click();
    await expect(page.getByText('Logged 0.1 h on #1')).toBeVisible();
    await page.goto('/today');
    await expect(
      page.getByText('Read Fluent Python, 2nd edition (your copy), pp. 1–3'),
    ).toBeVisible();

    // Learn says where you are, and frees the PDF.
    await page.goto('/learn?skill=1#skill');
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

  test('highlights, notes and bookmarks stay with the book; search steps; thumbnails, layouts and themes', async ({
    browser,
  }) => {
    const { context, page, csp } = await device(browser);
    await page.goto('/read/fluent');
    await page.locator('st-read input[type=file]').setInputFiles(PDF);
    await sheet(page, 1).toContainText('Study Track test page 1');

    // Select a sentence, highlight it green from the tools beside it.
    await page.getByRole('button', { name: 'Next page' }).click();
    await sheet(page, 2).toContainText('Chapter 2');
    await sheetAt(page, 2)
      .locator('.text-layer span', {
        hasText: 'Chapter 2: a sentence you can select.',
      })
      .selectText();
    await page
      .getByRole('toolbar', { name: 'Selected text' })
      .getByRole('button', { name: 'Highlight green' })
      .click();
    await expect(sheetAt(page, 2).locator('.mark-green')).toHaveCount(1);
    await expect(
      page.getByRole('toolbar', { name: 'Selected text' }),
    ).toHaveCount(0);

    // B bookmarks the page you're on.
    await page.keyboard.press('b');
    await expect(
      page.getByRole('button', { name: 'Bookmark' }),
    ).toHaveAttribute('aria-pressed', 'true');

    // The Notes panel lists them; a note sticks to the highlight.
    await more(page, /^Notes and bookmarks/);
    await expect(page.locator('.side .quote')).toHaveText(
      'Chapter 2: a sentence you can select.',
    );
    const note = page.getByRole('textbox', {
      name: 'Note on the highlight on p. 2',
    });
    await note.fill('The key sentence.');
    await note.blur();
    await expect(sheetAt(page, 2).locator('.mark-note')).toHaveCount(1);
    await axe(page, 'read, with notes');

    // Exported as Markdown.
    const downloading = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download .md' }).click();
    const file = await (await downloading).path();
    const markdown = readFileSync(file, 'utf8');
    expect(markdown).toContain('# Fluent Python, 2nd edition (your copy)');
    expect(markdown).toContain('> Chapter 2: a sentence you can select.');
    expect(markdown).toContain('The key sentence.');
    expect(markdown).toContain('## Bookmarks');

    // They stay on the device with the book.
    await page.reload();
    await sheet(page, 2).toContainText('Chapter 2');
    await expect(sheetAt(page, 2).locator('.mark-green')).toHaveCount(1);
    await more(page, /^Notes and bookmarks/);
    await expect(note).toHaveValue('The key sentence.');

    // Search steps through the matches, Enter and Shift+Enter.
    await page.keyboard.press('Control+f');
    const query = page.getByRole('searchbox', { name: 'Words to find' });
    await expect(query).toBeFocused();
    await query.fill('chapter');
    await query.press('Enter');
    const counter = page.locator('.match-count');
    await expect(counter).toHaveText('2 of 3');
    await expect(page.locator('.hit-box.current')).toHaveCount(1);
    await query.press('Enter');
    await expect(counter).toHaveText('3 of 3');
    await sheet(page, 3).toContainText('Chapter 3');
    await query.press('Shift+Enter');
    await query.press('Shift+Enter');
    await expect(counter).toHaveText('1 of 3');
    await sheet(page, 1).toContainText('Chapter 1');

    // Thumbnails go to a page, and Back returns.
    await page.getByRole('button', { name: 'Pages', exact: true }).click();
    await page.getByRole('button', { name: 'Page 3', exact: true }).click();
    await sheet(page, 3).toContainText('Chapter 3');
    await page.getByRole('button', { name: /Back to p\. 1/ }).click();
    await sheet(page, 1).toContainText('Chapter 1');
    await axe(page, 'read, with thumbnails');

    // Page by page, two across, at night; kept for next time.
    await page.getByRole('button', { name: 'Reading settings' }).click();
    await page.getByRole('radio', { name: 'Page by page' }).click();
    await expect(page.locator('st-pdf-page')).toHaveCount(1);
    await page.getByRole('radio', { name: 'Two pages' }).click();
    await expect(page.locator('st-pdf-page')).toHaveCount(2);
    await page.getByRole('radio', { name: 'Night' }).click();
    await expect(page.locator('st-read .reader')).toHaveClass(/theme-night/);
    await page.reload();
    await expect(page.locator('st-pdf-page')).toHaveCount(2);
    await expect(page.locator('st-read .reader')).toHaveClass(/theme-night/);

    // ? lists the keys.
    await page.locator('st-read .stage').focus();
    await page.keyboard.press('?');
    await expect(
      page.getByRole('dialog', { name: 'Reader shortcuts' }),
    ).toBeVisible();
    await axe(page, 'read, shortcuts');
    await page.keyboard.press('Escape');

    // On a phone too.
    await page.setViewportSize({ width: 390, height: 844 });
    await more(page, /^Notes and bookmarks/);
    await axe(page, 'read on a phone, with notes');
    expect(csp).toEqual([]);
    await context.close();
  });

  test('studies a site that refuses to show inside from the Study view, timed across the app', async ({
    browser,
  }) => {
    const { context, page, csp } = await device(browser);
    await page.route('https://docs.github.com/**', (route) =>
      route.fulfill({ contentType: 'text/html', body: '<title>Docs</title>' }),
    );
    await page.clock.install();
    await page.goto('/learn?skill=37#skill');
    await page
      .locator('st-material')
      .getByRole('link', { name: 'GitHub Actions documentation', exact: true })
      .first()
      .click();
    await expect(
      page.getByRole('heading', { name: 'GitHub Actions documentation' }),
    ).toBeVisible();

    // It says why it can't open in here. Opening the link starts the timer,
    // and puts it in progress.
    await expect(
      page.getByText(/docs\.github\.com doesn't let other apps show/),
    ).toBeVisible();
    const popup = page.waitForEvent('popup');
    await page.getByRole('link', { name: /^Open docs\.github\.com/ }).click();
    await (await popup).close();
    await expect(page.getByRole('timer')).toBeVisible();
    await expect(
      page.getByRole('combobox', {
        name: 'Status of GitHub Actions documentation',
      }),
    ).toHaveValue('doing');
    await axe(page, 'study');

    // Elsewhere in the app, the bar keeps it, and logs it.
    await page.clock.fastForward('10:00');
    await page
      .getByRole('navigation', { name: 'Views' })
      .getByRole('link', { name: /^Today/ })
      .click();
    const bar = page.getByRole('region', { name: 'Study timer' });
    await expect(bar).toContainText('Studying GitHub Actions documentation');
    await axe(page, 'today, with the timer bar');
    await bar.getByRole('button', { name: 'Log 0.15 h' }).click();
    // Log asks what was recalled first (ADR-0038); it may stay empty.
    await page
      .getByRole('dialog', { name: 'What do you remember?' })
      .getByRole('button', { name: 'Log 0.15 h' })
      .click();
    await expect(page.getByText('Logged 0.15 h on #37')).toBeVisible();
    await expect(bar).toHaveCount(0);
    await expect(
      page.getByText('Studied GitHub Actions documentation'),
    ).toBeVisible();
    expect(csp).toEqual([]);
    await context.close();
  });

  test('focus blocks, the away check, the lock, recall and a card reviewed the next day', async ({
    browser,
  }) => {
    const { context, page, csp } = await device(browser);
    await page.route('https://docs.github.com/**', (route) =>
      route.fulfill({ contentType: 'text/html', body: '<title>Docs</title>' }),
    );
    await page.clock.install({ time: new Date('2026-12-08T09:00:00') });
    await page.goto('/learn?skill=37#skill');
    await page
      .locator('st-material')
      .getByRole('link', { name: 'GitHub Actions documentation', exact: true })
      .first()
      .click();
    const popup = page.waitForEvent('popup');
    await page.getByRole('link', { name: /^Open docs\.github\.com/ }).click();
    await (await popup).close();
    await expect(page.getByRole('timer')).toBeVisible();

    // A Pomodoro block ends at 25 minutes with a break.
    await page
      .getByRole('combobox', { name: 'Focus' })
      .selectOption('pomodoro');
    await expect(page.getByText('Block 1 · 25:00 left')).toBeVisible();
    await page.clock.fastForward('25:01');
    await expect(page.getByText(/Block done: take a break/)).toBeVisible();
    await expect(page.getByText(/^Break · 4:5\d left$/)).toBeVisible();
    await axe(page, 'study, on a break');
    await page.getByRole('button', { name: 'Skip the break' }).click();
    await expect(page.getByText(/^Block 2 · 2[45]:\d\d left$/)).toBeVisible();

    // A link studied in another tab times on by default; turned off,
    // leaving the app stops the timer, and coming back asks.
    const keep = page.getByRole('checkbox', {
      name: 'Keep timing when I leave the app',
    });
    await expect(keep).toBeChecked();
    await keep.uncheck();
    const visibility = (state: 'hidden' | 'visible') =>
      page.evaluate((s) => {
        Object.defineProperty(document, 'visibilityState', {
          configurable: true,
          get: () => s,
        });
        document.dispatchEvent(new Event('visibilitychange'));
      }, state);
    await visibility('hidden');
    await page.clock.fastForward('05:00');
    await visibility('visible');
    const away = page.getByRole('dialog', { name: 'Were you studying?' });
    await expect(away).toContainText('for 5 min');
    await axe(page, 'the away check');
    await away.getByRole('button', { name: 'Yes, count 5 min' }).click();
    await expect(away).toHaveCount(0);

    // Locked: the tabs step aside and leaving asks first.
    await page.getByRole('button', { name: 'Lock focus' }).click();
    await expect(page.getByRole('navigation', { name: 'Views' })).toHaveCount(
      0,
    );
    await page.goBack();
    const leave = page.getByRole('dialog', {
      name: 'Leave your focus session?',
    });
    await expect(leave).toBeVisible();
    await axe(page, 'the lock');
    await leave.getByRole('button', { name: 'Stay focused' }).click();
    await expect(
      page.getByRole('heading', { name: 'GitHub Actions documentation' }),
    ).toBeVisible();
    await expect(leave).toHaveCount(0);
    await page.getByRole('button', { name: 'Unlock', exact: true }).click();
    await expect(page.getByRole('navigation', { name: 'Views' })).toBeVisible();

    // Log: recall from memory, and leave a question for tomorrow.
    await page.getByRole('button', { name: /^Log \d/ }).click();
    const recall = page.getByRole('dialog', { name: 'What do you remember?' });
    await recall
      .getByLabel('What you recall')
      .fill('A job is a set of steps on one runner; jobs run side by side');
    await recall
      .getByLabel('Question', { exact: true })
      .fill('What makes one job wait for another?');
    await recall
      .getByLabel('Answer', { exact: true })
      .fill('needs: the job it waits for');
    await axe(page, 'the recall step');
    await recall.getByRole('button', { name: /and 1 card$/ }).click();
    await expect(
      page.getByText(/1 card to review from tomorrow/),
    ).toBeVisible();

    // The next day, it's due on Review.
    await page.clock.fastForward('24:00:00');
    await page.goto('/review');
    const tabs = page.getByRole('navigation', { name: 'Views' });
    await expect(
      tabs.getByRole('link', { name: /Review 1 due/ }),
    ).toBeVisible();
    await expect(page.locator('.question')).toHaveText(
      'What makes one job wait for another?',
    );
    await axe(page, 'review, a card');
    await page.getByRole('button', { name: 'I know it' }).click();
    await expect(page.locator('.answer')).toContainText('needs: the job');
    await axe(page, 'review, the answer');
    await page.getByRole('button', { name: /^Good/ }).click();
    await expect(
      page.getByText(/Done for today: 1 card reviewed/),
    ).toBeVisible();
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
      // Learn's long list offers Watch on its YouTube courses.
      await page.goto('/learn');
      await page
        .getByRole('button', { name: /^Every material, by phase/ })
        .click();
      await expect(
        page.locator('st-material a[href^="/watch/"]').first(),
      ).toBeVisible();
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
