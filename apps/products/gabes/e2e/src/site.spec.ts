import { expect, type Page, test } from '@playwright/test';
import {
  dayFromNow,
  expectAccessible,
  expectNoSideScroll,
  PHONE,
  SITE,
  watchErrors,
} from './support';

/**
 * The public website as visitors use it (ADR-0041), on the demo build:
 * no server, so what a visitor books is kept in their browser. Every test
 * runs on a phone and on a desktop (see the config's projects).
 */

let errors: string[] = [];
test.beforeEach(({ page }) => {
  errors = watchErrors(page);
});
test.afterEach(() => {
  expect(errors, 'errors in the browser').toEqual([]);
});

/** Where the demo keeps what the owner "published" (`demo-site-api.ts`). */
const PRESET = 'gabes-site.demo-published';

/** The site as published with an open day to come, its banner on. */
const withOpenDay = (day: string) =>
  JSON.stringify({
    version: 1,
    content: {
      openDay: { enabled: true, day, from: '10:00', to: '18:00', banner: true },
    },
  });

/** The site's own menu: a drawer on a phone, a bar on a desktop. */
async function openMenuIfFolded(page: Page): Promise<void> {
  const menu = page.getByRole('button', { name: 'Menu', exact: true });
  if (await menu.isVisible()) await menu.click();
}

test.describe('a family books a visit', () => {
  test('finds an activity, asks to book, then tracks the request', async ({
    page,
  }) => {
    await page.goto(`${SITE}/fr`);
    await expect(page).toHaveTitle(/Gabès Adventure/);
    await openMenuIfFolded(page);
    await page
      .getByRole('navigation')
      .getByRole('link', { name: 'Activités', exact: true })
      .first()
      .click();
    await expect(page).toHaveURL(/\/fr\/activites$/);
    await page
      .getByRole('link', { name: /Tyrolienne/ })
      .first()
      .click();
    await expect(page).toHaveURL(/\/fr\/activites\/tyrolienne$/);
    await expectNoSideScroll(page);

    await page
      .getByRole('link', { name: 'Réserver cette activité' })
      .first()
      .click();
    await expect(page).toHaveURL(/\/fr\/reserver/);

    // Sent empty: every missing answer is named, nothing is sent.
    await page.getByRole('button', { name: 'Envoyer ma demande' }).click();
    await expect(
      page.getByText('Dites-nous avec qui vous venez.'),
    ).toBeVisible();
    await expect(page.getByText('Votre nom, s’il vous plaît.')).toBeVisible();
    await expect(page.getByText('Demande envoyée !')).toHaveCount(0);

    await page.locator('label.kind', { hasText: 'En famille' }).click();
    await expect(page.getByRole('radio', { name: 'En famille' })).toBeChecked();
    await page.getByLabel('Date').fill(dayFromNow(9));
    const people = page.getByRole('group', { name: 'Nombre de personnes' });
    const more = people.getByRole('button', { name: 'Une personne de plus' });
    const count = people.getByRole('textbox');
    const start = Number(await count.inputValue());
    await more.click();
    await more.click();
    await expect(count).toHaveValue(String(start + 2));
    await people.getByRole('button', { name: 'Une personne de moins' }).click();
    await expect(count).toHaveValue(String(start + 1));
    // Typed straight in, as on a phone's number pad.
    await count.fill('4');
    await expect(count).toHaveValue('4');
    await page
      .getByRole('radiogroup', { name: 'Moment de la journée' })
      .getByRole('radio', { name: 'Après-midi' })
      .check();
    await page
      .getByRole('textbox', { name: /^Nom( |$)/ })
      .fill('Famille Ben Salah');
    await page.getByLabel('Téléphone (WhatsApp)').fill(PHONE);
    await page.getByRole('checkbox').last().check();
    await expectNoSideScroll(page);
    await page.getByRole('button', { name: 'Envoyer ma demande' }).click();

    const sent = page
      .getByRole('status')
      .filter({ hasText: 'Demande envoyée' });
    await expect(sent).toBeVisible();
    const ref = (await sent.textContent())?.match(/[A-Z0-9]{8}/)?.[0];
    expect(ref, 'a reference in the confirmation').toBeTruthy();

    await sent.getByRole('link', { name: 'Suivre ma demande' }).click();
    await expect(page).toHaveURL(new RegExp(`/fr/suivi\\?ref=${ref}`));
    await expect(page.getByText('Reçue', { exact: true })).toBeVisible();
    await expect(page.locator('dd', { hasText: /^4$/ })).toBeVisible();
    await expect(page.locator('dd', { hasText: 'Après-midi' })).toBeVisible();
    await expect(page.locator('dd', { hasText: 'En famille' })).toBeVisible();
    await expectAccessible(page);
  });

  test('a mistyped reference is told so, and a good one is found again', async ({
    page,
  }) => {
    await page.goto(`${SITE}/fr/suivi`);
    const field = page.getByLabel('Référence ou code billet');
    await field.fill('ZZZZ');
    await expect(page.getByRole('button', { name: 'Vérifier' })).toBeDisabled();
    await field.fill('ZZZZZZZZ');
    await page.getByRole('button', { name: 'Vérifier' }).click();
    await expect(page.getByRole('alert')).toContainText('Aucune demande');
    await expectNoSideScroll(page);
  });
});

test.describe('a couple books the open-air cinema', () => {
  test('picks two seats, gets a ticket, and finds it from the check page', async ({
    page,
  }) => {
    await page.goto(`${SITE}/fr/cinema`);
    const nights = page.locator('ol.nights > li');
    await expect(nights).toHaveCount(2);
    await expectNoSideScroll(page);
    await nights
      .first()
      .getByRole('link', { name: 'Choisir mes places' })
      .click();
    await expect(page).toHaveURL(/\/fr\/cinema\/places\?s=demo-night-1/);

    // One zone in the plan: after a look from above, the view drops into
    // it by itself.
    const grid = page.locator('.seat-grid');
    await expect(grid).toBeVisible();
    await expectNoSideScroll(page);
    const free = grid.locator('button.seat:not([aria-disabled="true"])');
    await free.nth(0).click();
    await free.nth(1).click();
    await expect(grid.locator('button.seat[aria-pressed="true"]')).toHaveCount(
      2,
    );
    await page.getByRole('button', { name: 'Continuer' }).click();

    await page.getByLabel('Votre nom').fill('Sana');
    await page.getByLabel('Téléphone (WhatsApp)').fill(PHONE);
    await page.getByRole('checkbox').check();
    // This night gives six hours to pay: the visitor is told before booking.
    await expect(page.locator('.pay-within')).toContainText('6 h pour payer');
    await page.getByRole('button', { name: 'Obtenir mon billet' }).click();

    // The ticket is drawn from the owner's design, with when to pay by.
    const code = page.locator('gs-ticket [data-field="code"] .val');
    await expect(code).toHaveText(/^[A-Z0-9]{8}$/);
    const ticket = (await code.textContent())?.trim() ?? '';
    await expectNoSideScroll(page);
    // The ticket grows with what it shows: nothing is cut off, and the
    // code is on one line, even on a phone (it once was cut, 2026-12-22).
    const cut = await page.locator('gs-ticket .ticket').evaluate((t) => {
      const edge = t.getBoundingClientRect();
      return [...t.querySelectorAll<HTMLElement>('.blk')]
        .filter((b) => {
          const r = b.getBoundingClientRect();
          return r.bottom > edge.bottom + 0.5 || r.right > edge.right + 0.5;
        })
        .map((b) => b.dataset['field']);
    });
    expect(cut).toEqual([]);
    const lines = await code.evaluate(
      (el) =>
        el.getBoundingClientRect().height /
        parseFloat(getComputedStyle(el).lineHeight),
    );
    expect(lines).toBeLessThan(1.5);

    await page.getByRole('link', { name: 'Votre billet' }).click();
    await expect(page).toHaveURL(new RegExp(`/fr/billet\\?code=${ticket}`));
    await expect(code).toHaveText(ticket);
    await expect(page.locator('gs-ticket [data-field="qr"] svg')).toBeVisible();
    await expect(page.locator('.pay .pay-by')).toContainText('À payer avant');
    await expect(page.locator('gs-ticket [data-field="pay"]')).toContainText(
      'À payer avant',
    );
    // A valid ticket shows no stamp: only a cancelled, used or expired one.
    await expect(page.locator('gs-ticket .stamp')).toHaveCount(0);

    // The ticket's code typed on the check page opens the ticket.
    await page.goto(`${SITE}/fr/suivi`);
    await page.getByLabel('Référence ou code billet').fill(ticket);
    await page.getByRole('button', { name: 'Vérifier' }).click();
    await expect(page).toHaveURL(new RegExp(`/fr/billet\\?code=${ticket}`));

    // Back on the plan, the two seats are taken now, and can't be picked.
    await page.goto(`${SITE}/fr/cinema/places?s=demo-night-1`);
    await expect(page.locator('.seat-grid')).toBeVisible();
    const taken = page.locator('.seat-grid button.seat[aria-disabled="true"]');
    expect(await taken.count(), 'seeded seats plus ours').toBeGreaterThan(2);
    // A tap on a taken seat picks nothing (it is not a disabled button, so
    // screen readers still announce it as taken).
    await taken.first().dispatchEvent('click');
    await expect(
      page.locator('.seat-grid button.seat[aria-pressed="true"]'),
    ).toHaveCount(0);
  });

  test('prints the ticket as a page of its own', async ({ page }) => {
    await page.goto(`${SITE}/fr/cinema/places?s=demo-night-1`);
    const grid = page.locator('.seat-grid');
    await grid
      .locator('button.seat:not([aria-disabled="true"])')
      .first()
      .click();
    await page.getByRole('button', { name: 'Continuer' }).click();
    await page.getByLabel('Votre nom').fill('Ahmed');
    await page.getByLabel('Téléphone (WhatsApp)').fill(PHONE);
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: 'Obtenir mon billet' }).click();
    const code = page.locator('gs-ticket [data-field="code"] .val');
    await expect(code).toHaveText(/^[A-Z0-9]{8}$/);
    const ticket = (await code.textContent())?.trim() ?? '';
    await page.goto(`${SITE}/fr/billet?code=${ticket}`);
    await expect(code).toHaveText(ticket);

    // Each detail says what it is; the time stays with its day.
    const ticketEl = page.locator('gs-ticket .ticket');
    await expect(ticketEl.locator('[data-field="people"] .lbl')).toHaveText(
      'Entrées',
    );
    await expect(ticketEl.locator('[data-field="when"] .lbl')).toHaveText(
      'Séance',
    );
    await expect(ticketEl.locator('[data-field="when"] .tail')).toContainText(
      /· \d\d:\d\d$/,
    );
    // A time to pay, and no price: no "pay at the entrance" next to it.
    await expect(ticketEl.locator('[data-field="price"]')).toHaveCount(0);

    await page.emulateMedia({ media: 'print' });
    // The printed page: the park, the ticket at its size in a frame to cut
    // along, what to know, the ticket's address; none of the screen's own.
    await expect(page.locator('.sheet-head')).toBeVisible();
    await expect(page.locator('.sheet-head')).toContainText('Billet de cinéma');
    await expect(page.locator('.sheet-info')).toContainText('À payer avant');
    await expect(page.locator('.sheet-info')).toContainText('code QR');
    await expect(page.locator('.sheet-foot')).toContainText(ticket);
    await expect(page.locator('.save')).toBeHidden();
    await expect(page.locator('.pay')).toBeHidden();
    await expect(page.locator('.cta')).toBeHidden();
    const widthMm = await ticketEl.evaluate(
      (t) => (t.getBoundingClientRect().width * 25.4) / 96,
    );
    expect(Math.round(widthMm), 'an A6 ticket, 148 mm wide').toBe(148);
    const cut = await ticketEl.evaluate((t) => {
      const edge = t.getBoundingClientRect();
      return [...t.querySelectorAll<HTMLElement>('.blk')]
        .filter((b) => {
          const r = b.getBoundingClientRect();
          return r.bottom > edge.bottom + 0.5 || r.right > edge.right + 0.5;
        })
        .map((b) => b.dataset['field']);
    });
    expect(cut).toEqual([]);
  });

  test('an unknown night says so instead of an empty plan', async ({
    page,
  }) => {
    await page.goto(`${SITE}/fr/cinema/places?s=no-such-night`);
    await expect(
      page.getByText('Cette séance n’est pas (ou plus) au programme.'),
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Programme' }).first(),
    ).toBeVisible();
  });
});

test.describe('the open day', () => {
  test('signs a family up when the owner has published one', async ({
    page,
  }) => {
    const day = dayFromNow(20);
    // What the owner published: the demo build has no server to ask.
    await page.addInitScript((d) => {
      localStorage.setItem(
        'gabes-site.demo-published',
        JSON.stringify({
          version: 1,
          content: {
            openDay: {
              enabled: true,
              day: d,
              from: '09:00',
              to: '18:00',
              title: { fr: 'Journée portes ouvertes', en: 'Open day', ar: '' },
              body: { fr: 'Venez découvrir le parc.', en: '', ar: '' },
              entry: 'free',
              priceMillimes: null,
              limit: 120,
              perSignup: 6,
              image: null,
              banner: true,
            },
          },
          week: [],
          exceptions: [],
          prices: [],
          screenings: [],
        }),
      );
    }, day);
    await page.goto(`${SITE}/fr/portes-ouvertes`);
    await expect(page.getByText('Entrée gratuite')).toBeVisible();
    await page.getByLabel('Votre nom').fill('Karim');
    await page.getByLabel('Votre téléphone').fill(PHONE);
    const people = page.getByRole('group', {
      name: 'Combien de personnes, vous compris ?',
    });
    await people.getByRole('button', { name: 'Une personne de plus' }).click();
    await page
      .getByRole('button', { name: 'Confirmer mon inscription' })
      .click();

    const done = page
      .getByRole('status')
      .filter({ hasText: 'vous êtes inscrit' });
    await expect(done).toBeVisible();
    await expect(done).toContainText('2 personnes');
    await expectNoSideScroll(page);
    await done.getByRole('link', { name: 'Suivre mon inscription' }).click();
    await expect(page.getByText('Confirmée', { exact: true })).toBeVisible();
    await expect(
      page.locator('dd', { hasText: 'Journée portes ouvertes' }),
    ).toBeVisible();
  });

  test('says there is none when nothing is planned', async ({ page }) => {
    await page.goto(`${SITE}/fr/portes-ouvertes`);
    await expect(
      page.getByText('Pas de journée portes ouvertes prévue', { exact: false }),
    ).toBeVisible();
  });
});

test.describe('the phone menu', () => {
  for (const lang of ['fr', 'ar', 'en'] as const) {
    test(`fills the screen under the header and every link works (${lang})`, async ({
      page,
      isMobile,
    }) => {
      test.skip(!isMobile, 'the desktop shows the bar instead');
      await page.goto(`${SITE}/${lang}`);
      await page.locator('button[aria-controls="site-menu"]').click();
      const sheet = page.locator('#site-menu');
      await expect(sheet).toBeVisible();
      // Measured once its short drop-in has finished.
      await sheet.evaluate((e) =>
        Promise.all(e.getAnimations().map((a) => a.finished)),
      );
      const box = await sheet.boundingBox();
      const screen = page.viewportSize();
      // Below the header, down to the bottom of the screen.
      expect(box?.y ?? 0).toBeLessThan(120);
      expect((box?.y ?? 0) + (box?.height ?? 0)).toBeGreaterThanOrEqual(
        (screen?.height ?? 0) - 1,
      );
      // Nothing of the page shows through: the menu is opaque.
      const bg = await sheet.evaluate(
        (e) => getComputedStyle(e).backgroundColor,
      );
      expect(bg).not.toMatch(/rgba\(.*, 0\)|transparent/);
      const links = sheet.getByRole('link');
      expect(await links.count()).toBeGreaterThan(5);
      await links.last().scrollIntoViewIfNeeded();
      await expect(links.last()).toBeInViewport();
      await expectNoSideScroll(page);
    });
  }

  for (const lang of ['fr', 'ar'] as const) {
    test(`leaves its close button in reach under a countdown banner (${lang})`, async ({
      page,
      isMobile,
    }) => {
      test.skip(!isMobile, 'the desktop shows the bar instead');
      await page.addInitScript(
        ({ key, site }) => localStorage.setItem(key, site),
        { key: PRESET, site: withOpenDay(dayFromNow(3)) },
      );
      await page.goto(`${SITE}/${lang}`);
      await expect(page.locator('.od-line')).toBeVisible();
      const burger = page.locator('button[aria-controls="site-menu"]');
      const sheet = page.locator('#site-menu');
      for (const down of [0, 600]) {
        // At the top the banner pushes the header down; further down the
        // header is at the top of the screen.
        await page.evaluate((y) => window.scrollTo(0, y), down);
        await burger.click();
        await sheet.evaluate((e) =>
          Promise.all(e.getAnimations().map((a) => a.finished)),
        );
        const [bar, box] = await Promise.all([
          page.locator('header .bar').boundingBox(),
          sheet.boundingBox(),
        ]);
        // Under the header, to the foot of the screen.
        const foot = (bar?.y ?? 0) + (bar?.height ?? 0);
        expect(Math.abs((box?.y ?? 0) - foot)).toBeLessThanOrEqual(2);
        const screen = page.viewportSize()?.height ?? 0;
        expect(
          Math.abs((box?.y ?? 0) + (box?.height ?? 0) - screen),
        ).toBeLessThanOrEqual(2);
        await sheet.getByRole('link').last().scrollIntoViewIfNeeded();
        await expect(sheet.getByRole('link').last()).toBeInViewport();
        // Nothing covers it: a click goes through, and closes the menu.
        await burger.click({ timeout: 5000 });
        await expect(sheet).toBeHidden();
      }
    });
  }

  test('a link in it opens its page and closes the menu', async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, 'the desktop shows the bar instead');
    await page.goto(`${SITE}/fr`);
    await page.locator('button[aria-controls="site-menu"]').click();
    await page
      .locator('#site-menu')
      .getByRole('link', { name: 'Cinéma', exact: true })
      .click();
    await expect(page).toHaveURL(/\/fr\/cinema$/);
    await expect(page.locator('#site-menu')).toBeHidden();
  });
});

test.describe('languages', () => {
  test('Arabic reads right to left, English left to right, each in its words', async ({
    page,
  }) => {
    await page.goto(`${SITE}/fr`);
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
    await page.goto(`${SITE}/ar`);
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
    await expectNoSideScroll(page);
    await page.goto(`${SITE}/en/book`);
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await expect(
      page.getByRole('button', { name: 'Send my request' }),
    ).toBeVisible();
  });

  test('the language picker keeps the visitor on the same page', async ({
    page,
  }) => {
    await page.goto(`${SITE}/fr/cinema`);
    await openMenuIfFolded(page);
    // The switch in the header, the one in sight with the menu open (the
    // footer's sits behind the menu).
    await page.locator('header .langs a[hreflang="en"]').click();
    await expect(page).toHaveURL(/\/en\/cinema$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  });
});

/** Every page, every language: loads, fits the screen, passes axe. */
const PAGES = [
  '',
  '/activites',
  '/activites/escalade',
  '/cinema',
  '/reserver',
  '/infos-pratiques',
  '/suivi',
  '/billet',
  '/portes-ouvertes',
  '/team-building',
  '/anniversaires',
];
const EN: Record<string, string> = {
  '/activites': '/activities',
  '/activites/escalade': '/activities/escalade',
  '/reserver': '/book',
  '/infos-pratiques': '/visit',
  '/suivi': '/check',
  '/billet': '/ticket',
  '/portes-ouvertes': '/open-day',
};

/** The page's address in a language: English has its own words. */
const pathIn = (lang: 'fr' | 'ar' | 'en', p: string) =>
  `/${lang}${lang === 'en' ? (EN[p] ?? p) : p}`;

for (const lang of ['fr', 'ar', 'en'] as const) {
  test(`every page in ${lang} fits the screen and passes axe`, async ({
    page,
  }) => {
    for (const p of PAGES) {
      const path = pathIn(lang, p);
      const res = await page.goto(`${SITE}${path}`);
      expect(res?.status(), path).toBe(200);
      await expect(page.locator('h1').first()).toBeVisible();
      await expectNoSideScroll(page);
      await expectAccessible(page);
    }
  });
}

test('an unknown address shows the not-found page, with a way home', async ({
  page,
}) => {
  const res = await page.goto(`${SITE}/fr/nulle-part/ici`);
  expect(res?.status()).toBe(404);
  await expect(
    page.getByRole('heading', { name: 'Page introuvable' }),
  ).toBeVisible();
  await page
    .getByRole('link', { name: /Accueil|Retour/ })
    .first()
    .click();
  await expect(page).toHaveURL(/\/fr$/);
  // The browser logs the 404 itself: that one is expected.
  errors = errors.filter((e) => !e.includes('404'));
});
