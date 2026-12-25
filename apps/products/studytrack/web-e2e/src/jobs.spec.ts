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
  await expect(row.locator('.st-tag')).toHaveText(['CV', 'Letter', 'Ad']);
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
