import { expect, type Locator, type Page, test } from '@playwright/test';
import {
  expectAccessible,
  expectNoSideScroll,
  OPS,
  watchErrors,
} from './support';

/**
 * Tasks and the conflicts in their plan (ADR-0054, ADR-0057), on the demo
 * build of the team app: the made-up owner plans the work, and what clashes
 * shows before anyone is on site. The build log is kept in the browser, so
 * a page can be opened by its address.
 */

let errors: string[] = [];
test.beforeEach(async ({ page }) => {
  errors = watchErrors(page);
  // Staff who never chose get Arabic (ADR-0035); these tests read French.
  await page.addInitScript(() =>
    localStorage.setItem('preferred_language', 'fr'),
  );
});
test.afterEach(() => {
  expect(errors, 'errors in the browser').toEqual([]);
});

/** A day from today at the park, an hour ahead of UTC all year. */
const parkDay = (days: number): string =>
  new Date(Date.now() + days * 86_400_000 + 3_600_000)
    .toISOString()
    .slice(0, 10);

const TOMORROW = parkDay(1);

/** Opens the form for a new task on the day shown, with its first answers. */
async function newTask(
  page: Page,
  title: string,
  start: string,
  minutes: string,
): Promise<Locator> {
  await page.getByRole('button', { name: 'Nouvelle tâche' }).click();
  const form = page.getByRole('dialog', { name: 'Nouvelle tâche' });
  await form.getByLabel('Ce qu’il faut faire').fill(title);
  await form.getByLabel('Commence à').fill(start);
  await form.getByLabel('Durée').selectOption(minutes);
  return form;
}

/** Ticks who does it: the box shows it once the form has taken it. */
async function assign(form: Locator, name: string): Promise<void> {
  const box = form.getByLabel(name);
  await box.click();
  await expect(box).toBeChecked();
}

const save = (form: Locator) =>
  form.getByRole('button', { name: 'Enregistrer la tâche' }).click();

test('two tasks for one person: seen while planning, moved with a tap', async ({
  page,
}) => {
  await page.goto(`${OPS}/today/tasks?day=${TOMORROW}`);
  let form = await newTask(page, 'Graisser Z-02', '09:00', '60');
  await assign(form, 'Ines K.');
  await expect(form.getByText('✓ Aucun conflit')).toBeVisible();
  await save(form);
  const cards = page.locator('li.task');
  await expect(cards).toHaveCount(1);

  form = await newTask(page, 'Tendre Z-01', '09:30', '60');
  // Said beside the name, before anyone is chosen.
  await expect(form.getByText('Pris : « ⁨Graisser Z-02⁩ »')).toBeVisible();
  await assign(form, 'Ines K.');
  const checks = form.getByRole('region', { name: 'Avant d’enregistrer' });
  await expect(checks).toContainText('À regarder : 1');
  await expect(checks).toContainText('Même personne deux fois');
  await expectAccessible(page);
  await checks
    .getByRole('button', { name: 'Commencer plutôt à 10:00' })
    .click();
  await expect(checks).toContainText('Aucun conflit');
  await expect(form.getByLabel('Commence à')).toHaveValue('10:00');
  await save(form);
  await expect(cards).toHaveCount(2);
  await expect(page.locator('ga-task-conflicts')).toHaveCount(0);
  await expectNoSideScroll(page);
});

test('a clash kept on purpose: agreed, undone, and shown on Today', async ({
  page,
}) => {
  await page.goto(`${OPS}/today/tasks?day=${TOMORROW}`);
  for (const [title, start] of [
    ['Graisser Z-02', '09:00'],
    ['Tendre Z-01', '09:30'],
  ] as const) {
    const form = await newTask(page, title, start, '60');
    await assign(form, 'Ines K.');
    await save(form);
    await expect(form).toBeHidden();
  }
  const lines = page.locator('li.task ga-task-conflicts li');
  await expect(lines).toHaveCount(2);
  await expect(page.getByText('Conflits : 1')).toBeVisible();
  await expectNoSideScroll(page);
  await expectAccessible(page);

  // From Today, one tap to the day it is on.
  await page.goto(`${OPS}/today`);
  const way = page.getByRole('link', { name: 'Conflits dans le planning : 1' });
  await expect(way).toBeVisible();
  await expectAccessible(page);
  await way.click();
  await expect(page).toHaveURL(new RegExp(`day=${TOMORROW}`));

  await lines.first().getByRole('button', { name: 'C’est voulu' }).click();
  await expect(lines).toHaveCount(0);
  await expect(page.getByText('Noté comme voulu')).toBeVisible();
  await page.getByRole('button', { name: 'Annuler' }).click();
  await expect(lines).toHaveCount(2);
  // The other days say where the clash is.
  await page.getByRole('button', { name: 'Aujourd’hui', exact: true }).click();
  await expect(page.getByText('Conflits d’autres jours')).toBeVisible();
});

test('welding asks for its permit, and painting for a dry day', async ({
  page,
}) => {
  // The demo's forecast rains on the day after tomorrow.
  await page.goto(`${OPS}/today/tasks?day=${parkDay(2)}`);
  let form = await newTask(page, 'Peindre la tour', '12:00', '60');
  await form.getByRole('button', { name: 'Peinture et traitement' }).click();
  const checks = form.getByRole('region', { name: 'Avant d’enregistrer' });
  await expect(checks).toContainText('Limite météo dépassée');
  await expect(checks).toContainText('de 12:00 à 13:00');
  await expect(
    checks.getByRole('button', { name: 'Commencer plutôt à 18:00' }),
  ).toBeVisible();
  await save(form);

  form = await newTask(page, 'Souder le support', '08:00', '60');
  await form.getByLabel('Guide à suivre').selectOption('guide-stick-welding');
  await expect(form.getByText('D’après le guide : Soudure')).toBeVisible();
  await save(form);
  const weld = page.locator('li.task', { hasText: 'Souder le support' });
  await expect(weld).toContainText('Un permis à ouvrir d’abord');
  await weld.getByRole('link', { name: 'Voir les permis' }).click();
  await expect(page).toHaveURL(/\/guides\/safety\?tab=permits$/);
  await expect(
    page.getByRole('button', { name: 'Nouveau permis' }),
  ).toBeVisible();
});
