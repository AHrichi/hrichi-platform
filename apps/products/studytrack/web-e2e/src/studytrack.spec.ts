import AxeBuilder from '@axe-core/playwright';
import { type Browser, expect, type Page, test } from '@playwright/test';
import { STUDY_SYNC } from '@ah/products/studytrack/domain';
import { InMemorySyncRepository, SyncService } from '@ah/shared/sync-server';

// Device sync (ADR-0034): two browser contexts are two devices; the sync
// server is the real SyncService, in memory in this process, answering the
// pages' requests. The pages read its address from site-config.json.
const SYNC = 'http://localhost:8789';

function syncServer() {
  return new SyncService({
    repository: new InMemorySyncRepository(),
    secret: 'e2e-sync-secret-that-is-long-enough-123',
    specs: [STUDY_SYNC],
  });
}

async function serveSync(page: Page, service: SyncService): Promise<void> {
  await page.route('**/site-config.json', (route) =>
    route.fulfill({ json: { syncUrl: SYNC } }),
  );
  await page.route(`${SYNC}/**`, async (route) => {
    const request = route.request();
    const headers = {
      'access-control-allow-origin': request.headers()['origin'] ?? '*',
      'access-control-allow-headers': 'content-type, authorization',
      'access-control-allow-methods': 'GET, POST, DELETE, OPTIONS',
    };
    if (request.method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers });
      return;
    }
    const path = new URL(request.url()).pathname;
    const token =
      request.headers()['authorization']?.replace(/^Bearer /, '') ?? null;
    const body = request.postData() ? request.postDataJSON() : undefined;
    const device = /^\/v1\/devices\/(.+)$/.exec(path)?.[1];
    const outcome =
      path === '/v1/spaces'
        ? await service.createSpace(body)
        : path === '/v1/pairings'
          ? await service.startPairing(token)
          : path === '/v1/pairings/claim'
            ? await service.claim(body)
            : path === '/v1/devices'
              ? await service.devices(token)
              : device
                ? await service.revoke(token, device)
                : path === '/v1/spaces/current'
                  ? await service.deleteSpace(token)
                  : await service.sync(token, body);
    await route.fulfill({
      status: outcome.status,
      headers,
      json: outcome.body,
    });
  });
}

/** A device: its own browser context on this server. */
async function device(browser: Browser, service: SyncService) {
  const context = await browser.newContext({ serviceWorkers: 'block' });
  const page = await context.newPage();
  await serveSync(page, service);
  // Removing a device and deleting the cloud copy ask first.
  page.on('dialog', (dialog) => void dialog.accept());
  return { context, page, panel: page.locator('st-sync-panel') };
}

async function logSession(page: Page, hours: string, note: string) {
  await page.goto('/today');
  const form = page.locator('form', { hasText: 'Log session' });
  await form.getByLabel('Hours').fill(hours);
  await form.getByLabel('Note').fill(note);
  await form.getByRole('button', { name: 'Log session' }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Logged' }),
  ).toBeVisible();
}

async function syncNow(panelPage: {
  page: Page;
  panel: ReturnType<Page['locator']>;
}) {
  await panelPage.page.goto('/plan');
  await panelPage.panel.getByRole('button', { name: 'Sync now' }).click();
  await expect(panelPage.panel.locator('.state')).toContainText('Synced');
}

test.describe('Study Track, device sync', () => {
  test('links a second device, which gets the tracker and sends its own changes', async ({
    browser,
  }) => {
    test.setTimeout(120_000);
    const service = syncServer();
    const a = await device(browser, service);
    const b = await device(browser, service);

    await logSession(a.page, '2', 'From the laptop');
    await a.page.goto('/plan');
    await a.panel.getByRole('button', { name: 'Turn on device sync' }).click();
    await expect(a.panel.locator('.state')).toContainText('Synced');
    await expect(a.page.locator('.sync')).toContainText(
      'Synced across your devices',
    );
    await a.panel.getByRole('button', { name: 'Link another device' }).click();
    const code = (await a.panel.locator('.code').innerText()).trim();
    expect(code).toMatch(/^[0-9A-Z]{4}-[0-9A-Z]{4}$/);

    // B starts empty, joins with the code, and gets A's session.
    await b.page.goto('/plan');
    await b.panel.getByRole('button', { name: 'I have a code' }).click();
    await b.panel
      .getByRole('textbox', { name: 'Code from your other device' })
      .fill(code.toLowerCase());
    await b.panel.getByRole('button', { name: 'Link this device' }).click();
    await expect(b.panel.locator('.devices li')).toHaveCount(2);
    await b.page.goto('/today');
    await expect(b.page.getByText('From the laptop')).toBeVisible();

    // B adds a to-do; A gets it on its next sync.
    await b.page
      .getByRole('textbox', { name: 'New task' })
      .fill('Send two applications');
    await b.page.getByRole('button', { name: 'Add', exact: true }).click();
    await syncNow(b);
    await syncNow(a);
    await a.page.goto('/today');
    await expect(a.page.getByText('Send two applications')).toBeVisible();

    // B confirms something it can do, and parks a skill; A sees both
    // (ADR-0059).
    await b.page.goto('/learn?skill=14#skill');
    const finish = (page: Page) =>
      page.locator('#skill st-finish-line').getByRole('checkbox').first();
    await finish(b.page).check();
    await b.page.goto('/plan');
    await b.page.getByRole('button', { name: /^Phase 4/ }).click();
    await b.page.getByRole('button', { name: /^Park #17/ }).click();
    await syncNow(b);
    await syncNow(a);
    await a.page.getByRole('button', { name: /^Parked/ }).click();
    await expect(
      a.page.getByRole('button', { name: /^Bring back #17/ }),
    ).toBeVisible();
    await a.page.goto('/learn?skill=14#skill');
    await expect(finish(a.page)).toBeChecked();

    // B keeps an application with its letter and its CV; A gets all but the
    // file, and knows its name (ADR-0063).
    await b.page.goto('/jobs');
    const form = b.page.locator('form', { hasText: 'Company' });
    await form.getByLabel('Company').fill('Northwind');
    await form.getByLabel('Status').selectOption('Ready to send');
    await form.getByRole('button', { name: /^Add and save/ }).click();
    await b.page
      .getByRole('textbox', { name: 'Cover letter' })
      .fill('Dear Northwind');
    await b.page.locator('input[type=file]').setInputFiles({
      name: 'my-cv.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF-1.7 made up'),
    });
    await expect(b.page.getByRole('link', { name: 'Download' })).toBeVisible();
    await syncNow(b);
    await syncNow(a);
    await a.page.goto('/jobs');
    await expect(a.page.locator('.tasks')).toContainText('not sent yet');
    await a.page
      .getByRole('list', { name: 'Applications', exact: true })
      .getByRole('link', { name: 'Northwind' })
      .click();
    await expect(
      a.page.getByRole('textbox', { name: 'Cover letter' }),
    ).toHaveValue('Dear Northwind');
    await expect(a.page.locator('st-job-cv')).toContainText(
      'my-cv.pdf The file is on the device where you added it.',
    );

    // B moves its dates to today; A follows (ADR-0058).
    await b.page
      .getByRole('button', { name: 'Recalculate my dates' })
      .first()
      .click();
    await b.page.getByRole('button', { name: 'Use these dates' }).click();
    await expect(b.page.locator('.status')).toContainText('recalculated');
    await syncNow(b);
    await syncNow(a);
    await expect(a.page.locator('.status')).toContainText('recalculated');
    await a.page.goto('/today');

    // A deletes the session; B loses it too.
    await a.page.getByRole('button', { name: 'Delete this session' }).click();
    await syncNow(a);
    await syncNow(b);
    await b.page.goto('/today');
    await expect(b.page.getByText('From the laptop')).toHaveCount(0);
    await expect(b.page.getByText('Send two applications')).toBeVisible();

    // Opening Today started a sync on B. Until it's done, B could learn on
    // this page that it was removed, and Plan would no longer say so.
    await expect(b.page.locator('.sync')).toContainText(
      'Synced across your devices',
    );

    // A removes B: B stops syncing and keeps its tracker.
    await a.page.goto('/plan');
    await a.panel.getByRole('button', { name: 'Remove' }).click();
    await expect(a.panel.locator('.devices li')).toHaveCount(1);
    // B finds out on its next sync, which opening the app starts.
    await b.page.goto('/plan');
    await expect(b.panel).toContainText(
      'This device was removed from device sync',
    );
    await b.page.goto('/today');
    await expect(b.page.getByText('Send two applications')).toBeVisible();

    await a.context.close();
    await b.context.close();
  });

  test('a link fills the code in and waits for the learner', async ({
    browser,
  }) => {
    const service = syncServer();
    const a = await device(browser, service);
    const b = await device(browser, service);
    await a.page.goto('/plan');
    await a.panel.getByRole('button', { name: 'Turn on device sync' }).click();
    await a.panel.getByRole('button', { name: 'Link another device' }).click();
    const code = (await a.panel.locator('.code').innerText()).trim();

    await b.page.goto(`/plan#link=${code}`);
    const field = b.panel.getByRole('textbox', {
      name: 'Code from your other device',
    });
    await expect(field).toHaveValue(code);
    await expect(field).toBeFocused();
    await expect(
      b.panel.getByRole('button', { name: 'Link this device' }),
    ).toBeVisible();
    await a.context.close();
    await b.context.close();
  });
});

test.describe('Study Track, on one device', () => {
  test('keeps the tracker after a reload and restores a backup from the single-page tracker', async ({
    page,
  }) => {
    await logSession(page, '1.5', 'Kept here');
    await page.reload();
    await expect(page.getByText('Kept here')).toBeVisible();

    await page.goto('/plan');
    await page.getByRole('button', { name: /^Settings/ }).click();
    const backup = JSON.stringify({
      v: 1,
      set: {
        wh: 20,
        days: [1, 1, 1, 1, 1, 0, 0],
        ov: {},
        mode: 'auto',
        refm: 1,
        skin: 'night',
        motion: 'on',
      },
      est: {},
      done: { 1: '2026-12-20' },
      logs: [],
      tasks: {},
      ms: {},
      gc: {},
      hab: {},
      apps: [],
      hist: {},
      res: {},
      myres: [],
      fp: {},
      updated: 1,
    });
    await page.getByRole('textbox', { name: 'Backup text' }).fill(backup);
    await page.getByRole('button', { name: 'Restore from the box' }).click();
    await expect(
      page.getByRole('status').filter({ hasText: 'Backup restored' }),
    ).toBeVisible();
    // #1 moved to phase 3, which starts folded (ADR-0059).
    await page.getByRole('button', { name: /^Phase 3/ }).click();
    await expect(page.getByRole('button', { name: /^Undo done/ })).toHaveCount(
      1,
    );
  });

  test('stays English, left to right, whatever the browser or another app on this origin chose', async ({
    browser,
  }) => {
    const context = await browser.newContext({
      locale: 'fr-FR',
      serviceWorkers: 'block',
    });
    // Another local app on the same port stored the portfolio's language key.
    await context.addInitScript(() =>
      localStorage.setItem('preferred_language', 'ar'),
    );
    const page = await context.newPage();
    await page.goto('/today');
    await expect(page.locator('h2').first()).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await context.close();
  });

  for (const [name, width, scheme] of [
    ['a phone, light', 390, 'light'],
    ['a laptop, dark', 1280, 'dark'],
  ] as const) {
    test(`every view is axe-clean on ${name}, with no sideways scroll or CSP errors`, async ({
      browser,
    }) => {
      const context = await browser.newContext({
        viewport: { width, height: 900 },
        colorScheme: scheme,
        // axe reads the settled page, not a view fading in.
        reducedMotion: 'reduce',
        serviceWorkers: 'block',
      });
      const page = await context.newPage();
      const csp: string[] = [];
      page.on('console', (m) => {
        if (/Content Security Policy/i.test(m.text())) csp.push(m.text());
      });
      await logSession(page, '2', 'Something logged');
      // An application, so the list of Jobs is drawn and checked too.
      await page.goto('/jobs');
      const add = page.locator('form', { hasText: 'Company' });
      await add.getByLabel('Company').fill('Northwind Analytics');
      await add.getByLabel('Role').fill('Python backend engineer');
      await add.getByRole('button', { name: 'Add', exact: true }).click();
      await expect(
        page.getByRole('list', { name: 'Applications', exact: true }),
      ).toBeVisible();
      for (const view of [
        'today',
        'week',
        'learn',
        'learn?skill=14#skill',
        'plan',
        'progress',
        'jobs',
        'review',
        'roadmap',
      ]) {
        await page.goto(`/${view}`);
        await expect(page.locator('h2').first()).toBeVisible();
        const results = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
          .analyze();
        expect(
          results.violations.map(
            (v) =>
              `${view}: ${v.id}: ${v.help} @ ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`,
          ),
        ).toEqual([]);
        const overflow = await page.evaluate(
          () =>
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth,
        );
        expect(overflow, `${view} scrolls sideways`).toBeLessThanOrEqual(0);
        // Nothing runs past the screen's edge and gets cut off either
        // (scrollers that scroll on purpose aside).
        const cut = await page.evaluate(() =>
          [...document.querySelectorAll('main *')]
            .filter((el) => !el.closest('.st-scroll, .months'))
            .filter(
              (el) =>
                el.getBoundingClientRect().right >
                document.documentElement.clientWidth + 1,
            )
            .map((el) => `${el.tagName.toLowerCase()}.${el.className}`)
            .slice(0, 5),
        );
        expect(cut, `${view} runs past the edge`).toEqual([]);
        // The tables these views draw fit a phone without scrolling sideways.
        const scrolls = await page.evaluate(() =>
          [...document.querySelectorAll('main .st-scroll')]
            .filter((el) => el.scrollWidth > el.clientWidth + 1)
            .map((el) => el.getAttribute('aria-label')),
        );
        expect(scrolls, `${view} has a table wider than the screen`).toEqual(
          [],
        );
      }
      expect(csp).toEqual([]);
      await context.close();
    });
  }
});
