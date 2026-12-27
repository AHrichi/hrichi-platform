import { expect, test } from '@playwright/test';
import {
  drawTilesHere,
  expectAccessible,
  expectNoSideScroll,
  OPS,
  watchErrors,
} from './support';

/**
 * Teammates (ADR-0066) on the demo build: made-up people walk about, and
 * answer a nudge after a few seconds. The phone's place is a pretend one.
 */

let errors: string[] = [];
test.beforeEach(async ({ page }) => {
  errors = watchErrors(page);
  await drawTilesHere(page);
  await page.addInitScript(() =>
    localStorage.setItem('preferred_language', 'fr'),
  );
});
test.afterEach(() => {
  expect(errors, 'errors in the browser').toEqual([]);
});

const NEAR_THE_PARK = { latitude: 33.8812, longitude: 10.0986, accuracy: 9 };

test('Today opens each of its pages, on a phone too', async ({ page }) => {
  // A phone's menu lists the areas: Today itself must lead to its pages.
  for (const path of ['/today/teammates', '/today/tasks']) {
    await page.goto(`${OPS}/today`);
    await page.locator(`ga-build-home a[href="${path}"]`).click();
    await expect(page).toHaveURL(new RegExp(`${path}$`));
  }
});

test('nudges a teammate, who answers, then answers theirs on another page', async ({
  page,
}) => {
  await page.goto(`${OPS}/today/teammates`);
  await page.getByRole('button', { name: 'Faire signe à Hamza T.' }).click();
  await page.getByRole('dialog').getByText('Coucou !').click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByText('Envoyé à')).toBeVisible();

  // Hamza answers, and says hello back: that one waits for an answer.
  const bar = page.getByRole('region', { name: 'De vos collègues' });
  await expect(bar).toContainText('Coucou !', { timeout: 20_000 });
  await page.locator('a[href="/today"]:visible').first().click();
  await expect(page).toHaveURL(/\/today$/);
  await expect(bar).toBeVisible();
  await expectAccessible(page);
  await expectNoSideScroll(page);
  await bar.getByRole('button', { name: 'J’arrive' }).click();
  await expect(bar).toBeHidden();
});

test('writes a nudge of its own, for the team, and sends it', async ({
  page,
}) => {
  await page.goto(`${OPS}/today/teammates`);
  const list = page.locator('ga-nudge-words-list');
  await list.getByLabel('Le message').fill('🚨 Réunion d’urgence');
  await list.getByRole('switch', { name: 'Pour toute l’équipe' }).click();
  await list.getByRole('button', { name: 'Ajouter à la liste' }).click();
  await expect(list.getByRole('listitem').last()).toContainText(
    'Réunion d’urgence',
  );
  await expectAccessible(page);
  await expectNoSideScroll(page);

  // Another, while nudging: it is there to tap at once.
  await page.getByRole('button', { name: 'Faire signe à Hamza T.' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Écrire le vôtre' }).click();
  await dialog.getByLabel('Le message').fill('Le déjeuner est prêt');
  await expectAccessible(page);
  await dialog.getByLabel('Le message').press('Enter');
  const lunch = dialog.getByRole('button', { name: 'Le déjeuner est prêt' });
  await expect(lunch).toBeFocused();
  await dialog.getByRole('button', { name: 'Réunion d’urgence' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.locator('.history')).toContainText('Réunion d’urgence');

  await list.getByRole('button', { name: /Supprimer .*déjeuner/ }).click();
  await expect(list).not.toContainText('Le déjeuner est prêt');
});

test('nudges the whole team at once, and sees who answered', async ({
  page,
}) => {
  await page.goto(`${OPS}/today/teammates`);
  const all = page.getByRole('button', {
    name: 'Faire signe à toute l’équipe',
  });
  // On a phone too, it is there without scrolling.
  await expect(all).toBeInViewport();
  await all.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Hamza T.');
  await expectAccessible(page);
  await expectNoSideScroll(page);
  await dialog.getByRole('button', { name: 'Rendez-vous au parc' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText('Envoyé à toute l’équipe')).toBeVisible();

  // One line for it, whose answers come in.
  const line = page.locator('.history li').filter({ hasText: 'Vous à toute' });
  await expect(line).toHaveCount(1);
  await expect(line).toContainText('Réponses : 0 sur 5');
  await expect(line).toContainText('Réponses : 3 sur 5', { timeout: 20_000 });
  await expect(line).toContainText('J’arrive :');
  await expect(line).toContainText('Pas encore de réponse :');
  await expectAccessible(page);
  await expectNoSideScroll(page);

  await all.click();
  await dialog.getByRole('button', { name: 'Coucou !' }).click();
  await expect(dialog.getByRole('alert')).toContainText('Attendez une minute');
});

test('shares a place, sees it on the map, and stops from another page', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation(NEAR_THE_PARK);
  await page.goto(`${OPS}/today/teammates`);
  await page.getByText('1 heure', { exact: true }).click();
  await page.getByRole('button', { name: 'Partager ma position' }).click();
  const me = page.getByRole('button', { name: /Yassine B\. \(vous\)/ });
  await expect(me).toBeVisible();
  // The others are now so many metres from here.
  await expect(page.locator('.people')).toContainText('m de vous');
  await expectAccessible(page);

  await page.locator('a[href="/today"]:visible').first().click();
  const line = page.locator('.sharing');
  await expect(line).toContainText('Vous partagez votre position');
  await line.getByRole('button', { name: 'Arrêter' }).click();
  await expect(line).toBeHidden();
});

test('says what to do when the phone refuses its place', async ({ page }) => {
  await page.goto(`${OPS}/today/teammates`);
  await page.getByRole('button', { name: 'Partager ma position' }).click();
  await expect(page.locator('.share [role="alert"]')).toContainText(
    'La position est bloquée',
  );
  await expectAccessible(page);
});

test('keeps what the map says clear of its credit', async ({
  page,
  context,
}) => {
  // Beside the menu, this width leaves the map at its narrowest.
  await page.setViewportSize({ width: 1024, height: 768 });
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 36.8, longitude: 10.18 });
  await page.goto(`${OPS}/today/teammates`);
  await page.getByRole('button', { name: 'Partager ma position' }).click();
  const note = page.locator('ga-team-map .note');
  await expect(note).toContainText('hors du parc');
  // The longest it says, when nobody shares: in the demo someone always does.
  await note.evaluate((p) => {
    p.textContent = 'Personne ne partage sa position en ce moment.';
  });
  const said = await note.boundingBox();
  const credit = await page.locator('ga-team-map .credit').boundingBox();
  if (!said || !credit) throw new Error('The note or the credit is not there');
  const apart =
    said.x + said.width <= credit.x ||
    credit.x + credit.width <= said.x ||
    said.y + said.height <= credit.y ||
    credit.y + credit.height <= said.y;
  expect(apart, 'the note is clear of the credit').toBe(true);
});
