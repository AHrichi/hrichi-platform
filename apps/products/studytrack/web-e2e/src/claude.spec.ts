import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { SyncService } from '@ah/shared/sync-server';
import { device, syncServer } from './support/sync';

// Connecting Claude to the applications (ADR-0064). The server's own tests
// speak the protocol with a real client; here a key made in the app opens
// the same service, and what it writes shows on the Jobs screen.

async function open(service: SyncService, key: string) {
  const access = await service.openConnector(key);
  if ('status' in access) throw new Error('refused');
  return access;
}

for (const [name, width, scheme] of [
  ['a phone', 375, 'dark'],
  ['a tablet', 820, 'light'],
  ['a laptop', 1280, 'light'],
] as const) {
  test(`connects Claude from Jobs, shows what it added, and cuts it off, on ${name}`, async ({
    browser,
  }) => {
    const service = syncServer();
    const { context, page, panel } = await device(browser, service, {
      viewport: { width, height: 900 },
      colorScheme: scheme,
      reducedMotion: 'reduce',
      permissions: ['clipboard-read', 'clipboard-write'],
    });
    const csp: string[] = [];
    page.on('console', (m) => {
      if (/Content Security Policy/i.test(m.text())) csp.push(m.text());
    });
    const clean = async (label: string) => {
      const results = await new AxeBuilder({ page })
        .include('st-sync-panel')
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect(
        results.violations.map(
          (v) =>
            `${label}: ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`,
        ),
      ).toEqual([]);
      const cut = await panel.evaluate((root) =>
        [...root.querySelectorAll('*')]
          .filter((el) => !el.closest('.ah-visually-hidden'))
          .filter((el) => el.getBoundingClientRect().right > innerWidth + 1)
          .map((el) => `${el.tagName}.${el.className}`),
      );
      expect(cut, label).toEqual([]);
    };

    // The link opens the card even when it was folded.
    await page.goto('/plan');
    await page.getByRole('button', { name: /^Your devices/ }).click();
    await expect(panel).toBeHidden();
    await page.goto('/jobs');
    await page.getByRole('link', { name: 'Connect Claude' }).click();
    await expect(panel).toBeVisible();
    await expect(panel).toContainText('let Claude add');
    await clean('off');

    await panel.getByRole('button', { name: 'Turn on device sync' }).click();
    await expect(panel.locator('.state')).toContainText('Synced');
    await panel.getByRole('button', { name: 'Connect Claude' }).click();
    await expect(
      panel.getByRole('textbox', { name: 'Give it this address:' }),
    ).toHaveValue('http://localhost:8789/mcp');
    await panel.getByRole('button', { name: 'Copy the key' }).click();
    await expect(page.getByText('Key: copied')).toBeVisible();
    const key = await page.evaluate(() => navigator.clipboard.readText());
    expect(key).toMatch(/^c1\./);
    await panel.getByText('Claude Code instead').click();
    await expect(
      panel.getByRole('textbox', { name: 'Run this in a terminal:' }),
    ).toHaveValue(new RegExp(`--header "Authorization: Bearer ${key}"$`));
    const claude = panel.locator('.devices li', { hasText: 'Claude' });
    await expect(claude).toContainText('applications only');
    await expect(claude).toContainText('Not used yet');
    await clean('with a key');

    // The key is shown once.
    await panel.getByRole('button', { name: 'I added it' }).click();
    await page.reload();
    await expect(claude).toBeVisible();
    await expect(page.locator('body')).not.toContainText(key);
    expect(
      await page.evaluate(() => JSON.stringify(localStorage)),
    ).not.toContain(key);

    const access = await open(service, key);
    expect(
      await access.write([
        {
          kind: 'application',
          key: 'from-claude',
          data: {
            id: 'from-claude',
            d: '2026-12-20',
            co: 'Northwind',
            role: 'Frontend developer',
            ch: 'site',
            st: 'ready',
            iv: false,
          },
        },
        {
          kind: 'job-text',
          key: 'from-claude:letter',
          data: { t: 'Dear Northwind' },
        },
      ]),
    ).toBeNull();
    await panel.getByRole('button', { name: 'Sync now' }).click();
    await expect(claude).toContainText('Last used');
    await clean('used');
    await page.goto('/jobs');
    await page.getByRole('link', { name: 'Northwind' }).first().click();
    await expect(
      page.getByRole('textbox', { name: 'Cover letter' }),
    ).toHaveValue('Dear Northwind');

    await page.goto('/plan');
    await panel.getByRole('button', { name: 'Remove Claude' }).click();
    await expect(claude).toHaveCount(0);
    expect(await service.openConnector(key)).toMatchObject({ status: 401 });
    expect(csp).toEqual([]);
    await context.close();
  });
}
