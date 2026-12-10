import { chromium } from '@playwright/test';
const base = 'http://localhost:4399';
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
await page.goto(base + '/');
await page.waitForFunction(async () => {
  const r = await navigator.serviceWorker.getRegistration();
  return !!r?.active && navigator.serviceWorker.controller !== null;
}, null, { timeout: 60000 }).catch(() => {});
await page.reload();
await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 30000 });
// Let the prefetch finish.
await page.waitForTimeout(8000);
await context.setOffline(true);
const routes = ['/build', '/build/library', '/build/stock', '/build/elements', '/build/palms', '/build/calc', '/build/measure', '/build/weather', '/build/safety', '/build/safety/guide-harness'];
const results = [];
for (const r of routes) {
  await page.goto(base + r);
  const h1 = await page.locator('h1').first().textContent({ timeout: 15000 }).catch(() => null);
  results.push(`${r}: ${h1?.trim()}`);
}
console.log(results.join(' || ')); console.log('ERRORS so far: ' + errors.join(' || '));
// Add a palm offline, then open it.
await page.goto(base + '/build/palms');
await page.getByText('English', { exact: true }).first().click();
await page.screenshot({ path: process.argv[2] + '/palms-list.png' });
console.log((await page.locator('body').innerText()).slice(0, 800));
await page.getByRole('button', { name: 'New palm' }).click().catch(async () => {
  await page.locator('button', { hasText: /palm/i }).first().click();
});
await page.locator('#pm-code').fill('P-01');
await page.locator('#pm-heightM').fill('9');
await page.locator('button[type=submit]').click();
await page.waitForURL(/\/build\/palms\/.+/);
results.push('palm page: ' + (await page.locator('h1').first().textContent()));
results.push('palm badge: ' + (await page.locator('ah-badge').first().textContent())?.trim());
await page.screenshot({ path: process.argv[2] + '/palm-offline.png', fullPage: true });
// Cable calc offline.
await page.goto(base + '/build/calc');
const vals = { span: '40', high: '8', drop: '2', weight: '0.4', rider: '120', dynamic: '1.5', sag: '1.2', hang: '2', mbl: '80', required: '5' };
for (const [k, v] of Object.entries(vals)) await page.locator('#cb-' + k).fill(v);
results.push('cable: ' + (await page.locator('.result').first().innerText()).replace(/\n/g, ' | '));
await page.screenshot({ path: process.argv[2] + '/calc-offline.png', fullPage: true });
await page.goto(base + '/build/measure');
await page.screenshot({ path: process.argv[2] + '/measure-offline.png' });
console.log(results.join('\n'));
console.log('ERRORS:\n' + errors.join('\n'));
await browser.close();
