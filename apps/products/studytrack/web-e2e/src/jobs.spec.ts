import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// Following applications up (ADR-0063), on the production build.
const CV = join(__dirname, 'fixtures/three-pages.pdf');

test.use({ serviceWorkers: 'block' });

/** Adds an application and opens its page. */
async function addAndOpen(
  page: Page,
  company: string,
  status: 'Ready to send' | 'Sent',
): Promise<void> {
  await page.goto('/jobs');
  const form = page.locator('form', { hasText: 'Company' });
  await form.getByLabel('Company').fill(company);
  await form.getByLabel('Role').fill('Full-stack developer');
  await form.getByLabel('Link to the ad').fill('jobs.example.com/7');
  await form.getByLabel('Status').selectOption(status);
  await form.getByRole('button', { name: /^Add and save/ }).click();
  await expect(page.getByRole('heading', { name: company })).toBeVisible();
}

test('keeps the letter, the ad and the CV of an application, until it is sent and after', async ({
  page,
}) => {
  await addAndOpen(page, 'Northwind', 'Ready to send');
  await expect(page.locator('.next')).toContainText('not sent yet');

  await page
    .getByRole('textbox', { name: 'Cover letter' })
    .fill('Dear Northwind,\n\nI build web apps.');
  // Leaving at once still saves the last words typed.
  await page
    .getByRole('textbox', { name: 'The ad', exact: true })
    .fill('We are looking for a developer');
  await page.locator('input[type=file]').setInputFiles(CV);
  await expect(page.locator('st-job-cv')).toContainText('three-pages.pdf');
  await expect(
    page.getByRole('link', { name: /^Open the ad/ }),
  ).toHaveAttribute('href', 'https://jobs.example.com/7');

  // All of it is there after a reload, the file byte for byte.
  await page.reload();
  await expect(page.getByRole('textbox', { name: 'Cover letter' })).toHaveValue(
    'Dear Northwind,\n\nI build web apps.',
  );
  await expect(
    page.getByRole('textbox', { name: 'The ad', exact: true }),
  ).toHaveValue('We are looking for a developer');
  const started = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Download' }).click();
  const download = await started;
  expect(download.suggestedFilename()).toBe('three-pages.pdf');
  expect(readFileSync(await download.path())).toEqual(readFileSync(CV));
  // It is kept as a PDF, whatever the browser called it.
  const type = await page.evaluate(
    () =>
      new Promise<string>((resolve, reject) => {
        const open = indexedDB.open('studytrack-job-files');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const all = open.result
            .transaction('cvs')
            .objectStore('cvs')
            .getAll();
          all.onsuccess = () => resolve(all.result[0].blob.type);
        };
      }),
  );
  expect(type).toBe('application/pdf');

  await page.getByRole('button', { name: 'I sent it' }).click();
  await expect(page.locator('.next')).toContainText('Write to them on');
  await page.getByRole('link', { name: 'All applications' }).click();
  await page.getByRole('radio', { name: 'Sent 1' }).click();
  const row = page.getByRole('list', { name: 'Applications' });
  await expect(row).toContainText('Northwind');
  await expect(row.locator('.st-tag')).toHaveText([
    /^\s*View CV/,
    /^\s*View letter/,
    'Ad',
  ]);
});

test('says what to do with a CV it cannot show', async ({ page }) => {
  await addAndOpen(page, 'Northwind', 'Sent');
  const dialog = page.getByRole('dialog');
  const add = page.locator('input[type=file]');
  await add.setInputFiles({
    name: 'my-cv.docx',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from('PK\u0003\u0004 made up'),
  });
  await page.getByRole('button', { name: 'View the CV' }).click();
  await expect(dialog).toContainText('my-cv.docx is a Word document');
  await expect(dialog.getByRole('link', { name: 'Download' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Done' }).click();

  await add.setInputFiles({
    name: 'broken.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.7 and nothing else'),
  });
  await expect(page.locator('st-job-cv')).toContainText('broken.pdf');
  await page.getByRole('button', { name: 'View the CV' }).click();
  await expect(dialog.getByRole('alert')).toContainText(
    "This PDF can't be shown here",
  );
});

test('says when to write to a company that stays silent, and gives the words', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await addAndOpen(page, 'Contoso', 'Sent');
  // Sent ten days ago.
  const day = new Date(Date.now() - 10 * 86_400_000);
  const iso = [
    day.getFullYear(),
    String(day.getMonth() + 1).padStart(2, '0'),
    String(day.getDate()).padStart(2, '0'),
  ].join('-');
  await page.getByLabel('Day: Sent').fill(iso);
  await expect(page.locator('.next')).toContainText('no answer yet');
  await page.getByText('A message to start from').click();
  await page.getByRole('radio', { name: 'English' }).click();
  await page.getByRole('button', { name: 'Copy the message' }).click();
  await expect(page.getByRole('status').last()).toContainText('Message copied');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(
    'I applied to Contoso for the Full-stack developer position',
  );

  // Today says so too, and one tap there notes it.
  await page.goto('/today');
  await expect(
    page.getByRole('navigation', { name: 'Views' }).getByText('Jobs 1'),
  ).toBeVisible();
  await page.getByRole('button', { name: /^I wrote to them/ }).click();
  await expect(page.getByRole('heading', { name: 'Follow up' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('heading', { name: 'Follow up' })).toBeVisible();
});

for (const [name, width, scheme] of [
  ['a phone', 375, 'light'],
  ['a tablet, dark', 820, 'dark'],
  ['a laptop', 1280, 'light'],
] as const) {
  test(`shows the CV and the letter inside the app, on ${name}`, async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width, height: 800 },
      colorScheme: scheme,
      reducedMotion: 'reduce',
      serviceWorkers: 'block',
    });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    const axe = async (what: string) => {
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect(
        violations.map(
          (v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join()}`,
        ),
        what,
      ).toEqual([]);
    };
    await addAndOpen(page, 'Northwind', 'Sent');
    await page
      .getByRole('textbox', { name: 'Cover letter' })
      .fill(`Dear Northwind,\n\n${'I build web apps. '.repeat(120)}`);
    await page.locator('input[type=file]').setInputFiles(CV);

    // From its page: every page of the PDF, as text and as a drawing.
    const dialog = page.getByRole('dialog');
    await page.getByRole('button', { name: 'View the CV' }).click();
    await expect(dialog).toContainText('Full-stack developer at Northwind');
    await expect(dialog.getByRole('status')).toHaveText('3 pages');
    const first = dialog.getByRole('group', { name: 'Page 1' });
    await expect(first.locator('.text-layer span').first()).toBeAttached();
    const drawn = () =>
      first.locator('canvas').evaluate((el) => {
        const canvas = el as HTMLCanvasElement;
        const at = canvas.getContext('2d');
        if (!at || !canvas.width) return 0;
        const { data } = at.getImageData(0, 0, canvas.width, canvas.height);
        return data.filter((v, i) => i % 4 === 0 && v < 128).length;
      });
    await expect.poll(drawn).toBeGreaterThan(50);

    // As wide as the view, then larger, without the dialog growing.
    const stage = dialog.getByRole('region', { name: 'Pages of the CV' });
    const view = await stage.boundingBox();
    const fit = await first.boundingBox();
    if (!view || !fit) throw new Error('nothing drawn');
    expect(fit.width).toBeLessThanOrEqual(view.width + 1);
    expect(fit.width).toBeGreaterThan(Math.min(view.width, 820) * 0.9);
    await axe('the CV');
    await dialog.getByRole('button', { name: 'Larger' }).click();
    await expect
      .poll(async () => (await first.boundingBox())?.width)
      .toBeCloseTo(fit.width * 1.5, -1);
    expect((await stage.boundingBox())?.width).toBeCloseTo(view.width, 0);
    // The last page is drawn once it's scrolled to.
    await stage.evaluate((el) => el.scrollTo(0, el.scrollHeight));
    await expect(
      dialog.getByRole('group', { name: 'Page 3' }).locator('canvas'),
    ).not.toHaveAttribute('width', '0');

    // The letter beside it, all of it in reach.
    await dialog.getByRole('radio', { name: 'Cover letter' }).click();
    const letter = dialog.getByRole('region', { name: 'Cover letter' });
    await expect(letter).toContainText('Dear Northwind,');
    await letter.evaluate((el) => el.scrollTo(0, el.scrollHeight));
    await axe('the letter');
    const box = await dialog
      .getByRole('button', { name: 'Done' })
      .boundingBox();
    expect(box && box.y + box.height).toBeLessThanOrEqual(800);

    // Escape closes it, and the keyboard is back where it was.
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(
      page.getByRole('button', { name: 'View the CV' }),
    ).toBeFocused();

    // And straight from the list.
    await page.getByRole('link', { name: 'All applications' }).click();
    await page
      .getByRole('button', { name: 'View letter for Northwind' })
      .click();
    await expect(letter).toContainText('Dear Northwind,');
    await dialog.getByRole('button', { name: 'Done' }).click();
    await expect(dialog).toHaveCount(0);
    expect(errors).toEqual([]);
    await context.close();
  });
}

for (const [name, width, scheme] of [
  ['a phone', 375, 'light'],
  ['a tablet, dark', 820, 'dark'],
  ['a laptop', 1280, 'light'],
] as const) {
  test(`an application's page is axe-clean on ${name}, with nothing cut off`, async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width, height: 900 },
      colorScheme: scheme,
      reducedMotion: 'reduce',
      serviceWorkers: 'block',
    });
    const page = await context.newPage();
    const csp: string[] = [];
    page.on('console', (m) => {
      if (/Content Security Policy/i.test(m.text())) csp.push(m.text());
    });
    await addAndOpen(
      page,
      'A company with a long name, International Holding and Partners',
      'Sent',
    );
    await page.getByRole('textbox', { name: 'Cover letter' }).fill('Dear team');
    await page.locator('input[type=file]').setInputFiles(CV);
    await expect(page.getByRole('link', { name: 'Download' })).toBeVisible();
    await page.getByText('A message to start from').click();
    // Once on its page, once in the list.
    for (const view of ['page', 'list']) {
      if (view === 'list') {
        await page.getByRole('link', { name: 'All applications' }).click();
        await expect(page.locator('ul.list')).toBeVisible();
      }
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect(
        results.violations.map(
          (v) =>
            `${view}: ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`,
        ),
      ).toEqual([]);
      const cut = await page.evaluate(() =>
        [...document.querySelectorAll('main *')]
          .filter((el) => !el.closest('.track, .ah-visually-hidden'))
          .filter((el) => {
            const box = el.getBoundingClientRect();
            return box.width > 1 && box.right > innerWidth + 1;
          })
          .map((el) => `${el.tagName}.${el.className}`),
      );
      expect(cut, view).toEqual([]);
    }
    expect(csp).toEqual([]);
    await context.close();
  });
}
