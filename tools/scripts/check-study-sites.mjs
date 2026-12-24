// Asks every website of Study Track's materials whether it still lets the app
// show it (ADR-0060), and compares the answers with the lists in the domain's
// sites.ts. The site decides, with a header, and can change its mind, so run
// this now and then, and after adding materials. It isn't part of CI: other
// people's websites would make the build fail at random.
//
// Each link is opened in a frame in a real browser, on a page that has Study
// Track's address (nothing is sent to the app itself). A refused frame ends
// on the browser's own error page, whatever header did it.
//
// Usage: pnpm check:study-sites
//        pnpm check:study-sites python   (only the links with "python" in them)
import { registerHooks } from 'node:module';
import { chromium } from '@playwright/test';

const APP = 'https://product-studytrack.ahmed-hrichi.workers.dev/';
const AT_ONCE = 12;
const TIMEOUT = 25_000;

// The domain is TypeScript, which Node reads; only its imports have no
// extension.
registerHooks({
  resolve(specifier, context, next) {
    if (!/^\.\.?\//.test(specifier)) return next(specifier, context);
    const file = specifier.endsWith('.ts') ? specifier : `${specifier}.ts`;
    return { ...next(file, context), format: 'module-typescript' };
  },
});
const lib = '../../libs/products/studytrack/domain/src/lib';
const { MATERIALS } = await import(`${lib}/materials.data.ts`);
const { siteAddress, siteFit, siteHost } = await import(`${lib}/sites.ts`);

const only = process.argv[2] ?? '';
const links = [...new Set(MATERIALS.map((m) => m.url))].filter(
  (url) =>
    siteAddress(url) &&
    url.includes(only) &&
    // Videos play in the Watch view, from an address made for it.
    !/^(?:(?:www|m)\.)?youtube\.com$|^youtu\.be$/.test(new URL(url).hostname),
);

const browser = await chromium.launch();
const context = await browser.newContext({ locale: 'en-GB' });
await context.route(`${APP}**`, (route) =>
  route.fulfill({
    contentType: 'text/html',
    body: '<!doctype html><title>Study Track</title>',
  }),
);

/** 'shows', 'refuses', or why it couldn't be told. */
async function ask(url) {
  const page = await context.newPage();
  let status = 0;
  page.on('response', (response) => {
    const request = response.request();
    if (request.isNavigationRequest() && request.frame().parentFrame()) {
      status = response.status();
    }
  });
  try {
    await page.goto(APP);
    await page.evaluate((src) => {
      const frame = document.createElement('iframe');
      frame.setAttribute(
        'sandbox',
        'allow-scripts allow-same-origin allow-forms allow-popups',
      );
      frame.referrerPolicy = 'no-referrer';
      frame.src = src;
      document.body.append(frame);
    }, siteAddress(url));
    // Only where the frame ends up tells: a refused one loads "fine" too.
    const at = () =>
      page
        .frames()
        .find((frame) => frame.parentFrame())
        ?.url() ?? '';
    const until = Date.now() + TIMEOUT;
    while (!/^(?:https?|chrome-error):/.test(at())) {
      if (Date.now() > until) return status ? 'too slow' : 'no answer';
      await page.waitForTimeout(100);
    }
    if (!status) return 'no answer';
    if (at().startsWith('chrome-error:')) return 'refuses';
    // An error page in the frame, such as "Access Denied", is a refusal too.
    if (status === 401 || status === 403) return 'refuses';
    return status >= 400 ? `answers ${status}` : 'shows';
  } catch (error) {
    return error.message.split('\n')[0];
  } finally {
    await page.close();
  }
}

const answers = new Map();
const queue = [...links];
await Promise.all(
  Array.from({ length: AT_ONCE }, async () => {
    for (let url = queue.shift(); url; url = queue.shift()) {
      answers.set(url, await ask(url));
    }
  }),
);
await browser.close();

const changed = [];
const unclear = [];
for (const url of links) {
  const answer = answers.get(url);
  const fit = siteFit(url);
  if (answer !== 'shows' && answer !== 'refuses') {
    unclear.push(`${url}: ${answer}`);
  } else if (fit === 'ask') {
    changed.push(`${siteHost(url)} is in neither list: it ${answer} (${url})`);
  } else if (answer === 'refuses' && fit !== 'refuses') {
    changed.push(`${siteHost(url)} refuses now (${url})`);
  } else if (answer === 'shows' && fit === 'refuses') {
    changed.push(
      `${siteHost(url)} shows now: try it by hand, then list it (${url})`,
    );
  }
}
const showing = links.filter((url) => answers.get(url) === 'shows').length;
console.log(
  `${links.length} links asked: ${showing} show in the app, ` +
    `${links.length - showing - unclear.length} refuse, ${unclear.length} couldn't be told.`,
);
if (unclear.length)
  console.log(`\nAsk again later:\n  ${unclear.join('\n  ')}`);
if (changed.length) {
  console.error(
    `\nUpdate libs/products/studytrack/domain/src/lib/sites.ts:\n  ${changed.join('\n  ')}`,
  );
  process.exit(1);
}
console.log('\nThe lists in sites.ts are right.');
