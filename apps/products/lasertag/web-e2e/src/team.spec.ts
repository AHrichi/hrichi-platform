import { readFile } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, type Locator, type Page, test } from '@playwright/test';
import { settled } from './support';

// The team's pages (ADR-0069, ADR-0070), in the demo: no account and no
// server.

async function expectSound(page: Page): Promise<void> {
  await settled(page);
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  // Where, and why: the colours and the ratio, for a contrast.
  expect(
    violations.flatMap((v) =>
      v.nodes.map((n) => `${n.target.join(' ')}: ${n.failureSummary}`),
    ),
  ).toEqual([]);
  // Nothing wider than the screen.
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    ),
  ).toBeLessThanOrEqual(0);
}

/** Every error a page logs: a refused script or file shows up here. */
function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

/** The smallest .glb there is: one triangle, as Blender would export it. */
function triangleGlb(): Buffer {
  const points = Buffer.from(
    new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]).buffer,
  );
  const json = JSON.stringify({
    asset: { version: '2.0' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
    accessors: [
      {
        bufferView: 0,
        componentType: 5126,
        count: 3,
        type: 'VEC3',
        min: [0, 0, 0],
        max: [1, 1, 0],
      },
    ],
    bufferViews: [{ buffer: 0, byteLength: points.length }],
    buffers: [{ byteLength: points.length }],
  });
  const text = Buffer.from(json.padEnd(Math.ceil(json.length / 4) * 4));
  const chunk = (type: string, data: Buffer) => {
    const head = Buffer.alloc(8);
    head.writeUInt32LE(data.length, 0);
    head.write(type, 4, 'latin1');
    return Buffer.concat([head, data]);
  };
  const body = Buffer.concat([chunk('JSON', text), chunk('BIN\0', points)]);
  const head = Buffer.alloc(12);
  head.write('glTF', 0, 'latin1');
  head.writeUInt32LE(2, 4);
  head.writeUInt32LE(12 + body.length, 8);
  return Buffer.concat([head, body]);
}

/** Opens a page as a link would, without loading the app again. */
async function follow(page: Page, path: string) {
  await page.evaluate((to) => {
    history.pushState(null, '', to);
    dispatchEvent(new PopStateEvent('popstate'));
  }, path);
}
async function goInside(page: Page, path: string, ready: string) {
  await follow(page, path);
  await expect(page.locator(ready).first()).toBeVisible();
}

const scrolled = (page: Page) =>
  page.evaluate(() => Math.round(window.scrollY));

/** Presses a link low on its page; how far down the page was then. */
async function leaveBy(page: Page, link: Locator): Promise<number> {
  await link.evaluate((a) =>
    a.addEventListener('click', () => {
      document.body.dataset['left'] = `${Math.round(window.scrollY)}`;
    }),
  );
  await link.click();
  const left = Number(await page.locator('body').getAttribute('data-left'));
  expect(left).toBeGreaterThan(300);
  return left;
}

const title = (page: Page, name: string) =>
  page.getByRole('heading', { level: 1, name, exact: true });

/** The team's pages and their titles; an event's own pages come after. */
const TEAM_PAGES = [
  ['/staff', 'Today'],
  ['/staff/way', 'From start to finish'],
  ['/staff/counter', 'Counter'],
  ['/staff/arena', 'Arena'],
  ['/staff/arena/plan', 'Draw the arena'],
  ['/staff/arena/simulator', 'Game simulator'],
  ['/staff/arena/light', 'Sun and shade'],
  ['/staff/arena/materials', 'What to buy'],
  ['/staff/arena/themes', 'Themes'],
  ['/staff/workshop', 'Workshop'],
  ['/staff/workshop/shot', 'One shot, step by step'],
  ['/staff/workshop/parts', 'Parts and cost'],
  ['/staff/workshop/wiring', 'Wiring'],
  ['/staff/venue', 'Venue'],
  ['/staff/venue/launch', 'What the app shows'],
  ['/staff/venue/events/new', 'New event'],
  ['/staff/venue/events', 'Events'],
] as const;

test.describe('the first visit', () => {
  test('on a phone, the home page says what this is and opens the demo', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    const errors = watchErrors(page);
    await page.goto('/');
    await expect(page.getByText('Laser tag', { exact: true })).toBeVisible();
    await expectSound(page);
    // Whatever takes the focus must be readable: this button once was not.
    const signIn = page.getByRole('button', { name: 'Sign in with a passkey' });
    const [text, panel] = await signIn.evaluate((button) => [
      getComputedStyle(button).color,
      getComputedStyle(button.closest('.hero') as Element).color,
    ]);
    expect(text).toBe(panel);

    await page.getByRole('link', { name: 'As a player' }).click();
    const places = page.getByRole('navigation').locator('.places');
    await expect(places.getByRole('link')).toHaveText([
      'Home',
      'Events',
      'Book',
      'Clan',
      /^\s*Inbox/,
    ]);
    await expectSound(page);
    await page.getByRole('button', { name: 'See the manager’s side' }).click();
    // One row of places at a time.
    await expect(
      page.getByRole('link', { name: 'Counter', exact: true }),
    ).toBeVisible();
    await expect(page.locator('.places')).toHaveCount(0);
    await expectSound(page);

    // The venue at a glance: each part folded behind one line.
    await page.getByRole('link', { name: 'Venue', exact: true }).click();
    const hours = page.getByRole('button', { name: /^Hours and prices/ });
    await expect(hours).toHaveAttribute('aria-expanded', 'false');
    await hours.click();
    await expect(page.getByText('Length of a slot').first()).toBeVisible();
    await expectSound(page);

    // The menu closes with Escape and gives the focus back.
    const more = page.locator('summary', { hasText: 'More' });
    await more.click();
    await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();
    await expectSound(page);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: 'Sign out' })).toBeHidden();
    await expect(more).toBeFocused();
    expect(errors).toEqual([]);
  });

  test('pages leave nothing behind when they close', async ({ page }) => {
    test.setTimeout(120_000);
    const errors = watchErrors(page);
    await page.goto('/staff/workshop');
    const devtools = await page.context().newCDPSession(page);
    await devtools.send('Performance.enable');
    const held = async () => {
      await devtools.send('HeapProfiler.collectGarbage');
      const { metrics } = await devtools.send('Performance.getMetrics');
      const read = (name: string) =>
        metrics.find((m) => m.name === name)?.value ?? 0;
      return { nodes: read('Nodes'), listeners: read('JSEventListeners') };
    };
    const round = async () => {
      await goInside(page, '/staff/workshop/shell', '[data-state=ready]');
      await goInside(page, '/lobby', 'lt-lobby-screen');
      // The drawing in 3D, and a game left while it plays.
      await goInside(page, '/staff/arena/plan', 'lt-arena-canvas');
      await page.getByRole('button', { name: 'See it in 3D' }).click();
      await expect(page.locator('[data-state=ready]')).toBeVisible();
      await goInside(page, '/staff/arena/simulator', '[data-tour=sim-play]');
      await page.getByRole('button', { name: 'Watch a game' }).click();
      await expect(page.locator('.clock')).toBeVisible();
      await goInside(page, '/', '.hero');
      await goInside(page, '/staff/workshop', '[data-tour=workshop-cards]');
    };
    // The first rounds load each page's code and fill its caches.
    for (let i = 0; i < 3; i++) await round();
    const before = await held();
    const rounds = 5;
    for (let i = 0; i < rounds; i++) await round();
    const after = await held();
    // One page kept per round would be hundreds of nodes and a listener each.
    expect(after.listeners - before.listeners).toBeLessThan(rounds);
    expect(after.nodes - before.nodes).toBeLessThan(rounds * 20);
    expect(errors).toEqual([]);
  });
});

test.describe('the team’s pages', () => {
  test('the tour walks a visitor through the manager’s side', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const errors = watchErrors(page);
    await page.goto('/demo');
    await page
      .getByRole('listitem')
      .filter({ hasText: 'As the manager' })
      .getByRole('button', { name: 'Open' })
      .click();
    await expect(
      page.getByText('A session is open: 4 of 10 players.'),
    ).toBeVisible();
    await expectSound(page);

    const around = page.getByRole('button', { name: 'Show me around' });
    await around.click();
    const card = page.getByRole('dialog');
    for (const title of [
      'Six places, by what you came to do',
      'Start here every day',
      'A player arrives',
      'Run a match',
      'An arena you can move',
      'Draw the walls',
      'Watch a game in it',
      'The sun, and how to stop it',
      'What to buy for it',
      'One arena, many evenings',
      'How the gear is made',
      'Follow one shot',
      'What to buy',
      'How it is connected',
      'Shape the shell in 3D',
      'Go further with Blender and Claude',
      'Try the gear, even without any',
      'Every task, step by step',
      'From start to finish',
      'Evenings and tournaments',
      'Open the app one step at a time',
      'Before the first day',
      'Your hours and prices',
    ]) {
      await expect(card.getByRole('heading', { name: title })).toBeVisible();
      await card.getByRole('button', { name: /^(Next|Done|Finish)$/ }).click();
    }
    await expect(card).toBeHidden();
    await expect(page).toHaveURL(/\/staff\/venue$/);
    await expect(around).toBeFocused();
    await expectSound(page);
    expect(errors).toEqual([]);
  });

  test('every page holds up on a phone, in the dark', async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 375, height: 812 });
    await page.emulateMedia({ colorScheme: 'dark' });
    const errors = watchErrors(page);
    await page.goto('/demo?as=manager');
    for (const [path, name] of TEAM_PAGES) {
      await follow(page, path);
      await expect(title(page, name)).toBeVisible();
      await expectSound(page);
    }
    await page.getByRole('link', { name: 'BARQ Cup' }).click();
    await expect(title(page, 'BARQ Cup')).toBeVisible();
    await expectSound(page);
    await page.getByRole('link', { name: /^Open the tournament/ }).click();
    await expect(page).toHaveURL(/\/tournament$/);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expectSound(page);
    expect(errors).toEqual([]);
  });

  test('a link opens a page at its top, or at the section it names', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/demo?as=manager');
    const main = page.getByRole('main');
    // Tall even while one page takes another's place: a short one sends the
    // browser to the top by itself, sometimes, and would hide a mistake.
    await page.evaluate(() => (document.body.style.minHeight = '400vh'));

    // From low on a long page to the next one's title, and back again: the
    // same link where the finger left it.
    const left = await leaveBy(
      page,
      main.locator('a[href="/staff/way"]').last(),
    );
    await expect(title(page, 'From start to finish')).toBeVisible();
    await expect.poll(() => scrolled(page)).toBe(0);
    await page.goBack();
    await expect(title(page, 'Today')).toBeVisible();
    await expect.poll(() => scrolled(page)).toBe(left);

    // Straight to the kits, clear of the header.
    await main.locator('a[href="/staff/venue#kits"]').first().click();
    await expect(title(page, 'Venue')).toBeVisible();
    const kits = page.getByRole('heading', { name: 'Kits', exact: true });
    await expect(kits).toBeInViewport();
    const header = await page.locator('.header').boundingBox();
    const heading = await kits.boundingBox();
    expect(heading?.y).toBeGreaterThan(header?.height ?? 0);
  });

  test('“back” finds a player’s place again in a list that loads', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 640 });
    await page.goto('/demo?as=player');
    // The menu has the same link: press the one on the home, once it is there.
    await expect(title(page, 'Welcome back, Nour')).toBeVisible();
    const main = page.getByRole('main');
    await main.getByRole('link', { name: 'My games' }).click();
    const games = main.locator('a[href^="/games/"]');
    await expect(games.last()).toBeVisible();
    const left = await leaveBy(page, games.last());
    await expect(page).toHaveURL(/\/games\/.+/);
    await expect.poll(() => scrolled(page)).toBe(0);
    await page.goBack();
    await expect(games.last()).toBeInViewport();
    await expect.poll(() => scrolled(page)).toBe(left);
  });

  test('the keyboard skips the header and stays on the page', async ({
    page,
  }) => {
    await page.goto('/staff/workshop');
    await expect(title(page, 'Workshop')).toBeVisible();
    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Skip to content' });
    await expect(skip).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('main')).toBeFocused();
    await expect(page).toHaveURL(/\/staff\/workshop$/);
  });

  test('on a phone, an arena is drawn, seen in 3D and played in', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width: 375, height: 812 });
    const errors = watchErrors(page);
    // Open to everyone: no demo, no account.
    await page.goto('/staff/arena');
    await page.getByRole('link', { name: 'Draw it' }).click();
    await expect(title(page, 'Draw the arena')).toBeVisible();
    await expectSound(page);

    // A tap puts a thing where the finger is, and one for the other team.
    const undo = page.getByRole('button', { name: 'Undo' });
    await expect(undo).toBeDisabled();
    await page.getByRole('radio', { name: 'Low cover' }).click();
    const board = page.locator('lt-arena-canvas svg').first();
    const floor = await board.evaluate((drawing) => {
      const { width, height } = drawing.getBoundingClientRect();
      return { x: width * 0.3, y: height * 0.62 };
    });
    await board.click({ position: floor });
    await expect(page.getByText('Picked: Low cover')).toBeVisible();
    await undo.click();
    await expect(page.getByText('Nothing is picked.')).toBeVisible();

    await page.getByRole('button', { name: 'See it in 3D' }).click();
    await expect(page.locator('[data-state=ready]')).toBeVisible();
    await expectSound(page);
    await page.getByRole('button', { name: 'Back to the drawing' }).click();

    await page.getByRole('link', { name: 'Try it in the simulator' }).click();
    await page.getByRole('button', { name: 'Watch a game' }).click();
    await expect(page.locator('.clock')).toBeVisible();
    await page.getByRole('button', { name: 'Play 20 games at once' }).click();
    await expect(
      page.getByRole('heading', { name: 'What 20 games say' }),
    ).toBeVisible({ timeout: 30_000 });
    await expectSound(page);
    expect(errors).toEqual([]);
  });

  test('an evening goes from the draft to a player who comes', async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await page.goto('/demo?as=manager');
    const today = page.getByRole('link', { name: 'Today', exact: true });
    await expect(today).toBeVisible();
    await follow(page, '/staff/venue/events/new');
    await page.getByLabel('Name', { exact: true }).fill('Laser under the moon');
    await page.getByLabel('Where', { exact: true }).fill('The old harbour');
    await page.getByRole('button', { name: 'Save the draft' }).click();
    await expect(
      page.getByText('Only the team sees this draft.'),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Announce it' }).click();
    const question = page.getByRole('dialog');
    await expectSound(page);
    await question.getByRole('button', { name: 'Announce it' }).click();
    await expect(page.getByRole('heading', { name: 'Share it' })).toBeVisible();
    await expect(page.getByText(/^0 of \d+ places taken$/)).toBeVisible();
    await expectSound(page);

    const other = (side: string) =>
      page.getByRole('button', { name: `See the ${side}’s side` });
    await other('player').click();
    await page.getByRole('link', { name: 'Events', exact: true }).click();
    await page.getByRole('link', { name: /Laser under the moon/ }).click();
    await page.getByRole('button', { name: 'I’m coming' }).click();
    await expect(page.getByText('You’re coming')).toBeVisible();
    await expectSound(page);
    await other('manager').click();
    await follow(page, '/staff/venue/events');
    await expect(page.getByText(/^1 of \d+ places taken$/)).toBeVisible();

    // What the manager closes says "not open yet", even to an old link.
    await follow(page, '/staff/venue/launch');
    await page.getByRole('button', { name: 'Close it again' }).click();
    await expect(
      page.getByRole('button', { name: 'Open it now' }),
    ).toBeVisible();
    await other('player').click();
    await expect(
      page.getByRole('link', { name: 'Events', exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Book', exact: true }),
    ).toHaveCount(0);
    await follow(page, '/book');
    await expect(
      page.getByRole('heading', { name: 'Not open yet' }),
    ).toBeVisible();
    await expectSound(page);
    expect(errors).toEqual([]);
  });

  test('the 3D studio gives files and shows a model from Blender', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const errors = watchErrors(page);
    // Open to everyone: no demo, no account.
    await page.goto('/staff/workshop/shell');
    await expect(
      page.getByText('All good: it fits, it prints, it looks like a toy.'),
    ).toBeVisible();
    // The view says what it shows, to a screen reader too, and never that this
    // device can't show it.
    const view = page.locator('ah-scene');
    await expect(view).toContainText(
      'The shell of the blaster: 190 mm long, 84 mm high, 42 mm thick.',
    );
    await expect(view).toHaveAttribute('data-state', 'ready');
    await expect(page.getByText(/can’t show the 3D view/)).toHaveCount(0);

    // Too thin for the battery: the checks say so at once.
    const thickness = page.getByRole('textbox', { name: 'Thickness' });
    await thickness.fill('30');
    await expect(
      page.getByText(/\d+ to fix before printing/).first(),
    ).toBeVisible();
    await page
      .getByRole('button', { name: 'Back to the starting sizes' })
      .click();
    await expect(thickness).toHaveValue('42');
    await expect(page.getByText(/to fix before printing/)).toHaveCount(0);

    const saved = async (name: string) => {
      const waiting = page.waitForEvent('download');
      await page
        .getByRole('button', { name, exact: true })
        .or(page.getByRole('link', { name, exact: true }))
        .click();
      const download = await waiting;
      return {
        name: download.suggestedFilename(),
        data: await readFile(await download.path()),
      };
    };
    const shell = await saved('Save the shell file');
    expect(shell.name).toBe('barq-shell.json');
    const file = JSON.parse(shell.data.toString('utf8'));
    expect(file.kind).toBe('barq-shell');
    expect(file.parts).toHaveLength(6);
    const script = await saved('Save the Blender script');
    expect(script.name).toBe('barq_shell.py');
    expect(script.data.toString('utf8')).toContain('import bpy');
    const stl = await saved('Left half');
    expect(stl.name).toBe('barq-left.stl');
    // Binary STL: 84 bytes, then 50 for each triangle.
    expect(stl.data.length).toBe(84 + stl.data.readUInt32LE(80) * 50);

    await page.locator('input[type=file]').setInputFiles({
      name: 'my-shell.glb',
      mimeType: 'model/gltf-binary',
      buffer: triangleGlb(),
    });
    await expect(page.getByText(/my-shell\.glb/)).toBeVisible();
    await page.locator('input[type=file]').setInputFiles({
      name: 'broken.glb',
      mimeType: 'model/gltf-binary',
      buffer: Buffer.from('not a model'),
    });
    await expect(page.getByRole('alert')).toBeVisible();
    await expectSound(page);
    expect(errors).toEqual([]);
  });

  test('on a phone, a guide and the gear test work with one hand', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    const errors = watchErrors(page);
    await page.goto('/staff/guides');
    await expectSound(page);
    await page.getByRole('link', { name: /^Build a blaster/ }).click();
    const start = page.getByRole('button', { name: 'Start', exact: true });
    await expect(start).toBeDisabled();
    for (const box of await page.getByRole('checkbox').all()) await box.click();
    await start.click();
    await expect(
      page.getByRole('heading', { name: /^Step 1 of \d+$/ }),
    ).toBeFocused();
    await expectSound(page);
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await page.reload();
    await expect(
      page.getByRole('button', { name: 'Go on at step 2' }),
    ).toBeVisible();

    await page.goto('/staff/workshop/test');
    await page.getByRole('button', { name: 'Use pretend gear' }).click();
    await expect(page.getByText('Vest 4')).toBeVisible();
    await page.getByRole('button', { name: 'Start counting' }).click();
    await expect(page.getByText('hits of 20 shots')).toBeVisible();
    await page.getByRole('button', { name: 'Keep this result' }).click();
    await expect(page.getByText('5 m: ')).toBeVisible();
    await expectSound(page);
    expect(errors).toEqual([]);
  });
});
