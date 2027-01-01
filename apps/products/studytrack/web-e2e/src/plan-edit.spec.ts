import AxeBuilder from '@axe-core/playwright';
import { type Browser, expect, type Page, test } from '@playwright/test';
import { device, syncServer } from './support/sync';

// Changing the plan in the app (ADR-0075), on the plan's second week: what
// jsdom can't see, which is the forms drawn, focused and read out.

async function open(browser: Browser, width: number, scheme: 'light' | 'dark') {
  const context = await browser.newContext({
    viewport: { width, height: 844 },
    colorScheme: scheme,
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
  });
  const page = await context.newPage();
  await page.clock.setFixedTime(new Date('2027-01-06T09:00:00'));
  await page.goto('/plan');
  return { context, page };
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

/** How far the page, or an open form, runs past its own width. */
const overflow = (page: Page) =>
  page.evaluate(() => {
    const body = document.querySelector('dialog[open] .ah-modal-body');
    return Math.max(
      document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
      body ? body.scrollWidth - body.clientWidth : 0,
    );
  });

const phase = (page: Page, n: number) =>
  page.locator('st-fold-card', {
    has: page.getByRole('button', { name: new RegExp(`^Phase ${n} ·`) }),
  });
/** The skills of a phase, by name, in order. */
const skills = (page: Page, n: number) =>
  phase(page, n).locator('.skill-head .st-link');

for (const [name, width, scheme] of [
  ['a phone, light', 390, 'light'],
  ['a laptop, dark', 1280, 'dark'],
] as const) {
  test(`moves, brings back and adds skills, and moves a gate, on ${name}`, async ({
    browser,
  }) => {
    test.setTimeout(120_000);
    const { context, page } = await open(browser, width, scheme);
    const dialog = page.getByRole('dialog');

    // Move one to another phase, after the skill chosen.
    await phase(page, 3)
      .getByRole('button', { name: /^Phase 3/ })
      .click();
    await phase(page, 3)
      .getByRole('button', { name: /^Move #21/ })
      .click();
    await expect(
      dialog.getByRole('combobox', { name: 'Phase', exact: true }),
    ).toBeFocused();
    await dialog
      .getByRole('combobox', { name: 'Phase', exact: true })
      .selectOption('4');
    await dialog
      .getByRole('combobox', { name: 'When in the phase' })
      .selectOption({ label: 'After #20 System design in depth' });
    await expect(dialog.locator('.effect')).toContainText(
      'Phase 4 would hold 140 h',
    );
    await axe(page, 'the form to move a skill');
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    await dialog.getByRole('button', { name: 'Move it' }).click();
    await expect(dialog).toBeHidden();
    await page.getByRole('button', { name: /^Phase 4/ }).click();
    await expect(skills(page, 4)).toHaveText([
      '#39 React',
      '#7 Auth and web security',
      '#19 Queues and messaging',
      '#20 System design in depth',
      '#21 Cloud: Azure basics',
      '#17 MCP servers',
    ]);

    // Bring a parked one back into phase 3, with its own hours.
    await page.getByRole('button', { name: /^Parked/ }).click();
    await page.getByRole('button', { name: /^Bring back #11/ }).click();
    await dialog
      .getByRole('combobox', { name: 'Phase', exact: true })
      .selectOption('3');
    await dialog.getByLabel('Hours it should take').fill('15');
    await axe(page, 'the form to bring one back');
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    await dialog.getByRole('button', { name: 'Bring it back' }).click();

    // Add one; without a name it says what is missing.
    await page.getByRole('button', { name: 'Add a skill' }).click();
    await dialog.getByRole('button', { name: 'Add it' }).click();
    await expect(dialog.getByRole('alert')).toHaveText(
      'Give the skill a name.',
    );
    await axe(page, 'the form with something missing');
    await dialog
      .getByLabel('Name')
      .fill('A skill with quite a long name, to see where it breaks');
    await dialog
      .getByRole('combobox', { name: 'Phase', exact: true })
      .selectOption('3');
    await dialog.getByRole('button', { name: 'Add it' }).click();
    await expect(skills(page, 3)).toHaveText([
      '#1 Python for backend',
      '#16 Agents and tool use',
      '#35 System design fundamentals',
      '#11 Evals',
      'A skill with quite a long name, to see where it breaks',
    ]);

    // Move a gate, and the later one with it.
    await phase(page, 3).getByRole('button', { name: 'Move Gate 3' }).click();
    await dialog.getByLabel('New target date').fill('2027-08-29');
    await expect(dialog.locator('.error')).toContainText('Gate 4 is on 22 Aug');
    await axe(page, 'the gate form with a day too late');
    await dialog.getByLabel('New target date').fill('2027-05-30');
    await dialog.getByText('Move the later gates').click();
    await expect(dialog.locator('.effect')).toContainText('Gate 4: Sun 5 Sept');
    await axe(page, 'the gate form');
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    await dialog.getByRole('button', { name: 'Use this date' }).click();
    await expect(page.locator('.status')).toContainText(
      'target 5 Sept 2027, set by you',
    );

    // The changes, all in one card; the page holds together with them.
    await page
      .getByRole('button', { name: /^Your changes to the plan/ })
      .click();
    await expect(page.locator('.changes')).toContainText('#21 Cloud');
    await axe(page, 'the changed plan');
    expect(await overflow(page)).toBeLessThanOrEqual(0);

    // Kept after a reload, and drawn on the map.
    await page.reload();
    await expect(skills(page, 3)).toHaveCount(5);
    await page.goto('/roadmap');
    await expect(page.locator('ah-route-map .stop')).toHaveCount(21);
    expect(await overflow(page)).toBeLessThanOrEqual(0);

    // And back to the plan as built, in one undoable step.
    await page.goto('/plan');
    await page
      .getByRole('button', { name: 'Back to the built-in plan' })
      .click();
    await axe(page, 'going back');
    await dialog.getByRole('button', { name: 'Use the built-in plan' }).click();
    await expect(page.locator('.status')).toContainText('target 22 Aug 2027');
    await expect(page.locator('.changes')).toHaveCount(0);
    await page.getByRole('button', { name: 'Undo', exact: true }).click();
    await expect(page.locator('.changes')).toContainText('#21 Cloud');
    await context.close();
  });
}

test('moves a skill with the keyboard alone, and hands the focus back', async ({
  browser,
}) => {
  const { context, page } = await open(browser, 1280, 'light');
  const move = page.getByRole('button', { name: /^Move #3 / });
  await move.focus();
  const first = page
    .getByRole('dialog')
    .getByRole('combobox', { name: 'Phase', exact: true });
  await page.keyboard.press('Enter');
  await expect(first).toBeFocused();
  const turn = page
    .getByRole('dialog')
    .getByRole('combobox', { name: 'When in the phase' });
  await page.keyboard.press('Tab');
  await expect(turn).toBeFocused();
  await page.keyboard.press('Home');
  await expect(turn).toHaveValue('0');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Move it' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(skills(page, 1).first()).toHaveText('#3 SQL and PostgreSQL');
  await expect(move).toBeFocused();

  // Escape leaves everything as it was.
  await page.keyboard.press('Enter');
  await expect(first).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(move).toBeFocused();
  await context.close();
});

test('takes a changed plan to another device', async ({ browser }) => {
  test.setTimeout(120_000);
  const service = syncServer();
  const a = await device(browser, service);
  const b = await device(browser, service);
  await a.page.goto('/plan');
  await a.page.getByRole('button', { name: 'Add a skill' }).click();
  const dialog = a.page.getByRole('dialog');
  await dialog.getByLabel('Name').fill('Kafka');
  await dialog
    .getByRole('combobox', { name: 'Phase', exact: true })
    .selectOption('1');
  await dialog.getByRole('button', { name: 'Add it' }).click();
  await a.panel.getByRole('button', { name: 'Turn on device sync' }).click();
  await expect(a.panel.locator('.state')).toContainText('Synced');
  await a.panel.getByRole('button', { name: 'Link another device' }).click();
  const code = (await a.panel.locator('.code').innerText()).trim();

  await b.page.goto('/plan');
  await b.panel.getByRole('button', { name: 'I have a code' }).click();
  await b.panel
    .getByRole('textbox', { name: 'Code from your other device' })
    .fill(code);
  await b.panel.getByRole('button', { name: 'Link this device' }).click();
  await expect(b.panel.locator('.devices li')).toHaveCount(2);
  await expect(phase(b.page, 1)).toContainText('Kafka');
  await a.context.close();
  await b.context.close();
});
