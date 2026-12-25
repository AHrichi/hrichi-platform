import type { Browser, BrowserContextOptions, Page } from '@playwright/test';
import { STUDY_SYNC } from '@ah/products/studytrack/domain';
import { InMemorySyncRepository, SyncService } from '@ah/shared/sync-server';

// Device sync (ADR-0034): two browser contexts are two devices; the sync
// server is the real SyncService, in memory in this process, answering the
// pages' requests. The pages read its address from site-config.json.
const SYNC = 'http://localhost:8789';

export function syncServer() {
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
              : path === '/v1/connectors'
                ? await service.createConnector(token, body, `${SYNC}/mcp`)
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
export async function device(
  browser: Browser,
  service: SyncService,
  options: BrowserContextOptions = {},
) {
  const context = await browser.newContext({
    ...options,
    serviceWorkers: 'block',
  });
  const page = await context.newPage();
  await serveSync(page, service);
  // Removing a device and deleting the cloud copy ask first.
  page.on('dialog', (dialog) => void dialog.accept());
  return { context, page, panel: page.locator('st-sync-panel') };
}
