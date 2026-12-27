import { readFile } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

// The team's pages (ADR-0069), in the demo: no account and no server.

async function expectSound(page: Page): Promise<void> {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(
    violations.map(
      (v) => `${v.id} @ ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`,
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
async function goInside(page: Page, path: string, ready: string) {
  await page.evaluate((to) => {
    history.pushState(null, '', to);
    dispatchEvent(new PopStateEvent('popstate'));
  }, path);
  await expect(page.locator(ready).first()).toBeVisible();
}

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
    test.setTimeout(60_000);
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
    test.setTimeout(90_000);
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
      'Five places, by what you came to do',
      'Start here every day',
      'A player arrives',
      'Run a match',
      'How the gear is made',
      'Follow one shot',
      'What to buy',
      'How it is connected',
      'Shape the shell in 3D',
      'Go further with Blender and Claude',
      'Try the gear, even without any',
      'Every task, step by step',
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
