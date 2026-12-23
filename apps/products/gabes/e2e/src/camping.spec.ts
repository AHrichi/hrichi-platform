import { expect, type Page, test } from '@playwright/test';
import {
  dayFromNow,
  expectAccessible,
  expectNoSideScroll,
  OPS,
  PHONE,
  SITE,
  watchErrors,
} from './support';

/**
 * Camping on both apps (ADR-0050), on their demo builds: a visitor joins a
 * camp, a group asks for its own, and the team plans one, gives out the
 * tents, calls the roll and prints the sheet.
 */

let errors: string[] = [];
test.beforeEach(({ page }) => {
  errors = watchErrors(page);
});
test.afterEach(() => {
  expect(errors, 'errors in the browser').toEqual([]);
});

test.describe('a visitor camps', () => {
  test('joins an open camp and follows the reference', async ({ page }) => {
    await page.goto(`${SITE}/fr/activites/camping`);
    await page
      .getByRole('button', { name: 'Voir les prochains camps' })
      .click();
    const camps = page.locator('.camp-list > li');
    await expect(camps).toHaveCount(2);
    const first = camps.first();
    await expect(first).toContainText('2 nuits');
    await expect(first).toContainText('10 places');
    // The full one can't be booked.
    await expect(camps.nth(1)).toContainText('Complet');
    await expect(camps.nth(1).getByRole('button')).toHaveCount(0);

    await first.getByRole('button', { name: /Réserver ce camp/ }).click();
    const form = page.locator('.form-top form');
    await expect(form).toBeInViewport();
    // Sent empty: every missing answer is named.
    await form.getByRole('button', { name: 'Réserver' }).click();
    await expect(form.getByText('Indiquez votre nom.')).toBeVisible();
    await expect(
      form.getByText('Ce numéro ne semble pas valide.'),
    ).toBeVisible();

    const children = form.getByRole('group', { name: 'Enfants' });
    await children.getByRole('button', { name: 'Un de plus' }).click();
    const bags = form.getByRole('group', { name: 'Sac de couchage' });
    await bags.getByRole('button', { name: 'Un de plus' }).click();
    // 2 × 90 + 60 + 8.
    await expect(form.locator('.total')).toContainText(/248/);
    await form.getByLabel('Votre nom').fill('Amira');
    await form.getByLabel('Votre téléphone (WhatsApp)').fill(PHONE);
    await form.getByLabel(/J’accepte/).check();
    await expectNoSideScroll(page);
    await expectAccessible(page);
    await form.getByRole('button', { name: 'Réserver' }).click();

    const sent = page.locator('.form-top .sent');
    await expect(sent).toContainText('C’est réservé !');
    await expect(sent).toContainText('3 personnes');
    const ref = (await sent.locator('.ref').innerText()).trim();
    expect(ref).toMatch(/^[A-Z2-9]{8}$/);
    await sent.getByRole('link', { name: 'Suivre ma réservation' }).click();
    await expect(page).toHaveURL(new RegExp(`/fr/suivi\\?ref=${ref}`));
    const result = page.locator('.result');
    await expect(result).toContainText('Reçue');
    await expect(result).toContainText('Camping');
    await expect(result).not.toContainText('Moment');
  });

  test('a group asks for its own dates, with its nights', async ({ page }) => {
    await page.goto(`${SITE}/fr/activites/camping`);
    await page.getByRole('link', { name: 'Demander nos dates' }).click();
    await expect(page).toHaveURL(/\/fr\/reserver\?a=camping/);
    const nights = page.getByRole('group', { name: 'Nuits au camping' });
    await nights.getByRole('button', { name: 'Une de plus' }).click();
    await expect(nights.getByRole('textbox')).toHaveValue('2');
    // Without camping there is no night to count.
    await page
      .getByRole('button', { name: 'Camping', exact: true })
      .or(page.getByRole('checkbox', { name: 'Camping', exact: true }))
      .first()
      .click();
    await expect(nights).toHaveCount(0);
  });

  test('says what to know, in every language', async ({ page }) => {
    for (const [path, words] of [
      [
        'fr/activites',
        ['Avant de venir', 'À apporter', 'Arrivée à partir de 17:00'],
      ],
      [
        'en/activities',
        ['Before you come', 'What to bring', 'Arrive from 17:00'],
      ],
      ['ar/activites', ['قبل المجيء', 'ما يجب إحضاره', '17:00']],
    ] as const) {
      await page.goto(`${SITE}/${path}/camping`);
      for (const w of words) {
        await expect(page.locator('.know')).toContainText(w);
      }
      await expectNoSideScroll(page);
      await expectAccessible(page);
    }
  });
});

/** Opens Camping through the app's own menu: a reload is a new park. */
async function openCamping(page: Page): Promise<void> {
  await page.addInitScript(() =>
    localStorage.setItem('preferred_language', 'fr'),
  );
  await page.goto(`${OPS}/camps`);
  await expect(page.getByRole('heading', { name: 'Camping' })).toBeVisible();
}

test.describe('the team runs a camp', () => {
  test('plans one and starts it from the ready-made plan', async ({ page }) => {
    await openCamping(page);
    await page.getByRole('button', { name: 'Prévoir un camp' }).click();
    await page.getByLabel('Nom', { exact: true }).fill('Nuit du Nouvel An');
    await page.getByLabel('Première nuit').fill(dayFromNow(6));
    await page.getByRole('switch', { name: 'L’afficher sur le site' }).click();
    // One night at the site's price.
    await expect(page.getByLabel('Prix par adulte (DT)')).toHaveValue('45');
    await expectAccessible(page);
    await page.getByRole('button', { name: 'Créer le camp' }).click();
    await expect(page).toHaveURL(/\/camps\/demo-camp-new-1/);
    await expect(
      page.getByRole('heading', { name: 'Nuit du Nouvel An' }),
    ).toBeVisible();

    await page
      .getByRole('button', { name: 'Partir d’un plan tout prêt' })
      .click();
    await page.getByRole('button', { name: 'Programme', exact: true }).click();
    const programme = page
      .locator('section.panel')
      .filter({ has: page.locator('#camp-programme') });
    await expect(programme).toContainText('Feu de camp');
    await programme
      .getByRole('button', { name: /^Modifier.*Feu de camp/ })
      .click();
    await programme.getByLabel('Heure').fill('20:45');
    await programme.getByRole('button', { name: 'Terminé' }).click();
    await expect(
      programme.getByRole('button', { name: /^Modifier.*Feu de camp/ }),
    ).toContainText('20:45');
    await expectNoSideScroll(page);
  });

  test('gives out the tents, calls the roll, prints the sheet', async ({
    page,
  }) => {
    await openCamping(page);
    await page.getByRole('link', { name: /Nuit sous les palmiers/ }).click();
    // What is left to do leads to where it is done.
    await page.getByRole('button', { name: /tente/ }).first().click();
    await page.getByRole('button', { name: 'Placer tout le monde' }).click();
    await expect(page.getByText('2 groupes placés.')).toBeVisible();

    await page.getByRole('button', { name: 'Appel', exact: true }).click();
    await page.getByRole('button', { name: 'Tout le monde est là' }).click();
    await expect(page.getByText('11 présents sur 11')).toBeVisible();
    await page.getByRole('button', { name: 'Enregistrer l’appel' }).click();
    await expect(page.getByText('Appel enregistré.')).toBeVisible();
    await expectAccessible(page);

    // On paper: the sheet alone, its table inside the page.
    await page.emulateMedia({ media: 'print' });
    const sheet = page.locator('ga-camp-sheet');
    await expect(sheet).toBeVisible();
    await expect(sheet.locator('tbody tr')).toHaveCount(3);
    await expect(sheet).toContainText('F1');
    await expect(
      page.getByRole('button', { name: 'Imprimer la feuille du camp' }),
    ).toBeHidden();
    await expect(page.locator('.rail, .bottom').first()).toBeHidden();
  });

  test('sets the camping site up', async ({ page }) => {
    await openCamping(page);
    await page.getByRole('tab', { name: 'Le camping' }).click();
    await expect(page).toHaveURL(/tab=site/);
    await page.getByRole('button', { name: /^Prix et âges/ }).click();
    await page.getByLabel('Adulte, par nuit (DT)').fill('55,5');
    await page
      .getByRole('button', { name: 'Enregistrer les réglages' })
      .click();
    await expect(page.getByText('Réglages enregistrés.')).toBeVisible();
    // A new camp starts from it.
    await page.getByRole('tab', { name: 'Les camps' }).click();
    await page.getByRole('button', { name: 'Prévoir un camp' }).click();
    await expect(page.getByLabel('Prix par adulte (DT)')).toHaveValue('55,500');
  });
});
