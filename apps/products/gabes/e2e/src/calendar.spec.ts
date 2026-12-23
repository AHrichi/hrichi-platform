import { expect, type Page, test } from '@playwright/test';
import {
  dayFromNow,
  expectAccessible,
  expectNoSideScroll,
  OPS,
  PHONE,
  watchErrors,
} from './support';

/**
 * The team's calendar (ADR-0051) on its demo build: a booking taken by
 * phone, an event moved and put back, a movie night planned from a day,
 * the phone's Back, the keyboard, and a month with too much in it.
 */

let errors: string[] = [];
test.beforeEach(({ page }) => {
  errors = watchErrors(page);
});
test.afterEach(() => {
  expect(errors, 'errors in the browser').toEqual([]);
});

const sheet = (page: Page) => page.locator('ga-calendar-screen dialog[open]');
const day = (page: Page, date: string) => page.locator(`[data-day="${date}"]`);
const beside = (page: Page) => page.locator('.beside');

async function calendar(page: Page, lang = 'fr', query = ''): Promise<void> {
  await page.addInitScript(
    (l) => localStorage.setItem('preferred_language', l),
    lang,
  );
  await page.goto(`${OPS}/calendar${query}`);
  await expect(page.locator('ah-month-grid')).toBeVisible();
}

async function addEvent(page: Page, name: string, from: string, to = from) {
  await page.getByRole('button', { name: 'Ajouter', exact: true }).click();
  await sheet(page)
    .getByRole('button', { name: /Autre événement/ })
    .click();
  await sheet(page).getByLabel('Nom').fill(name);
  await sheet(page).getByLabel('Premier jour').fill(from);
  await sheet(page).getByLabel('Dernier jour').fill(to);
  await sheet(page)
    .getByRole('button', { name: 'Enregistrer l’événement' })
    .click();
  await expect(sheet(page)).toHaveCount(0);
}

test('takes a booking by phone, then answers it', async ({ page }) => {
  await calendar(page);
  await page.getByRole('button', { name: 'Ajouter', exact: true }).click();
  await sheet(page)
    .getByRole('button', { name: /^Réservation/ })
    .click();
  await expect(sheet(page).getByLabel('Nom')).toBeFocused();
  await sheet(page)
    .getByRole('button', { name: 'Enregistrer la réservation' })
    .click();
  await expect(sheet(page).getByText('Écrivez un nom.')).toBeVisible();
  await expect(sheet(page).getByLabel('Nom')).toBeFocused();

  await sheet(page).getByLabel('Nom').fill('Lycée de Gabès');
  await sheet(page).getByLabel('Jour', { exact: true }).fill(dayFromNow(1));
  await sheet(page).getByLabel('Heure convenue').fill('09:30');
  await sheet(page).getByLabel('Téléphone').fill(PHONE);
  await expectNoSideScroll(page);
  await expectAccessible(page);
  await sheet(page)
    .getByRole('button', { name: 'Enregistrer la réservation' })
    .click();

  await expect(page.locator('.says')).toContainText('confirmée');
  const line = beside(page).getByRole('button', { name: /Lycée de Gabès/ });
  await expect(line).toContainText('09:30');
  await line.click();
  // The message to them is ready, with the day and the hour agreed.
  const wa = sheet(page).getByRole('link', { name: 'Écrire sur WhatsApp' });
  await expect(wa).toHaveAttribute('href', /wa\.me\/21622123456/);
  await expect(wa).toHaveAttribute('href', /09%3A30/);
  await expectAccessible(page);
  await sheet(page).getByRole('button', { name: 'Refuser' }).click();
  await expect(sheet(page).getByText('Refusée')).toBeVisible();
  await sheet(page).getByRole('button', { name: 'Rouvrir' }).click();
  await expect(sheet(page).getByText('À traiter')).toBeVisible();
});

test('the phone’s Back closes what is open, not the calendar', async ({
  page,
}) => {
  await calendar(page);
  await beside(page).locator('ga-calendar-item button').first().click();
  await expect(sheet(page)).toBeVisible();
  await expect(page).toHaveURL(/open=film(:|%3A)/);
  await page.goBack();
  await expect(sheet(page)).toHaveCount(0);
  await expect(page).toHaveURL(`${OPS}/calendar`);
  // Reloaded with something open, it opens again.
  await beside(page).locator('ga-calendar-item button').first().click();
  await page.reload();
  await expect(sheet(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(sheet(page)).toHaveCount(0);
  await expect(page).toHaveURL(`${OPS}/calendar`);
});

test('moves an event, and puts it back', async ({ page }) => {
  await calendar(page);
  await addEvent(page, 'Concert', dayFromNow(1));
  await beside(page)
    .getByRole('button', { name: /Concert/ })
    .click();
  await sheet(page).getByRole('button', { name: 'Déplacer' }).click();
  await sheet(page).getByLabel('Nouveau jour').fill(dayFromNow(3));
  await sheet(page).getByRole('button', { name: 'Déplacer' }).click();
  await expect(page.locator('.says')).toContainText(
    '« Concert » est maintenant le',
  );
  await expect(page).toHaveURL(new RegExp(`day=${dayFromNow(3)}`));
  await expect(
    beside(page).getByRole('button', { name: /Concert/ }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Annuler le déplacement' }).click();
  await expect(page.locator('.says')).toContainText('Remis comme avant.');
  await expect(page).toHaveURL(new RegExp(`day=${dayFromNow(1)}`));
});

test('plans a movie night from a day, and comes back to it', async ({
  page,
}) => {
  const on = dayFromNow(2);
  await calendar(page, 'fr', `?day=${on}&open=add`);
  await sheet(page)
    .getByRole('link', { name: /Soirée cinéma/ })
    .click();
  await expect(page.locator('#show-start')).toHaveValue(`${on}T20:30`);
  await page.locator('#show-title').fill('Sa7bak Rajel');
  await page.locator('#show-capacity').fill('60');
  await page.locator('form button[type=submit]').click();
  await expect(page).toHaveURL(`${OPS}/calendar?day=${on}`);
  await expect(
    beside(page).getByRole('button', { name: /Sa7bak Rajel/ }),
  ).toBeVisible();
  // Its own page from its sheet, changed there, and back again.
  await beside(page)
    .getByRole('button', { name: /Sa7bak Rajel/ })
    .click();
  await sheet(page).getByRole('link', { name: 'Ouvrir le film' }).click();
  await expect(
    page.getByRole('heading', { name: 'Sa7bak Rajel', level: 1 }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Licence de projection' }).click();
  await page.locator('#show-licence').fill('VISA-1');
  await page.locator('ga-screening-form button[type=submit]').click();
  await expect(page).toHaveURL(`${OPS}/calendar?day=${on}`);
});

test('a month with too much in it still reads', async ({ page }) => {
  await calendar(page);
  const on = dayFromNow(1);
  await addEvent(
    page,
    'Concert de fin d’année sous les palmiers avec plusieurs groupes invités',
    on,
    dayFromNow(9),
  );
  for (const name of [
    'Unnomsansaucunespacepourvoircequisepassequandilesttroplong',
    'Anniversaire',
    'حفل موسيقي تحت النخيل',
    'Tournoi',
  ]) {
    await addEvent(page, name, on);
  }
  // Three lanes, then a count: nothing is lost.
  await expect(
    page.locator('.cell', { has: day(page, on) }).locator('.more'),
  ).toHaveText('+2');
  await expect(day(page, on)).toHaveAccessibleName(/5 prévu/);
  await expect(beside(page).locator('ga-calendar-item')).toHaveCount(5);
  await expectNoSideScroll(page);
  await expectAccessible(page);
  for (const view of ['Semaine', 'Liste']) {
    await page.getByRole('radio', { name: view }).click();
    await expect(page.locator(`.calendar[data-view]`)).toBeVisible();
    await expectNoSideScroll(page);
  }
});

test('goes round by keyboard, the arrows mirrored in Arabic', async ({
  page,
}) => {
  await calendar(page, 'ar');
  const today = page.locator('[data-day][aria-current=date]');
  await today.focus();
  const start = await today.getAttribute('data-day');
  const next = new Date(Date.parse(`${start}T00:00:00Z`) + 86_400_000)
    .toISOString()
    .slice(0, 10);
  await page.keyboard.press('ArrowLeft');
  await expect(day(page, next)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(new RegExp(`day=${next}`));
  await page.keyboard.press('PageDown');
  await expect(page.locator('[data-day]:focus')).not.toHaveAttribute(
    'data-day',
    next,
  );
  await expectNoSideScroll(page);
});

test('drags a bar to another day, and asks first', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'a finger taps; the bars are for the mouse');
  await calendar(page);
  const film = page.locator('.week .bar[data-tone=accent]').last();
  const from = await film.getAttribute('data-from');
  // Another day still to come, in the weeks on screen.
  const to = dayFromNow(1);
  test.skip(from === to, 'it is there already');
  await film.dragTo(day(page, to), { targetPosition: { x: 60, y: 110 } });
  await expect(sheet(page).getByLabel('Nouveau jour')).toHaveValue(to);
  await sheet(page).getByRole('button', { name: 'Annuler' }).click();
  await expect(sheet(page)).toHaveCount(0);
  await expect(page.locator(`.bar[data-from="${from}"]`).first()).toBeVisible();
});

test('works for a small phone, in the dark, without motion', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await calendar(page);
  await expectNoSideScroll(page);
  await expectAccessible(page);
  await page.goto(`${OPS}/calendar?open=visit`);
  await expect(sheet(page)).toBeVisible();
  // The way out stays in sight, however long the form.
  await expect(
    sheet(page).getByRole('button', { name: 'Enregistrer la réservation' }),
  ).toBeInViewport();
  await expectNoSideScroll(page);
  await expectAccessible(page);
});

test('Today shows what comes next, a tap from it', async ({ page }) => {
  await page.goto(`${OPS}/today`);
  const soon = page.locator('ga-visitors-today');
  await expect(soon.locator('a.item').first()).toBeVisible();
  await soon.locator('a.item').first().click();
  await expect(page).toHaveURL(/\/calendar\?.*open=/);
  await expect(sheet(page)).toBeVisible();
});
