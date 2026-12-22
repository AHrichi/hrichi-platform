import { expect, type Page, test } from '@playwright/test';
import { dayFromNow, expectNoSideScroll, OPS, watchErrors } from './support';

/**
 * The team app (Gabès Adventure ops) on its demo build: the made-up owner,
 * every permission, the park kept in memory. So each test moves between
 * pages with the app's own links: reloading would start a fresh park.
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

/** Goes to one of the app's pages through its own menu, as staff do. */
async function openPage(page: Page, path: string): Promise<void> {
  const link = page.locator(`a[href="${path}"]:visible`).first();
  if (!(await link.count())) {
    // A phone's bottom bar: four areas, then "Menu" for the park's pages
    // (website, requests, cinema, team).
    await page
      .getByRole('navigation', { name: 'Menu principal' })
      .getByRole('button', { name: 'Menu' })
      .click();
  }
  await page.locator(`a[href="${path}"]:visible`).first().click();
  // The test server compresses each file on its first request: the
  // website page's code is the largest, so give it time.
  await expect(page).toHaveURL(new RegExp(`${path}(\\?|$)`), {
    timeout: 20_000,
  });
}

/** Plans a movie night on "Soirées cinéma"; `onSite` ticks the box. */
async function planNight(
  page: Page,
  film: string,
  days: number,
  onSite: boolean,
  licence = 'VISA-2026-001',
): Promise<void> {
  await page.getByRole('button', { name: 'Prévoir une soirée cinéma' }).click();
  await page.getByRole('textbox', { name: 'Film', exact: true }).fill(film);
  await page.getByLabel('Début').fill(`${dayFromNow(days)}T20:30`);
  await page.getByLabel('Capacité').fill('60');
  await page.getByLabel('Référence de la licence de projection').fill(licence);
  const box = page.getByRole('switch', { name: 'Mettre sur le site' });
  await expect(box).toHaveAttribute('aria-checked', 'true');
  if (!onSite) await box.click();
  await page.getByRole('button', { name: 'Enregistrer la soirée' }).click();
  await expect(
    page.getByRole('status').filter({ hasText: film }),
  ).toBeVisible();
}

function card(page: Page, film: string) {
  return page.locator('li.card').filter({
    has: page.getByRole('heading', { name: film, exact: true }),
  });
}

test.describe('movie nights reach the website', () => {
  test('several films planned at once are all on the website', async ({
    page,
  }) => {
    await page.goto(`${OPS}/screenings`);
    await expect(
      page.getByRole('heading', { name: 'Soirées cinéma', level: 1 }),
    ).toBeVisible();

    await planNight(page, 'E2E Les Palmiers', 5, true);
    await planNight(page, 'E2E Nuit du désert', 6, true);
    await planNight(page, 'E2E Le Phare', 7, true);
    await planNight(page, 'E2E Brouillon', 8, false);

    for (const film of [
      'E2E Les Palmiers',
      'E2E Nuit du désert',
      'E2E Le Phare',
    ]) {
      await expect(card(page, film).getByText('Sur le site')).toBeVisible();
    }
    await expect(
      card(page, 'E2E Brouillon').getByText('Pas sur le site'),
    ).toBeVisible();
    await expectNoSideScroll(page);

    // The website page's Cinema tab shows the same nights, switched on.
    await openPage(page, '/website');
    await page.getByRole('tab', { name: 'Cinéma' }).click();
    for (const film of [
      'E2E Les Palmiers',
      'E2E Nuit du désert',
      'E2E Le Phare',
    ]) {
      await expect(
        page
          .getByRole('region', { name: film })
          .getByRole('switch', { name: 'Sur le site, réservation ouverte' }),
      ).toHaveAttribute('aria-checked', 'true');
    }
    const draft = page
      .getByRole('region', { name: 'E2E Brouillon' })
      .getByRole('switch', { name: 'Sur le site, réservation ouverte' });
    await expect(draft).toHaveAttribute('aria-checked', 'false');

    // The switch saves at once: no other button to find.
    await draft.click();
    await expect(
      page.getByText('« E2E Brouillon » est maintenant sur le site.'),
    ).toBeVisible();
    await expect(draft).toHaveAttribute('aria-checked', 'true');
    await expectNoSideScroll(page);

    // And the cinema page agrees.
    await openPage(page, '/screenings');
    await expect(
      card(page, 'E2E Brouillon').getByText('Sur le site', { exact: true }),
    ).toBeVisible();
  });

  test('a film taken off the website says so on both pages', async ({
    page,
  }) => {
    await page.goto(`${OPS}/screenings`);
    await planNight(page, 'E2E Retiré', 4, true);
    await openPage(page, '/website');
    await page.getByRole('tab', { name: 'Cinéma' }).click();
    const sw = page
      .getByRole('region', { name: 'E2E Retiré' })
      .getByRole('switch', { name: 'Sur le site, réservation ouverte' });
    await expect(sw).toHaveAttribute('aria-checked', 'true');
    await sw.click();
    await expect(
      page.getByText('« E2E Retiré » n’est plus sur le site.'),
    ).toBeVisible();

    await openPage(page, '/screenings');
    await expect(
      card(page, 'E2E Retiré').getByText('Pas sur le site'),
    ).toBeVisible();

    // Editing it keeps it off: the box starts as the website has it.
    await card(page, 'E2E Retiré')
      .getByRole('button', { name: /Modifier/ })
      .click();
    await expect(
      page.getByRole('switch', { name: 'Mettre sur le site' }),
    ).toHaveAttribute('aria-checked', 'false');
  });

  test('a film without a licence is refused at the door', async ({ page }) => {
    await page.goto(`${OPS}/screenings`);
    await planNight(page, 'E2E Sans licence', 0, true, '');
    const c = card(page, 'E2E Sans licence');
    await expect(
      c.getByText('Aucune licence de projection notée', { exact: false }),
    ).toBeVisible();
    await expect(c.getByRole('button', { name: /Entrée/ })).toHaveCount(0);
  });

  test('a new film with no title is not saved, and says why', async ({
    page,
  }) => {
    await page.goto(`${OPS}/screenings`);
    await page
      .getByRole('button', { name: 'Prévoir une soirée cinéma' })
      .click();
    await page.getByRole('button', { name: 'Enregistrer la soirée' }).click();
    await expect(page.getByRole('alert').first()).toBeVisible();
    await expect(
      page.getByRole('textbox', { name: 'Film', exact: true }),
    ).toHaveAttribute('aria-invalid', 'true');
  });
});

test.describe('the team app on every screen', () => {
  for (const path of [
    '/today',
    '/screenings',
    '/website',
    '/requests',
    '/team',
  ]) {
    test(`${path} fits the screen`, async ({ page }) => {
      await page.goto(`${OPS}${path}`);
      await expect(page.locator('h1').first()).toBeVisible();
      await expectNoSideScroll(page);
    });
  }
});
