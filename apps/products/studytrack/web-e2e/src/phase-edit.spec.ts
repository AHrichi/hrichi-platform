import { expect, test } from '@playwright/test';
import { axe, open, overflow, phase, skills } from './support/plan';
import { device, syncServer } from './support/sync';

// Changing the phases in the app (ADR-0076): the form drawn, focused and read
// out, which jsdom can't see, and the plan with more phases on every view.

for (const [name, width, scheme] of [
  ['a phone, light', 390, 'light'],
  ['a laptop, dark', 1280, 'dark'],
] as const) {
  test(`adds, changes and removes phases on ${name}`, async ({ browser }) => {
    test.setTimeout(180_000);
    const { context, page } = await open(browser, width, scheme);
    const dialog = page.getByRole('dialog');

    // A new one after phase 3, with two skills and a check of its own.
    await page.getByRole('button', { name: 'Add a phase' }).click();
    await expect(dialog.getByLabel('Name')).toBeFocused();
    await dialog.getByRole('button', { name: 'Add it' }).click();
    await expect(dialog.getByRole('alert')).toHaveText(
      'Give the phase a name.',
    );
    await axe(page, 'the phase form with something missing');
    await dialog
      .getByLabel('Name')
      .fill('AI quality, security and a long name');
    await dialog
      .getByRole('combobox', { name: 'When in the plan' })
      .selectOption({ label: 'After phase 3, AI edge' });
    await dialog.getByLabel('Gate date').fill('2027-08-30');
    await expect(dialog.getByRole('alert')).toContainText('on 22 Aug');
    await dialog.getByLabel('Gate date').fill('2027-06-13');
    await dialog.getByText('#21 Cloud: Azure basics').click();
    await dialog.getByText('#35 System design fundamentals').click();
    const check = dialog.getByLabel('A check of your own');
    await check.fill('Show an eval report with a before and an after');
    await dialog.getByRole('button', { name: 'Add check' }).click();
    await expect(check).toBeFocused();
    await expect(dialog.locator('.effect')).toContainText(
      'Phase 4 would hold 35 h',
    );
    await axe(page, 'the form to add a phase');
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    await dialog.getByRole('button', { name: 'Add it' }).click();
    await expect(dialog).toBeHidden();

    await page.getByRole('button', { name: /^Phase 4/ }).click();
    await expect(skills(page, 4)).toHaveText([
      '#21 Cloud: Azure basics',
      '#35 System design fundamentals',
    ]);
    await phase(page, 4).getByText('Show an eval report').click();
    await expect(
      phase(page, 4).getByRole('checkbox', { name: /^Show an eval report/ }),
    ).toBeChecked();
    await expect(page.locator('.status')).toContainText('target 22 Aug 2027');
    await axe(page, 'the plan with five phases');
    expect(await overflow(page)).toBeLessThanOrEqual(0);

    // Every view with five, after a reload.
    for (const url of ['/today', '/week', '/learn', '/progress', '/roadmap']) {
      await page.goto(url);
      await expect(page.locator('st-metro .station')).toHaveCount(5);
      await axe(page, `${url} with five phases`);
      expect(await overflow(page)).toBeLessThanOrEqual(0);
    }
    await expect(page.locator('ah-route-map .stop')).toHaveCount(20);

    // Change it: another name, and a check of the plan taken out.
    await page.goto('/plan');
    await phase(page, 4)
      .getByRole('button', { name: /^Change phase/ })
      .click();
    await dialog.getByLabel('Name').fill('AI quality');
    await dialog
      .getByRole('button', { name: /^Take out: Sketch a system design/ })
      .click();
    await axe(page, 'the form to change a phase');
    await dialog.getByRole('button', { name: 'Save' }).click();
    await expect(
      page.getByRole('button', { name: /^Phase 4 · AI quality/ }),
    ).toBeVisible();
    await expect(phase(page, 4)).not.toContainText('Sketch a system design');

    // And remove it: its skills go on, and it can be undone.
    await phase(page, 4)
      .getByRole('button', { name: /^Change phase/ })
      .click();
    await dialog.getByRole('button', { name: 'Remove this phase' }).click();
    const into = dialog.getByRole('combobox', { name: 'Move its skills to' });
    await expect(into).toBeFocused();
    await into.selectOption({ label: '5 · Stronger in the job' });
    await axe(page, 'removing a phase');
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    await dialog.getByRole('button', { name: 'Remove the phase' }).click();
    await expect(page.locator('st-metro .station')).toHaveCount(4);
    await page.getByRole('button', { name: 'Undo', exact: true }).click();
    await expect(page.locator('st-metro .station')).toHaveCount(5);
    await context.close();
  });
}

test('takes changed phases to another device', async ({ browser }) => {
  test.setTimeout(120_000);
  const service = syncServer();
  const a = await device(browser, service);
  const b = await device(browser, service);
  await a.page.goto('/plan');
  await a.page.getByRole('button', { name: 'Add a phase' }).click();
  const dialog = a.page.getByRole('dialog');
  await dialog.getByLabel('Name').fill('AI quality');
  await dialog.getByText('#17 MCP servers').click();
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
  await expect(
    b.page.getByRole('button', { name: /^Phase 5 · AI quality/ }),
  ).toBeVisible();
  await expect(phase(b.page, 5)).toContainText('#17 MCP servers');
  await a.context.close();
  await b.context.close();
});
