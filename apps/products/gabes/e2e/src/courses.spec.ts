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
 * Courses on both apps (ADR-0056), on their demo builds: a visitor asks
 * for a date or for another one, alone or for a group, and the team adds a
 * kind of course, answers, says who came and prints the certificates.
 */

let errors: string[] = [];
test.beforeEach(({ page }) => {
  errors = watchErrors(page);
});
test.afterEach(() => {
  expect(errors, 'errors in the browser').toEqual([]);
});

/** The list of courses in each language, and its name in the menu. */
const LISTS = [
  { path: '/fr/formations', name: 'Formations' },
  { path: '/en/courses', name: 'Courses' },
  { path: '/ar/formations', name: 'الدورات' },
];

test.describe('a visitor asks for a course', () => {
  test('finds it in the menu, picks a date and follows the reference', async ({
    page,
  }) => {
    await page.goto(`${SITE}/fr/formations`);
    const cards = page.locator('main .cards > li');
    await expect(cards).toHaveCount(2);
    await expect(cards.first()).toContainText('Prochaine date');
    await expect(cards.first()).toContainText('40 DT par personne');
    // Nothing is said about a price or a date the owner didn't give.
    await expect(cards.nth(1)).toContainText('Prix sur demande');
    await expect(cards.nth(1)).toContainText('Date à convenir');

    await cards.first().getByRole('link').click();
    await expect(page).toHaveURL(/\/fr\/formations\?c=demo-premiers-secours$/);
    await expect(page.locator('h1')).toHaveText('Démo · Premiers secours');
    await expect(page.locator('.side')).toContainText(
      '350 DT pour un groupe, jusqu’à 12 personnes',
    );

    await page
      .getByRole('button', { name: 'Demander cette formation' })
      .click();
    const form = page.locator('gs-course-form form');
    await expect(form).toBeInViewport();
    // Sent empty: every missing answer is named.
    await form.getByRole('button', { name: 'Envoyer ma demande' }).click();
    for (const missing of [
      'Choisissez une date, ou « Une autre date ».',
      'Indiquez votre nom.',
      'Vérifiez le numéro : 8 chiffres en Tunisie.',
      'Cochez la case pour que nous puissions vous répondre.',
    ]) {
      await expect(form.getByText(missing)).toBeVisible();
    }
    await expectAccessible(page);

    // The full date can't be chosen; the first can.
    const dates = form.getByRole('radiogroup', { name: 'Les dates prévues' });
    await expect(dates.getByRole('radio')).toHaveCount(4);
    await expect(dates.getByRole('radio', { name: /Complet/ })).toBeDisabled();
    await dates.getByRole('radio', { name: /8 places/ }).check();
    await form.getByRole('button', { name: 'Une personne de plus' }).click();
    await expect(form.locator('.total')).toContainText('Total : 80 DT');
    await form.getByLabel('Votre nom').fill('Amira');
    await form.getByLabel('Votre téléphone (WhatsApp)').fill(PHONE);
    await form.getByLabel(/J’accepte/).check();
    await expectNoSideScroll(page);
    await expectAccessible(page);
    await form.getByRole('button', { name: 'Envoyer ma demande' }).click();

    const sent = page.locator('gs-course-form .sent');
    await expect(sent).toContainText('Demande envoyée !');
    await expect(sent).toContainText(
      '2 personnes pour « Démo · Premiers secours ».',
    );
    await expectAccessible(page);
    const ref = (await sent.locator('.ref').innerText()).trim();
    expect(ref).toMatch(/^[A-Z2-9]{8}$/);
    await sent.getByRole('link', { name: 'Suivre ma demande' }).click();
    await expect(page).toHaveURL(new RegExp(`/fr/suivi\\?ref=${ref}`));
    const result = page.locator('.result');
    await expect(result).toContainText('Reçue');
    await expect(result).toContainText('Démo · Premiers secours');
    await expect(result).toContainText('09:00');
  });

  test('a school asks for its own date, in Arabic', async ({ page }) => {
    await page.goto(`${SITE}/ar/formations?c=demo-premiers-secours`);
    await expect(page.locator('h1')).toHaveText('تجربة · الإسعافات الأولية');
    const form = page.locator('gs-course-form form');
    await form.getByRole('radio', { name: /موعد آخر/ }).check();
    await form.locator('input[name="day"]').fill(dayFromNow(30));
    await form.getByRole('radio', { name: 'صباحًا' }).check();
    await form.getByRole('radio', { name: 'لمجموعة' }).check();
    await form.getByLabel('المؤسسة أو المدرسة أو الجمعية').fill('مدرسة');
    await form.locator('input[name="people"]').fill('12');
    // One price for the group while it fits in one date, then each person's.
    await expect(form.locator('.total')).toContainText('350');
    await form.locator('input[name="people"]').fill('13');
    await expect(form.locator('.total')).toContainText('520');
    await form.locator('input[name="name"]').fill('منى');
    await form.locator('input[name="phone"]').fill(PHONE);
    await form.locator('input[name="consent"]').check();
    await expectNoSideScroll(page);
    await expectAccessible(page);
    await form.getByRole('button', { name: 'إرسال الطلب' }).click();
    const sent = page.locator('gs-course-form .sent');
    await expect(sent).toContainText('13 شخصًا');
    await sent.getByRole('link').click();
    const result = page.locator('.result');
    await expect(result).toContainText('اليوم المرغوب');
    await expect(result).toContainText('صباحًا');
  });

  test('asks for one with no date, and leaves the day open', async ({
    page,
  }) => {
    await page.goto(`${SITE}/en/courses?c=demo-travail-en-hauteur`);
    const form = page.locator('gs-course-form form');
    await expect(form).toContainText('No date is planned');
    await expect(form.locator('.total')).toContainText(
      'We tell you the price when we answer.',
    );
    await form.getByLabel('Your name').fill('Amira');
    await form.getByLabel('Your phone (WhatsApp)').fill(PHONE);
    await form.getByLabel(/I agree/).check();
    await form.getByRole('button', { name: 'Send my request' }).click();
    await page.getByRole('link', { name: 'Follow my request' }).click();
    const result = page.locator('.result');
    await expect(result).toContainText('Demo · Working at heights');
    await expect(result).toContainText('To agree');
  });

  test('is told when a course is gone, and keeps it in another language', async ({
    page,
  }) => {
    await page.goto(`${SITE}/fr/formations?c=ancienne`);
    await expect(page.getByRole('status')).toContainText(
      'Cette formation n’est plus proposée.',
    );
    await expect(page.locator('main .cards > li')).toHaveCount(2);

    await page.goto(`${SITE}/fr/formations?c=demo-premiers-secours`);
    await page.locator('.langs a[lang="en"]').click();
    await expect(page).toHaveURL(/\/en\/courses\?c=demo-premiers-secours$/);
    await expect(page.locator('h1')).toHaveText('Demo · First aid');
  });

  test('fits in the menu, on one line', async ({ page }) => {
    for (const { path, name } of LISTS) {
      for (const width of [1180, 1280]) {
        await page.setViewportSize({ width, height: 800 });
        await page.goto(`${SITE}${path}`);
        await expect(page.locator('footer')).toContainText(name);
        const nav = page.locator('header .nav a');
        await expect(nav).toHaveCount(5);
        for (const a of await nav.all()) {
          const box = await a.boundingBox();
          expect(box?.height, `${path} at ${width}`).toBeLessThan(50);
        }
        await expectNoSideScroll(page);
      }
    }
  });

  test('waits behind the menu button where one line is too short', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1024, height: 800 });
    for (const { path, name } of LISTS) {
      await page.goto(`${SITE}${path}`);
      await expect(page.locator('footer')).toContainText(name);
      await expect(page.locator('header .nav a').first()).toBeHidden();
      await expect(page.locator('.burger')).toBeVisible();
    }
  });

  test('search engines are told to wait until there is a course', async ({
    request,
  }) => {
    // The page as built, from a snapshot with none.
    const html = await (await request.get(`${SITE}/fr/formations`)).text();
    expect(html).toContain('noindex');
    expect(html).toContain('Aucune formation n’est ouverte');
  });
});

/** Opens Courses through its address: a reload is a new park. */
async function openCourses(page: Page, path = ''): Promise<void> {
  await page.addInitScript(() =>
    localStorage.setItem('preferred_language', 'fr'),
  );
  await page.goto(`${OPS}/courses${path}`);
  // The page's own title: the sheets for the printer have theirs, hidden.
  await expect(page.locator('h1').first()).toBeVisible();
}

test.describe('the team gives courses', () => {
  test('adds a kind of course; it needs the owner’s words to be shown', async ({
    page,
  }) => {
    await openCourses(page, '?tab=courses');
    await page.getByRole('link', { name: 'Ajouter une formation' }).click();
    await expect(page).toHaveURL(/\/courses\/course\/new/);
    const show = page.getByRole('switch', { name: 'La montrer sur le site' });
    await page
      .locator('ga-loc-field')
      .first()
      .getByRole('textbox')
      .fill('Test · Nœuds');
    await show.click();
    await page
      .getByRole('button', { name: 'Enregistrer', exact: true })
      .click();
    // Nothing to read about it yet: it isn't shown, and the page says why.
    await expect(
      page
        .getByText('Avant de la montrer, écrivez ce que c’est', {
          exact: false,
        })
        .first(),
    ).toBeVisible();
    await page
      .locator('ga-loc-field')
      .nth(1)
      .getByRole('textbox')
      .fill('Une phrase écrite pour ce test.');
    await expectAccessible(page);
    await page
      .getByRole('button', { name: 'Enregistrer', exact: true })
      .click();
    await expect(page.getByText('Enregistré.', { exact: true })).toBeVisible();
    await page.getByRole('link', { name: 'Toutes les formations' }).click();
    await page.getByRole('tab', { name: 'Les formations' }).click();
    await expect(page.getByText('Test · Nœuds')).toBeVisible();
    await expectNoSideScroll(page);
  });

  test('gives a date to someone who asked without one', async ({ page }) => {
    await openCourses(page);
    const asked = page.locator('.card').filter({ hasText: 'DEMF28XY' }).first();
    await asked.getByRole('button', { name: 'Lui donner une date' }).click();
    await expect(page.getByText('Touchez une date')).toBeVisible();
    await expectAccessible(page);
    await asked.locator('.choose .line').first().click();
    await expect(
      page.getByRole('status').filter({ hasText: 'confirmée' }),
    ).toBeVisible();
  });

  test('says who came, gives the certificates and prints them', async ({
    page,
  }) => {
    await openCourses(page, '/demo-session-0');
    await page
      .getByRole('radiogroup', { name: 'Démo · Hedi : présence' })
      .getByRole('radio', { name: 'Présent' })
      .click();
    await page.getByRole('button', { name: 'Donner 3 attestations' }).click();
    await expect(page.getByText('3 attestations données.')).toBeVisible();
    await expectAccessible(page);
    await expectNoSideScroll(page);

    // What the printer gets, read when the page asks for it: right after,
    // the browser's own Print gives the list again.
    await page.evaluate(() => {
      window.print = () => {
        const shown = (tag: string) => {
          const el = document.querySelector<HTMLElement>(tag);
          return el && getComputedStyle(el).display !== 'none'
            ? el.innerText
            : null;
        };
        Object.assign(window, {
          printed: {
            certificates: shown('ga-course-certificates'),
            list: shown('ga-session-sheet'),
          },
        });
      };
    });
    const print = page.getByRole('button', {
      name: 'Imprimer les 3 attestations',
    });
    const button = await print.elementHandle();
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('.rail, .bottom').first()).toBeHidden();
    await button?.evaluate((b) => (b as HTMLButtonElement).click());
    const printed = () =>
      page.evaluate(
        () =>
          (
            window as {
              printed?: { certificates: string | null; list: string | null };
            }
          ).printed,
      );
    await expect.poll(printed).toBeTruthy();
    const paper = await printed();
    expect(paper?.list).toBeNull();
    expect(paper?.certificates).toMatch(/Attestation de présence/i);
    expect(paper?.certificates).toContain('Démo · Hedi');
    expect(paper?.certificates).toContain('Ce n’est ni un diplôme');
  });
});
