import AxeBuilder from '@axe-core/playwright';
import { type Browser, expect, type Page, test } from '@playwright/test';

// The Roadmap (ADR-0059) half-way through the plan, on 20 April 2027: what
// jsdom can't see, which is where things are drawn.

async function open(
  browser: Browser,
  width: number,
  scheme: 'light' | 'dark',
  url = '/roadmap',
) {
  const context = await browser.newContext({
    viewport: { width, height: 900 },
    colorScheme: scheme,
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
  });
  const page = await context.newPage();
  await page.clock.setFixedTime(new Date('2027-04-20T09:00:00'));
  await page.addInitScript(() => {
    if (localStorage.getItem('studytrack.v1')) return;
    localStorage.setItem(
      'studytrack.v1',
      JSON.stringify({
        v: 1,
        plan: 2,
        done: {
          36: '2027-01-10',
          14: '2027-02-27',
          3: '2027-03-10',
          4: '2027-03-18',
          37: '2027-03-30',
        },
        logs: [{ id: 'a', d: '2027-04-19', s: 38, h: 3, n: '', at: 1 }],
      }),
    );
  });
  await page.goto(url);
  const map = page.locator('ah-route-map');
  await expect(map.locator('.stop')).toHaveCount(19);
  return { context, page, map };
}

async function axe(page: Page, where: string) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(
    results.violations.map(
      (v) =>
        `${where}: ${v.id}: ${v.help} @ ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`,
    ),
  ).toEqual([]);
}

/** Names or marks of two stops that touch, and links with no length. */
function drawing(page: Page) {
  return page.locator('ah-route-map').evaluate((el) => {
    const boxes = [...el.querySelectorAll('.stop')].flatMap((stop) =>
      [...stop.querySelectorAll('.mark, .words')].map((part) => ({
        name: stop.querySelector('.name')?.textContent?.trim() ?? '',
        box: part.getBoundingClientRect(),
      })),
    );
    const touching: string[] = [];
    boxes.forEach((a, i) => {
      for (const b of boxes.slice(i + 1)) {
        if (
          a.name !== b.name &&
          a.box.left < b.box.right - 1 &&
          b.box.left < a.box.right - 1 &&
          a.box.top < b.box.bottom - 1 &&
          b.box.top < a.box.bottom - 1
        ) {
          touching.push(`${a.name} and ${b.name}`);
        }
      }
    });
    const links = [...el.querySelectorAll<SVGPathElement>('path.link')];
    return {
      touching,
      links: links.length,
      empty: links.filter((l) => l.getTotalLength() < 1).length,
      small: [...el.querySelectorAll('.stop')].filter(
        (stop) => stop.getBoundingClientRect().height < 44,
      ).length,
    };
  });
}

for (const [name, width, scheme] of [
  ['a phone, dark', 390, 'dark'],
  ['a tablet, light', 820, 'light'],
  ['a laptop, light', 1280, 'light'],
  ['a wide screen, dark', 1600, 'dark'],
] as const) {
  test(`draws the whole plan, with nothing on top of anything, on ${name}`, async ({
    browser,
  }) => {
    const { context, page, map } = await open(browser, width, scheme);
    await expect(map.locator('.stop[aria-current]')).toContainText('Shop app');
    await axe(page, 'the map');

    // A stop with many connections, opened with the keyboard.
    const java = map.getByRole('button', { name: /^Java \+ Spring Boot/ });
    await java.focus();
    await page.keyboard.press('Enter');
    await expect(
      page.getByRole('heading', { name: '#14 Java and Spring Boot' }),
    ).toBeVisible();
    await axe(page, 'a stop open');
    const seen = await drawing(page);
    expect(seen.touching).toEqual([]);
    expect(seen.links).toBeGreaterThan(5);
    expect(seen.empty).toBe(0);
    expect(seen.small).toBe(0);

    const overflow = await page.evaluate(() => ({
      page:
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
      cut: [...document.querySelectorAll('main *')]
        .filter(
          (el) =>
            el.getBoundingClientRect().right >
            document.documentElement.clientWidth + 1,
        )
        .map((el) => `${el.tagName.toLowerCase()}.${el.className}`)
        .slice(0, 5),
    }));
    expect(overflow).toEqual({ page: 0, cut: [] });
    await context.close();
  });
}

test('confirms a skill on the map: the title and the next stop follow', async ({
  browser,
}) => {
  const { context, page, map } = await open(browser, 1280, 'light');
  const titles = page.locator('st-roadmap .titles');
  await expect(titles).toContainText('+ tests and CI/CD');
  await expect(titles).toContainText('Next, when you finish #38 Shop app');

  const panel = page.locator('st-skill-guide');
  await panel.getByText('What you should be able to do').click();
  for (const box of await panel.getByRole('checkbox').all()) await box.check();
  await panel.getByRole('button', { name: 'Mark it finished' }).click();
  await expect(
    page.getByRole('status').filter({ hasText: '#38 marked done' }),
  ).toContainText('you can apply as Full-Stack Java Developer');
  await expect(titles).toContainText('+ a live product to show');
  await expect(titles).toContainText('Next, when you finish #1 Python');
  await expect(map.locator('.stop[aria-current]')).toContainText('Python');

  // Kept, and the panel leads to everything about the next one.
  await page.reload();
  await expect(titles).toContainText('+ a live product to show');
  await panel.getByRole('link', { name: 'Study it in Learn' }).click();
  await expect(page).toHaveURL(/\/learn\?skill=1#skill$/);
  await expect(
    page.getByRole('heading', { name: '#1 Python for backend' }).first(),
  ).toBeInViewport();
  await context.close();
});

test('opens the details under the stop on a phone, and closes them', async ({
  browser,
}) => {
  const { context, page, map } = await open(
    browser,
    390,
    'light',
    '/roadmap?stop=16',
  );
  const agents = map.getByRole('button', { name: /^AI agents/ });
  await expect(agents).toHaveAttribute('aria-expanded', 'true');
  const below = await page.evaluate(() => {
    const open = document.querySelector('.stop[aria-expanded="true"]');
    const detail = document.querySelector('ah-route-map .detail');
    return (
      (detail?.getBoundingClientRect().top ?? 0) >=
      (open?.getBoundingClientRect().bottom ?? Infinity) - 1
    );
  });
  expect(below).toBe(true);
  await agents.click();
  await expect(agents).toHaveAttribute('aria-expanded', 'false');
  await expect(map.locator('.detail')).toHaveCount(0);
  await context.close();
});
