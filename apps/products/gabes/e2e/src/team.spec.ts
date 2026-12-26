import { resolve } from 'node:path';
import { workspaceRoot } from '@nx/devkit';
import { expect, type Page, test } from '@playwright/test';
import { encode } from 'uqr';
import {
  dayFromNow,
  expectAccessible,
  expectNoSideScroll,
  OPS,
  watchErrors,
} from './support';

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
  // `count()` doesn't wait: right after a page loads, the menu may not be
  // drawn yet, and a desktop would look for the phone's "Menu" button.
  await expect(
    page.getByRole('navigation', { name: 'Menu principal' }),
  ).toBeVisible();
  const link = page.locator(`a[href="${path}"]:visible`).first();
  if (!(await link.count())) {
    // A phone's bottom bar has the four areas; the visitors' pages (website,
    // requests, cinema, gate) are tiles on theirs.
    await page
      .getByRole('navigation', { name: 'Menu principal' })
      .getByRole('link', { name: 'Visiteurs' })
      .click();
    await expect(page).toHaveURL(/\/visitors$/);
  }
  await page.locator(`a[href="${path}"]:visible`).first().click();
  // The test server compresses each file on its first request: the
  // website page's code is the largest, so give it time.
  await expect(page).toHaveURL(new RegExp(`${path}(\\?|$)`), {
    timeout: 20_000,
  });
}

/**
 * Plans a movie night on "Soirées cinéma"; `onSite` ticks the box. The
 * film's own page opens; this goes back to the list.
 */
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
  await page.getByLabel('Capacité', { exact: true }).fill('60');
  await page
    .getByLabel('Référence de la licence de projection', { exact: true })
    .fill(licence);
  const box = page.getByRole('switch', { name: 'Mettre sur le site' });
  await expect(box).toHaveAttribute('aria-checked', 'true');
  if (!onSite) await box.click();
  await page.getByRole('button', { name: 'Enregistrer la soirée' }).click();
  await expect(
    page.getByRole('heading', { name: film, level: 1 }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Soirées cinéma' }).last().click();
  await expect(
    page.getByRole('heading', { name: 'Soirées cinéma', level: 1 }),
  ).toBeVisible();
}

/** A film's own page, from its card on the list, its website part open. */
async function openFilm(page: Page, film: string) {
  await card(page, film).getByRole('link', { name: 'Ouvrir ce film' }).click();
  await expect(
    page.getByRole('heading', { name: film, level: 1 }),
  ).toBeVisible();
  await page.getByRole('button', { name: /^Ce que voient/ }).click();
  return page.getByRole('switch', { name: 'Sur le site, réservation ouverte' });
}

function card(page: Page, film: string) {
  return page.locator('li.card').filter({
    has: page.getByRole('heading', { name: film, exact: true }),
  });
}

/** A tab of the Website page, its part opened first (ADR-0052). */
async function websiteTab(page: Page, part: string, tab: string) {
  await page
    .locator('.parts')
    .getByRole('radio', { name: new RegExp(`^${part}`) })
    .click();
  await page.getByRole('tab', { name: new RegExp(`^${tab}`) }).click();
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
      await expect(
        card(page, film).getByText('Sur le site', { exact: true }),
      ).toBeVisible();
    }
    await expect(
      card(page, 'E2E Brouillon').getByText('Pas sur le site'),
    ).toBeVisible();
    await expectNoSideScroll(page);

    // The website page's Cinema tab lists the same nights, and leads to them.
    await openPage(page, '/website');
    await websiteTab(page, 'Cinéma', 'Places et films');
    const night = (film: string) =>
      page.locator('.nights li').filter({ hasText: film });
    for (const film of [
      'E2E Les Palmiers',
      'E2E Nuit du désert',
      'E2E Le Phare',
    ]) {
      await expect(night(film).locator('.tag')).toHaveText('Sur le site');
    }
    await expect(night('E2E Brouillon').locator('.tag')).toHaveText(
      'Pas sur le site',
    );
    await night('E2E Brouillon').getByRole('link').click();

    // What is left says it, and leads to the switch, which saves at once.
    await page
      .locator('.ready')
      .getByRole('button', { name: 'Sur le site' })
      .click();
    const sw = page.getByRole('switch', {
      name: 'Sur le site, réservation ouverte',
    });
    await expect(sw).toHaveAttribute('aria-checked', 'false');
    await sw.click();
    await expect(
      page.getByText('« E2E Brouillon » est maintenant sur le site.'),
    ).toBeVisible();
    await expect(sw).toHaveAttribute('aria-checked', 'true');
    await expectNoSideScroll(page);
    await expectAccessible(page);

    // And the list agrees.
    await openPage(page, '/screenings');
    await expect(
      card(page, 'E2E Brouillon').getByText('Sur le site', { exact: true }),
    ).toBeVisible();
  });

  test('a film taken off the website says so in both places', async ({
    page,
  }) => {
    await page.goto(`${OPS}/screenings`);
    await planNight(page, 'E2E Retiré', 4, true);
    const sw = await openFilm(page, 'E2E Retiré');
    await expect(sw).toHaveAttribute('aria-checked', 'true');
    await sw.click();
    await expect(
      page.getByText('« E2E Retiré » n’est plus sur le site.'),
    ).toBeVisible();
    await openPage(page, '/screenings');
    await expect(
      card(page, 'E2E Retiré').getByText('Pas sur le site'),
    ).toBeVisible();
  });

  test('what was typed about a film is not lost by leaving', async ({
    page,
  }) => {
    await page.goto(`${OPS}/screenings`);
    await planNight(page, 'E2E Histoire', 5, true);
    await openFilm(page, 'E2E Histoire');
    const story = page.locator('ga-loc-field textarea').first();
    await story.fill('Une nuit dans les dunes.');
    await page
      .getByRole('navigation', { name: 'Menu principal' })
      .getByRole('link', { name: 'Aujourd’hui' })
      .click();
    const ask = page.getByRole('dialog', {
      name: 'Enregistrer avant de quitter ?',
    });
    await expect(ask).toBeVisible();
    await expectAccessible(page);
    await ask.getByRole('button', { name: 'Enregistrer et quitter' }).click();
    await expect(page).toHaveURL(/\/today$/);
    // Found again by its name.
    await page.keyboard.press('Control+k');
    await page.locator('#quick-search').fill('histoire');
    await page.keyboard.press('Enter');
    await expect(
      page.getByRole('heading', { name: 'E2E Histoire', level: 1 }),
    ).toBeVisible();
    await expect(
      page.locator('.ready li.is-done').filter({ hasText: 'Histoire' }),
    ).toBeVisible();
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

test.describe('the movie ticket and its payment', () => {
  test.beforeEach(async ({ page }) => {
    // Printing opens the browser's dialog: here it only has to be asked.
    await page.addInitScript(() => {
      window.print = () => {
        (window as unknown as { printed: number }).printed =
          ((window as unknown as { printed?: number }).printed ?? 0) + 1;
      };
    });
  });

  test('the owner designs the ticket, and the chair tickets print with it', async ({
    page,
  }) => {
    await page.goto(`${OPS}/website`);
    await websiteTab(page, 'Cinéma', 'Billets');
    const preview = page.locator('.the-ticket .ticket');
    await expect(preview).toHaveAttribute('data-size', 'a6');
    await expectNoSideScroll(page);

    // The ready-made designs and the colours are folded away at first.
    await page.getByRole('button', { name: 'Partir de', exact: true }).click();
    await page.locator('.preset[data-preset="night"]').click();
    await page.getByRole('button', { name: 'Couleurs', exact: true }).click();
    await expect(preview).toHaveAttribute('data-font', 'display');
    // Text the same colour as the paper can't be read: it is said, and
    // the site won't publish it.
    const ink = page.locator('.color[data-color="ink"] input.hex');
    await ink.fill('#141a33');
    await ink.press('Enter');
    await expect(page.locator('.problems')).toContainText('se lit mal');
    await ink.fill('#f7efe0');
    await ink.press('Enter');
    await expect(page.locator('.problems')).toHaveCount(0);

    // The film's block off: the preview drops it.
    await page.locator('.block[data-field="film"] .show input').uncheck();
    await expect(preview.locator('[data-field="film"]')).toHaveCount(0);
    await page.locator('.block[data-field="film"] .show input').check();
    // Saved as a draft: the park's printer uses it before it is published.
    await page
      .getByRole('button', { name: 'Enregistrer le brouillon' })
      .click();
    await expect(page.getByText('Brouillon enregistré.')).toBeVisible();

    // The chair tickets printed at the park use the same design.
    await openPage(page, '/requests');
    await page.getByRole('tab', { name: 'Billets cinéma' }).click();
    await page
      .getByRole('button', { name: 'Imprimer les billets par chaise' })
      .first()
      .click();
    await page.getByRole('button', { name: 'Rangée A' }).click();
    // A row of chairs wider than a phone scrolls on its own: the page
    // doesn't (it once did, and the phone's zoom sent taps to the chairs).
    await expectNoSideScroll(page);
    await page.getByRole('button', { name: /^Imprimer \d+ billets$/ }).click();
    const sheet = page.locator('.sheet gs-ticket .ticket');
    await expect(sheet.first()).toBeVisible();
    await expect(sheet.first()).toHaveAttribute('data-font', 'display');
    await expect(sheet.first().locator('[data-field="qr"] svg')).toBeVisible();
    // Each detail says what it is; the time is on the 24-hour clock.
    await expect(sheet.first().locator('[data-field="when"] .lbl')).toHaveText(
      'Séance',
    );
    await expect(sheet.first().locator('[data-field="when"] .tail')).toHaveText(
      /· \d\d:\d\d$/,
    );
    await expect
      .poll(() =>
        page.evaluate(
          () => (window as unknown as { printed?: number }).printed ?? 0,
        ),
      )
      .toBeGreaterThan(0);
  });

  test('Save and Publish stay in reach under the header, and what sticks stays under them', async ({
    page,
  }) => {
    /** How far below the thing above it something starts: 0 or more. */
    const gap = (above: string, below: string) =>
      page.evaluate(
        ([a, b]) => {
          const bottom = document.querySelector(a)?.getBoundingClientRect();
          const top = document.querySelector(b)?.getBoundingClientRect();
          return bottom && top ? Math.round(top.top - bottom.bottom) : -999;
        },
        [above, below],
      );
    await page.goto(`${OPS}/website`);
    await websiteTab(page, 'Contenu', 'Textes');
    const title = page
      .locator('[data-group="top"] ga-loc-field')
      .nth(2)
      .locator('input, textarea')
      .first();
    await title.fill('Une journée dans l’oasis');
    await page.evaluate(() => window.scrollTo(0, 500));
    await expect
      .poll(() => gap('header', '.savebar'), {
        message: 'the bar behind the header',
      })
      .toBeGreaterThanOrEqual(0);
    // Clicked where it is: a click that had to scroll first would hide it.
    const down = await page.evaluate(() => window.scrollY);
    expect(down).toBeGreaterThan(300);
    await page
      .getByRole('button', { name: 'Enregistrer le brouillon' })
      .click();
    await expect(page.getByText('Brouillon enregistré.')).toBeVisible();
    expect(await page.evaluate(() => window.scrollY)).toBe(down);

    // A wide screen keeps a preview beside the settings, under the bar,
    // however tall the bar gets while something isn't saved.
    if ((page.viewportSize()?.width ?? 0) < 960) return;
    await title.fill('Une journée');
    for (const [tab, preview] of [
      ['Mise en page et photos', '.sketch-box'],
      ['Billets', 'aside.preview'],
    ] as const) {
      await websiteTab(page, tab === 'Billets' ? 'Cinéma' : 'Apparence', tab);
      await page.locator(preview).evaluate((e) => {
        window.scrollTo(0, window.scrollY + e.getBoundingClientRect().top + 80);
      });
      await expect
        .poll(() => gap('.savebar', preview), {
          message: `${preview} behind the bar`,
        })
        .toBeGreaterThanOrEqual(0);
    }
  });

  test('what stops a publish is shown in its box, glowing (ADR-0047)', async ({
    page,
  }) => {
    await page.goto(`${OPS}/website`);
    await websiteTab(page, 'Contenu', 'Portes ouvertes et nouveautés');
    const on = page.getByRole('switch', {
      name: 'La journée portes ouvertes est active',
    });
    if ((await on.getAttribute('aria-checked')) !== 'true') await on.click();
    await page.locator('#od-day').fill('');
    await page.locator('#od-from').fill('18:00');
    await page.locator('#od-to').fill('17:00');
    await page.locator('#od-to').blur();
    // Somewhere else on the page: the boxes are out of sight.
    await websiteTab(page, 'Contenu', 'Textes');
    await expect(page.locator('#od-day')).toHaveCount(0);

    const list = page.locator('#site-problems');
    await expect(list).toContainText('Journée portes ouvertes · Date');
    await expect(list).toContainText('Choisissez la date.');
    await page.getByRole('button', { name: 'À corriger (2)' }).click();
    const day = page.locator('#od-day');
    await expect(day).toBeFocused();
    await expect(day).toHaveClass(/ah-fix-on/);
    await expect(page.locator('.ah-fix-note')).toHaveText(
      'Choisissez la date.',
    );
    await expectNoSideScroll(page);

    // Fixed: the glow goes, and the list has one line left, to the times.
    await day.fill(dayFromNow(9));
    await expect(day).not.toHaveClass(/ah-fix-on/);
    await expect(list.locator('.ah-fix-list__item')).toHaveCount(1);
    await list.getByRole('button', { name: /Me montrer/ }).click();
    await expect(page.locator('#od-to')).toBeFocused();
    await expect(page.locator('.ah-fix-note')).toContainText(
      'la fin doit venir après le début',
    );
  });

  test('a night gives six hours to pay, and the team marks a booking paid', async ({
    page,
  }) => {
    await page.goto(`${OPS}/screenings`);
    await planNight(page, 'E2E Délai', 3, true);
    await openFilm(page, 'E2E Délai');
    await page.getByRole('combobox', { name: 'Délai pour payer' }).click();
    await page.getByRole('option', { name: '6 h' }).click();
    await page
      .getByRole('button', { name: 'Enregistrer cette soirée' })
      .click();
    await expect(page.getByText('Soirée enregistrée')).toBeVisible();

    await openPage(page, '/requests');
    await page.getByRole('tab', { name: 'Billets cinéma' }).click();
    // Their film isn't in the demo's list: it is under the past ones.
    await page.getByText(/^Films passés/).click();
    const booking = page
      .locator('li.ticket')
      .filter({ hasText: 'Famille Ben Salah' });
    await expect(booking.locator('.pay')).toContainText('À payer avant');
    await expect(
      booking.getByRole('link', { name: 'Rappeler sur WhatsApp' }),
    ).toHaveAttribute('href', /^https:\/\/wa\.me\//);
    await booking.getByRole('button', { name: 'Marquer payé' }).click();
    await expect(booking.locator('.pay')).toContainText('Payé');
    await expect(
      booking.getByRole('button', { name: 'Marquer non payé' }),
    ).toBeVisible();
    await expectNoSideScroll(page);
  });
});

test.describe('the course station badges', () => {
  test('makes the whole set, every badge drawn, on any screen', async ({
    page,
  }) => {
    await page.goto(`${OPS}/site/signs`);
    await page.getByRole('link', { name: /Pastilles des ateliers/ }).click();
    await expect(page).toHaveURL(/\/site\/signs\/sets\/course$/);
    const badges = page.locator('li.station');
    await expect(badges).toHaveCount(11);
    await expectNoSideScroll(page);
    // Each badge is a picture the browser can draw (a broken drawing would
    // leave an empty frame, and the PDF would fail).
    const drawn = await page.locator('li.station img').evaluateAll((imgs) =>
      Promise.all(
        (imgs as HTMLImageElement[]).map((img) =>
          img.decode().then(
            () => img.naturalWidth > 0,
            () => false,
          ),
        ),
      ),
    );
    expect(drawn).toEqual(Array(11).fill(true));

    // A new station takes the next number.
    await page
      .getByRole('button', { name: '+ Ajouter un atelier numéroté' })
      .click();
    await expect(badges).toHaveCount(12);
    await expect(badges.last().locator('h3')).toHaveText('Atelier 11');
    await expect(badges.last().locator('img')).toHaveAttribute(
      'alt',
      /^Atelier 11 : Pont de planches\./,
    );
  });
});

test.describe('movie tickets at the gate (ADR-0045)', () => {
  test('a paid ticket comes in once, an unpaid one after paying', async ({
    page,
  }) => {
    await page.goto(`${OPS}/screenings`);
    await openPage(page, '/gate');
    const tonight = page.locator('li.card').filter({ hasText: 'Ce soir' });
    await expect(tonight).toContainText('3 billets');
    await tonight.getByRole('link', { name: 'Ouvrir l’entrée' }).click();
    await expect(page).toHaveURL(/\/gate\/demo-screening-1$/);

    const code = page.getByLabel('Ou tapez le code');
    const verdict = page.locator('[data-test="verdict"]');
    await code.fill('demg 7tq2');
    await page.getByRole('button', { name: 'Vérifier' }).click();
    await expect(verdict).toContainText('Billet valable');
    await expect(verdict).toContainText('Démo · Famille Gharbi · 2 entrés');
    await expectNoSideScroll(page);
    await expectAccessible(page);

    // The same ticket again: already in.
    await code.fill('DEMG7TQ2');
    await page.getByRole('button', { name: 'Vérifier' }).click();
    await expect(verdict).toContainText('Déjà utilisé à');
    await expect(verdict).toContainText('Entré sur ce téléphone.');

    // Not paid yet: what to collect first.
    await code.fill('DEMG4WP8');
    await page.getByRole('button', { name: 'Vérifier' }).click();
    await expect(verdict).toContainText('À encaisser');
    await expectAccessible(page);
    await page
      .getByRole('button', { name: 'Encaissé, faire entrer 1' })
      .click();
    await expect(verdict).toContainText('Billet valable');
    await expect(page.locator('.count').first()).toContainText('3 / 3');

    await code.fill('DEMG9KX3');
    await page.getByRole('button', { name: 'Vérifier' }).click();
    await expect(verdict).toContainText('Billet annulé');
  });
});

/**
 * A camera that films a ticket's QR code, and no reader of the browser's
 * own, as on an iPhone: the gate must read the frames with jsQR.
 */
function fakeCamera(qr: boolean[][]): void {
  Object.defineProperty(window, 'BarcodeDetector', { value: undefined });
  if (!navigator.mediaDevices) {
    Object.defineProperty(navigator, 'mediaDevices', { value: {} });
  }
  navigator.mediaDevices.getUserMedia = async () => {
    const scale = 8;
    const quiet = 4;
    const size = (qr.length + quiet * 2) * scale;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
    const draw = () => {
      ctx.fillStyle = 'white';
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = 'black';
      qr.forEach((row, y) =>
        row.forEach((dark, x) => {
          if (dark) {
            ctx.fillRect(
              (x + quiet) * scale,
              (y + quiet) * scale,
              scale,
              scale,
            );
          }
        }),
      );
    };
    draw();
    // A canvas stream sends a frame when the canvas is drawn.
    setInterval(draw, 100);
    return canvas.captureStream(10);
  };
}

test.describe('movie tickets scanned with the camera (ADR-0045)', () => {
  test('a phone with no QR reader of its own scans with jsQR', async ({
    page,
  }) => {
    const ticket = 'https://gabes-adventure.example/fr/billet?code=DEMG7TQ2';
    await page.addInitScript(fakeCamera, encode(ticket, { border: 0 }).data);
    await page.goto(`${OPS}/gate/demo-screening-1`);
    await page.getByRole('button', { name: 'Scanner un billet' }).click();
    await expect(page.locator('video')).toBeVisible();
    const verdict = page.locator('[data-test="verdict"]');
    await expect(verdict).toContainText('Billet valable', { timeout: 15_000 });
    await expect(verdict).toContainText('Démo · Famille Gharbi · 2 entrés');
    // Still in front of the camera: read once, not let in twice.
    await page.waitForTimeout(1_000);
    await expect(verdict).toContainText('Billet valable');
    await page.getByRole('button', { name: 'Arrêter la caméra' }).click();
    await expect(page.locator('video')).toHaveCount(0);
  });
});

test.describe('the how-to videos in the app', () => {
  // The deploy puts the real files in (tools/gabes-demo-videos/host.mjs), and
  // this browser has no H.264: a short film of the tour stands in for them.
  const film = resolve(
    workspaceRoot,
    'apps/products/gabes/ops/public/videos/tour/en/basics.webm',
  );

  test('one plays from the help of the page it shows', async ({ page }) => {
    await page.route('**/videos/howto/fr/05-movie-night.mp4', (route) =>
      route.fulfill({ path: film, contentType: 'video/webm' }),
    );
    await page.goto(`${OPS}/screenings`);
    await page.locator('[data-tour="shell-help"]').click();
    await page
      .locator('ga-page-help')
      .getByRole('link', { name: 'Préparer une soirée cinéma' })
      .click();
    await expect(page).toHaveURL(/\/guides\/howto\/movie-night$/);
    await page.getByRole('button', { name: /^Lire/ }).click();
    const video = page.locator('ga-watch-screen video');
    await expect(video).toBeVisible();
    // Played from memory: the security policy lets it, and it can be skipped
    // through although the hosting doesn't serve parts of a file.
    await expect
      .poll(() => video.evaluate((v: HTMLVideoElement) => v.seekable.length))
      .toBeGreaterThan(0);
    await expectNoSideScroll(page);
    await expectAccessible(page);
  });

  test('a video that isn’t there can be read instead', async ({ page }) => {
    // For a file it doesn't have, the hosting sends the app's page.
    await page.route('**/videos/howto/fr/*.mp4', (route) =>
      route.fulfill({ body: '<!doctype html>', contentType: 'text/html' }),
    );
    await page.goto(`${OPS}/guides/howto/camping`);
    await page.getByRole('button', { name: /^Lire/ }).click();
    await expect(page.getByRole('alert')).toContainText('Réessayer');
    await expect(page.locator('.said li').first()).toBeVisible();
    await expectAccessible(page);
  });
});

test.describe('the team app on every screen', () => {
  for (const path of [
    '/today',
    '/screenings',
    '/website',
    '/website?tab=tickets',
    '/site/signs/sets/course',
    '/requests',
    '/gate',
    '/gate/demo-screening-1',
    '/team',
  ]) {
    test(`${path} fits the screen`, async ({ page }) => {
      await page.goto(`${OPS}${path}`);
      await expect(page.locator('h1').first()).toBeVisible();
      await expectNoSideScroll(page);
    });
  }
});
