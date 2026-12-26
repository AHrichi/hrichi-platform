// The videos, in order: what the hand does while each line is read. The
// words are in words.<lang>.mjs; nothing here depends on the language.
import { createRequire } from 'node:module';
import { PATH_WORDS } from '../../libs/products/gabes/domain/src/lib/site/site-paths.ts';

/** A Monday in spring: no feast, so the videos don't age with a season. */
const MORNING = +new Date('2027-04-12T10:00:00+01:00');
const EVENING = +new Date('2027-04-12T19:50:00+01:00');

/** Filmed without scrollbars: no place is kept for one beside a dialog. */
const FULL_WIDTH = ' .ah-scroll-locked { scrollbar-gutter: auto !important; }';

/** The team app, in the demo park, without its "demo" strip on screen. */
const team = ({ ops, lang, ui }, over = {}) => ({
  screen: 'desktop',
  tag: over.screen === 'phone' ? ui.teamPhone : ui.team,
  url: `${ops}/`,
  clock: MORNING,
  css: '.demo { display: none !important; }' + FULL_WIDTH,
  storage: {
    preferred_language: lang,
    'gabes.wizard': '{"version":1,"done":[],"answered":true}',
  },
  ...over,
});
/**
 * The visitors' website. The two demo apps don't talk to each other, so
 * what the team publishes in one is given to the other: `published` (what
 * the Website page saved) and `films`.
 */
const site = ({ site, lang, ui }, path = '', over = {}) => ({
  screen: 'desktop',
  tag: over.screen === 'phone' ? ui.visitorPhone : ui.visitor,
  url: `${site}/${lang}${path}`,
  clock: MORNING,
  live: true,
  css: FULL_WIDTH,
  storage:
    over.published || over.films
      ? {
          'gabes-site.demo-published': JSON.stringify({
            version: 1,
            content: over.published ?? {},
            week: [],
            exceptions: [],
            prices: [],
            screenings: over.films ?? [],
          }),
        }
      : {},
  ...over,
});
const film = (over) => ({
  synopsis: null,
  posterUrl: null,
  trailer: null,
  seating: null,
  capacityLeft: 60,
  bookable: true,
  payWithinHours: null,
  ...over,
});

/** A page of the website, in the words its address has in this language. */
const path = ({ lang }, page) => PATH_WORDS[page][lang];
/** The languages, in the order the "words" video writes them: its own first. */
const ORDER = {
  en: ['en', 'fr', 'ar'],
  fr: ['fr', 'en', 'ar'],
  ar: ['ar', 'fr', 'en'],
};

const menu = (page) => `[data-tour="build-rail-${page}"]`;
/** Goes to a page of the team app before the filming starts. */
async function already(page, name) {
  await page.locator(menu('visitors')).click();
  if (name !== 'visitors') await page.locator(menu(name)).click();
  await page.locator('h1').first().waitFor();
  await page.waitForTimeout(700);
}
/** The Website page: its four parts, and the tabs of each. */
const part = (s, n) => s.page.locator('.parts [role="radio"]').nth(n);
const tab = (s, n) => s.page.locator('main [role="tab"]').nth(n);

/** A ticket held up to the camera, a little unsteady, as in a hand. */
function ticketCamera(qr) {
  Object.defineProperty(window, 'BarcodeDetector', { value: undefined });
  if (!navigator.mediaDevices)
    Object.defineProperty(navigator, 'mediaDevices', { value: {} });
  navigator.mediaDevices.getUserMedia = async () => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 720;
    const g = canvas.getContext('2d');
    const born = performance.now();
    const draw = () => {
      const t = (performance.now() - born) / 1000;
      // It comes into view, then stays.
      const gone = window.ticketAway ?? Infinity;
      const near =
        Math.min(1, t / 1.8) - Math.max(0, (performance.now() - gone) / 700);
      const night = g.createLinearGradient(0, 0, 0, 720);
      night.addColorStop(0, '#1c1826');
      night.addColorStop(1, '#4a3230');
      g.fillStyle = night;
      g.fillRect(0, 0, 720, 720);
      g.save();
      g.translate(
        360 + Math.sin(t * 1.7) * 5,
        360 + (1 - near) ** 2 * 620 + Math.cos(t * 1.3) * 4,
      );
      g.rotate(-0.05 + Math.sin(t) * 0.008);
      g.fillStyle = '#fffaf0';
      g.beginPath();
      g.roundRect(-215, -290, 430, 640, 26);
      g.fill();
      g.fillStyle = '#c2532a';
      g.fillRect(-215, -262, 430, 14);
      const cell = 300 / qr.length;
      g.fillStyle = '#111';
      qr.forEach((row, y) =>
        row.forEach((dark, x) => {
          if (dark)
            g.fillRect(
              -150 + x * cell,
              -190 + y * cell,
              cell + 0.4,
              cell + 0.4,
            );
        }),
      );
      g.restore();
    };
    draw();
    setInterval(draw, 40);
    return canvas.captureStream(25);
  };
}

export const EPISODES = [
  {
    id: 'find-your-way',
    async film(e) {
      const { s, ui, text } = e;
      await s.open('site', site(e));
      await s.open('team', team(e));
      e.title();
      await s.show('site');
      await s.say('site', async () => {
        await s.hold(1.6);
        await s.see('#activities-title', { block: 'start' });
      });
      await s.show('team');
      await s.say('team');
      await s.say('needs', async () => {
        await s.see('#needs-title', { block: 'start' });
        await s.mark('section:has(#needs-title)');
      });
      await s.say('visitors', () => s.click(menu('visitors')));
      await s.say('tiles', async () => {
        for (const t of [
          'calendar',
          'requests',
          'screenings',
          'gate',
          'camps',
          'courses',
        ])
          await s.point(`[data-tour="tile-${t}"]`);
      });
      await s.say('website', () => s.mark('[data-tour="tile-website"]'));
      await s.say('search', async () => {
        await s.click('[data-tour="shell-search"]');
        await s.type('#quick-search', text.search, { delay: 110 });
        await s.mark('ga-search a.hit');
      });
      await s.say('help', async () => {
        await s.click(s.page.getByRole('button', { name: ui.closeSearch }));
        await s.click('[data-tour="shell-help"]');
      });
      await s.say('language', async () => {
        await s.click(s.page.getByRole('button', { name: ui.closeHelp }));
        await s.mark('header select, .top select');
      });
    },
  },

  {
    id: 'change-the-words',
    async film(e) {
      const { s, ui, text } = e;
      await already(await s.open('team', team(e)), 'website');
      await s.open(
        'site',
        site(e, '', { published: { texts: { heroTitle: text.title } } }),
      );
      e.title();
      await s.show('team');
      await s.say('parts', async () => {
        for (const n of [0, 1, 2, 3]) await s.point(part(s, n));
      });
      await s.say('texts', () => s.click(part(s, 1)));
      const title = s.page.locator('[data-group="top"] ga-loc-field').nth(2);
      const box = (lang) => title.locator(`[id$="-${lang}"]`);
      const [first, second, third] = ORDER[e.lang];
      await s.say('type', async () => {
        await s.see(title, { force: true });
        await s.type(box(first), text.title[first]);
      });
      await s.say('three', async () => {
        await s.click(
          s.page.getByRole('radio', { name: ui.allThree, exact: true }),
        );
        await s.see(title, { force: true });
      });
      await s.say('second', () => s.type(box(second), text.title[second]));
      await s.say('missing', async () => {
        const last = await s.click(box(third), { after: 100 });
        await last.press('Control+a');
        await last.press('Delete');
        await s.top();
        await s.click(s.page.getByRole('button', { name: ui.toFix }), {
          after: 700,
        });
        await s.still(box(third));
        await s.mark(box(third));
      });
      await s.say('third', () => s.type(box(third), text.title[third]));
      await s.say('draft', async () => {
        await s.top();
        await s.click(s.page.getByRole('button', { name: ui.saveDraft }));
      });
      await s.say('publish', async () => {
        await s.click(
          s.page.getByRole('button', { name: ui.publish, exact: true }),
        );
      });
      await s.show('site');
      await s.say('site', () => s.mark('#hero-title', 10));
      await s.say('thirdSite', async () => {
        await s.click(`header a[hreflang="${third}"]`);
        await s.page.locator(`html[lang^="${third}"]`).waitFor();
        // The page fades in; then a moment to read it.
        await s.hold(3.2);
      });
    },
  },

  {
    id: 'change-the-look',
    async film(e) {
      const { s, ui, text } = e;
      const L = (t) => ({ fr: t, ar: t, en: t });
      await already(await s.open('team', team(e)), 'website');
      await s.open(
        'site',
        site(e, '', {
          published: {
            theme: {
              mode: 'fixed',
              fixed: 'summer',
              particles: 'more',
              motifs: true,
            },
            layout: {
              hero: 'centered',
              sections: [
                { id: 'hero', visible: true },
                { id: 'openday', visible: true },
                { id: 'activities', visible: true },
                { id: 'offers', visible: false },
                { id: 'cinema', visible: true },
                { id: 'soon', visible: true },
                { id: 'why', visible: true },
                { id: 'gallery', visible: true },
                { id: 'hours', visible: true },
                { id: 'faq', visible: true },
                { id: 'location', visible: true },
                {
                  id: 'custom-1',
                  visible: true,
                  style: { tone: 'accent', align: 'center' },
                  custom: {
                    layout: 'banner',
                    title: L(text.heading),
                    body: L(text.body),
                    image: null,
                    items: [],
                    button: {
                      label: { fr: 'Réserver', ar: 'احجز', en: 'Book' },
                      target: 'book',
                      url: '',
                    },
                  },
                },
              ],
            },
          },
        }),
      );
      e.title();
      await s.show('team');
      await s.say('seasons', async () => {
        await s.see('button.season', { block: 'center' });
        await s.point(s.page.locator('button.season').nth(3));
      });
      const how = s.page.locator('ah-segmented-control [role="radio"]');
      await s.say('auto', () => s.point(how.nth(8), {}));
      await s.say('fixed', async () => {
        await s.click(how.nth(9));
        await s.click(s.page.locator('button.season').nth(9));
      });
      await s.say('more', async () => {
        await s.click(how.nth(12));
      });
      await s.say('layout', async () => {
        await s.click(tab(s, 1));
        const hero = s.page
          .locator('ah-segmented-control')
          .nth(2)
          .locator('[role="radio"]');
        await s.click(hero.nth(2));
      });
      await s.say('builder', async () => {
        await s.see('#pb-page', { block: 'start' });
        const rows = s.page.locator(
          '[aria-labelledby="pb-page"] .ah-switch, section:has(#pb-page) .ah-switch',
        );
        await s.click(rows.nth(3));
        await s.click(s.page.locator('button.move').nth(5));
      });
      await s.say('add', async () => {
        await s.see('#pb-add', { block: 'start' });
        await s.click('button.template[data-template="announcement"]', {
          after: 900,
        });
      });
      await s.say('write', async () => {
        const boxes = s.page.locator('ga-page-builder ga-loc-field');
        await s.type(boxes.nth(0).locator('input, textarea'), text.heading);
        await s.type(boxes.nth(1).locator('input, textarea'), text.body, {
          delay: 24,
        });
      });
      await s.say('publish', async () => {
        await s.top();
        await s.click(
          s.page.getByRole('button', { name: ui.publish, exact: true }),
        );
      });
      await s.show('site');
      await s.say('site', () => s.hold(1.5));
      await s.say('announcement', async () => {
        await s.see(s.page.getByRole('heading', { name: text.heading }), {
          force: true,
        });
        // Longer than the line: the announcement is there to be read.
        await s.hold(3);
      });
    },
  },

  {
    id: 'open-day',
    async film(e) {
      const { s, ui, text } = e;
      await already(await s.open('team', team(e)), 'website');
      await s.open(
        'phone',
        site(e, '', {
          screen: 'phone',
          codes: ['DEMP4K7Q'],
          published: {
            openDay: {
              enabled: true,
              day: '2027-05-02',
              from: '10:00',
              to: '17:00',
              title: {
                fr: 'Journée portes ouvertes',
                ar: 'يوم الأبواب المفتوحة',
                en: 'Open day',
              },
              body: {
                fr: 'Venez découvrir le parc : une journée pour tous. Inscrivez-vous, les places sont limitées.',
                ar: 'تعالوا اكتشفوا المنتزه: يوم للجميع. سجّلوا، فالأماكن محدودة.',
                en: 'Come and discover the park: a day for everyone. Sign up, places are limited.',
              },
              entry: 'free',
              priceMillimes: null,
              limit: 200,
              perSignup: 6,
              image: null,
              banner: true,
            },
          },
        }),
      );
      e.title();
      await s.show('team');
      await s.say('tab', async () => {
        await s.click(part(s, 1));
        await s.click(tab(s, 3));
      });
      const switches = s.page.locator('main button.ah-switch');
      await s.say('on', async () => {
        await s.click(switches.nth(0));
        await s.set('#od-day', '2027-05-02');
        await s.set('#od-from', '10:00');
        await s.set('#od-to', '17:00');
      });
      await s.say('places', async () => {
        await s.see('#od-limit', { force: true });
        await s.point(
          s.page
            .locator('ah-segmented-control')
            .last()
            .locator('[role="radio"]')
            .first(),
        );
        await s.type('#od-limit', '200', { delay: 120 });
        await s.type('#od-per', '6', { delay: 120 });
      });
      await s.say('banner', () => s.point(switches.nth(1)));
      await s.say('publish', async () => {
        await s.top();
        await s.click(
          s.page.getByRole('button', { name: ui.publish, exact: true }),
        );
      });
      await s.show('phone');
      await s.say('home', () => s.mark('.od-line', 2));
      await s.say('sign', async () => {
        await s.click('.od-line a, a.od-line', { after: 900 });
        await s.type('input[name="name"]', text.name);
        await s.type('input[name="phone"]', text.phone);
        for (let i = 0; i < 4; i++)
          await s.click('gs-number-stepper button.round >> nth=1', {
            after: 90,
          });
        await s.click('button[type="submit"]', { after: 700 });
      });
      await s.say('done', () =>
        s.see('[role="status"]:has(.ref), .sent', { force: true }),
      );
      await s.show('team');
      await s.say('list', async () => {
        await s.click(menu('requests'));
        await s.click(tab(s, 2));
      });
      await s.say('count', async () => {
        await s.mark('p.count');
        await s.point('a.wa');
      });
      await s.say('came', () =>
        s.click('li:has(a.wa) button.ah-button--secondary'),
      );
    },
  },

  {
    id: 'movie-night',
    async film(e) {
      const { s, ui, text } = e;
      await already(await s.open('team', team(e)), 'visitors');
      await s.open(
        'site',
        site(e, `/${path(e, 'cinema')}`, {
          films: [
            film({
              id: 'film-1',
              title: text.film,
              startsAt: '2027-04-24T19:30:00Z',
              synopsis: text.story,
            }),
          ],
        }),
      );
      e.title();
      await s.show('team');
      await s.say('open', async () => {
        await s.click(menu('screenings'));
        await s.click('main button.ah-button--secondary');
      });
      await s.say('film', async () => {
        await s.type('#show-title', text.film);
        await s.set('#show-start', '2027-04-24T20:30');
        await s.type('#show-capacity', '60', { delay: 120 });
      });
      await s.say('licence', async () => {
        await s.type('#show-licence', text.licence);
        await s.mark('#show-licence');
      });
      await s.say('onSite', () => s.point('form button.ah-switch'));
      await s.say('save', async () => {
        await s.click('form button[type="submit"]', { after: 900 });
        await s.page.evaluate(() => scrollTo({ top: 0, behavior: 'smooth' }));
        await s.still(s.page.locator('.ready'));
        await s.mark('.ready');
      });
      await s.say('story', async () => {
        await s.click('#film-site button');
        await s.type('ga-loc-field textarea', text.story[e.lang], {
          delay: 26,
        });
      });
      await s.say('saveStory', async () => {
        await s.point('ga-image-field');
        await s.point('ga-trailer-field');
        await s.click(s.page.getByRole('button', { name: ui.saveNight }));
      });
      await s.show('site');
      await s.say('site', async () => {
        await s.hold(0.8);
        await s.see(s.page.getByRole('heading', { name: text.film }), {
          force: true,
        });
      });
      await s.say('seats', async () => {
        await s.click('a[href*="s=film-1"]', { after: 600 });
        await s.page.locator('.seat-grid').waitFor();
        await s.hold(1.5);
      });
    },
  },

  {
    id: 'book-seats',
    async film(e) {
      const { s, text } = e;
      await s.open(
        'phone',
        site(e, '', {
          screen: 'phone',
          codes: ['DEMG7TQ2'],
          films: [
            film({
              id: 'demo-screening-1',
              title: text.film,
              startsAt: '2027-04-12T19:30:00Z',
              capacityLeft: 60,
            }),
          ],
          published: {
            cinema: {
              zones: [
                {
                  id: 'chairs',
                  name: { fr: 'Chaises', ar: 'الكراسي', en: 'Chairs' },
                  blurb: {
                    fr: 'Deux blocs de chaises face à l’écran, une allée au milieu.',
                    ar: 'كتلتان من الكراسي أمام الشاشة، وممرّ في الوسط.',
                    en: 'Two blocks of chairs facing the screen, an aisle down the middle.',
                  },
                  kind: 'chair',
                  priceMillimes: 12_000,
                  rows: 5,
                  blocks: [5, 5],
                  aisle: 1.5,
                  seatsPer: 1,
                  color: '#c2532a',
                },
              ],
            },
          },
        }),
      );
      e.title();
      await s.show('phone');
      await s.say('home', async () => {
        await s.hold(1);
        await s.see('a.night', { force: true });
        await s.point('a.night');
      });
      await s.say('plan', async () => {
        await s.click('a.night', { after: 500 });
        await s.page.locator('.seat-grid').waitFor();
      });
      await s.say('pick', async () => {
        await s.click('button.seat[data-seat="chairs:C1"]');
        await s.click('button.seat[data-seat="chairs:C2"]');
        await s.mark('.picked-list');
      });
      await s.say('form', async () => {
        await s.click('.sum-total button.btn', { after: 600 });
        await s.type('input[name="name"]', text.name);
        await s.type('input[name="phone"]', text.phone);
        await s.click('label.check input');
      });
      await s.say('ticket', async () => {
        await s.click('form button[type="submit"]', { after: 900 });
        await s.see('gs-ticket', { force: true });
      });
      await s.say('open', async () => {
        await s.click(`a[href*="${path(e, 'ticket')}?code="]`, { after: 900 });
        await s.see('.cta', { force: true });
        await s.mark('.cta');
      });
      await s.say('lost', async () => {
        await s.cut(() => s.page.evaluate(() => scrollTo(0, 0)));
        await s.click('button[aria-controls="site-menu"]', { after: 700 });
        await s.click(`#site-menu a[href$="/${path(e, 'check')}"]`, {
          after: 700,
        });
        await s.type('input[name="ref"]', 'DEMG7TQ2', { delay: 70 });
        await s.click('form button[type="submit"]', { after: 900 });
      });
      await s.say('found', () => s.see('gs-ticket', { force: true }));
    },
  },

  {
    id: 'film-evening',
    async film(e) {
      const { s, ui } = e;
      const { encode } = createRequire(import.meta.url)('uqr');
      const noPrint = () => {
        window.print = () => undefined;
      };
      await already(
        await s.open('team', team(e, { clock: EVENING, script: noPrint })),
        'visitors',
      );
      await s.open(
        'gate',
        team(e, {
          screen: 'phone',
          clock: EVENING,
          live: true,
          script: ticketCamera,
          scriptArg: encode(
            `https://gabes-adventure.example/${e.lang}/${path(e, 'ticket')}?code=DEMG7TQ2`,
            { border: 0 },
          ).data,
        }),
      );
      e.title();
      await s.show('team');
      await s.say('tickets', async () => {
        await s.click(menu('requests'));
        await s.click(tab(s, 1));
      });
      await s.say('paid', async () => {
        const chips = s.page.locator('.ticket-filters button.chip');
        await s.point('li.ticket .pay');
        await s.point(chips.nth(1));
        await s.point(chips.nth(2));
      });
      await s.say('chairs', () =>
        s.click(s.page.getByRole('button', { name: ui.chairTickets }), {
          after: 700,
        }),
      );
      await s.say('row', async () => {
        await s.click('button.row-label');
        await s.click(s.page.locator('button.seat:not(.taken)').nth(22));
        await s.point('main button.ah-button--primary');
      });
      await s.show('gate');
      await s.say('gate', async () => {
        await s.click('a[href="/gate/demo-screening-1"]', { after: 900 });
      });
      await s.say('scan', async () => {
        await s.click('[data-tour="gate-scan"]', { after: 300 });
        await s.see('video', { force: true });
      });
      await s.page
        .locator('[data-test="verdict"]')
        .waitFor({ timeout: 15_000 });
      await s.say('valid', () =>
        s.see('[data-test="verdict"]', { force: true }),
      );
      await s.page.evaluate(() => (window.ticketAway = performance.now()));
      const check = async (code) => {
        await s.type('#gate-code', code, { delay: 60 });
        await s.click('form:has(#gate-code) button[type="submit"]');
        await s.see('[data-test="verdict"]', { force: true });
      };
      await s.say('cancelled', () => check('DEMG9KX3'));
      // The demo park's own "no signal", from its hidden strip.
      await s.page.evaluate(() =>
        document.querySelector('.demo input').click(),
      );
      await s.say('collect', async () => {
        await check('DEMG4WP8');
        await s.hold(1.6);
        await s.click('[data-test="verdict"] button.ah-button--primary');
      });
      await s.say('offline', async () => {
        await s.top();
        await s.mark('main p.rule');
      });
    },
  },

  {
    id: 'visit-requests',
    async film(e) {
      const { s, ui, text } = e;
      await s.open(
        'phone',
        site(e, '', { screen: 'phone', codes: ['DEMR3T5W'] }),
      );
      await already(await s.open('team', team(e)), 'visitors');
      e.title();
      await s.show('phone');
      await s.say('who', async () => {
        await s.click(`a.btn[href$="/${path(e, 'book')}"]:visible`, {
          after: 900,
        });
        await s.click('label.kind:has(input[value="team-building"])');
      });
      await s.say('what', async () => {
        const chips = s.page.locator('button.chip[aria-pressed]');
        await s.click(chips.nth(0));
        await s.click(chips.nth(5));
        await s.set('input[name="day"]', '2027-04-24');
        await s.type('input[name="people"]', '24', { delay: 120 });
        await s.click('label:has(input[name="slot"][value="morning"])');
      });
      await s.say('send', async () => {
        await s.type('input[name="name"]', text.name);
        await s.type('input[name="phone"]', text.phone);
        await s.click('label.check input[type="checkbox"]');
        await s.click('button[type="submit"]', { after: 900 });
      });
      await s.say('ref', () => s.see('.sent', { force: true }));
      await s.show('team');
      await s.say('list', async () => {
        await s.click(menu('requests'));
      });
      await s.say('confirm', async () => {
        await s.point('main li p, main .card p');
        await s.click(
          s.page.getByRole('button', { name: ui.confirm, exact: true }),
        );
      });
      await s.say('whatsapp', () => s.mark('.says a.ah-button--primary'));
      await s.say('calendar', async () => {
        await s.click(menu('calendar'), { after: 800 });
        await s.click(s.page.locator('button.day:not(.is-outside)').nth(23));
        await s.see('button.item:visible');
      });
      await s.cut(async () => {
        const { page } = s.pages.get('phone');
        // The team's answer, given to the website's demo.
        await page.evaluate(() => {
          const key = 'gabes-site.demo-requests';
          const all = JSON.parse(localStorage.getItem(key) ?? '[]');
          localStorage.setItem(
            key,
            JSON.stringify(all.map((r) => ({ ...r, status: 'confirmed' }))),
          );
        });
        await s.goto(
          'phone',
          `${e.site}/${e.lang}/${path(e, 'check')}?ref=DEMR3T5W`,
        );
      });
      await s.show('phone');
      await s.say('track', () => s.mark('.result .status, .status', 10));
    },
  },

  {
    id: 'camping',
    async film(e) {
      const { s, ui, text } = e;
      await already(await s.open('team', team(e)), 'camps');
      await s.open(
        'phone',
        site(e, `/${path(e, 'activities')}/camping`, {
          screen: 'phone',
          codes: ['DEMC4RTN'],
        }),
      );
      e.title();
      await s.show('team');
      await s.say('site', async () => {
        await s.click(tab(s, 1));
        const folds = s.page.locator('main button.ah-fold-toggle');
        await s.click(folds.nth(1));
        await s.hold(0.8);
        await s.click(folds.nth(2));
        await s.see('#add-kind', { force: true });
      });
      await s.say('plan', async () => {
        await s.click(tab(s, 0));
        await s.click('[data-tour="camps-add"]');
        await s.type('#camp-name', text.camp);
        await s.set('#camp-day', '2027-05-08');
        await s.type('#camp-adult', '45', { delay: 120 });
        await s.click('form button[type="submit"]', { after: 900 });
      });
      await s.say('ready', async () => {
        await s.top();
        await s.hold(1.2);
        await s.click(s.page.getByRole('button', { name: ui.readyPlan }), {
          after: 900,
        });
        await s.click('#camp-programme button');
      });
      await s.show('phone');
      await s.say('visitor', async () => {
        await s.hold(1);
        await s.see('.camp-list .camp', { force: true });
      });
      await s.say('book', async () => {
        await s.click('.camp-list .camp button.btn', { after: 900 });
        const child = s.page
          .locator('gs-number-stepper')
          .nth(1)
          .locator('button.round')
          .nth(1);
        await s.still(child);
        await s.click(child);
        await s.type('form input[name="name"]', text.name);
        await s.type('form input[name="phone"]', text.phone);
        await s.click(
          'form label.check:has(input:not([name="own-tent"])) input',
        );
        await s.see('form button[type="submit"]', { force: true });
        await s.hold(1);
      });
      await s.say('sent', async () => {
        await s.click('form button[type="submit"]', { after: 900 });
        await s.see('.sent', { force: true });
      });
      await s.show('team');
      await s.cut(async () => {
        await s.page.locator(menu('camps')).click();
        await s.page.waitForTimeout(700);
      });
      await s.say('answer', async () => {
        await s.click('a[href="/camps/demo-camp-1"]', { after: 800 });
        await s.click('button.todo', { after: 900 });
        await s.click(
          s.page.getByRole('button', { name: ui.confirm, exact: true }),
        );
        await s.see('#camp-people', { block: 'start', force: true });
      });
      await s.say('tents', async () => {
        await s.click('#camp-tents button');
        await s.click(s.page.getByRole('button', { name: ui.placeAll }));
        await s.mark('ga-camp-tents');
      });
      await s.say('sheet', async () => {
        await s.point(
          s.page.locator('.panel button.ah-button--secondary').nth(1),
        );
        await s.click('#camp-roll button');
      });
    },
  },

  {
    id: 'courses',
    async film(e) {
      const { s, ui, text } = e;
      await already(await s.open('team', team(e)), 'courses');
      await s.open(
        'phone',
        site(e, `/${path(e, 'courses')}`, {
          screen: 'phone',
          codes: ['DEMF5RMX'],
        }),
      );
      e.title();
      await s.show('team');
      await s.say('courses', () => s.click(tab(s, 1)));
      await s.say('edit', async () => {
        await s.click('a.taught-course', { after: 800 });
        await s.see('ga-loc-field', { force: true });
      });
      await s.say('dates', async () => {
        await s.click(menu('courses'), { after: 700 });
        await s.see('a.card', { force: true });
      });
      await s.show('phone');
      await s.say('visitor', async () => {
        await s.click('main a[href*="c=demo-premiers"]', { after: 900 });
        await s.see('#ask-title', { block: 'start', force: true });
      });
      await s.say('ask', async () => {
        await s.click('label:has(input[name="date"])');
        await s.type('input[name="name"]', text.name);
        await s.type('input[name="phone"]', text.phone);
        await s.click('input[name="consent"]');
      });
      await s.say('sent', async () => {
        await s.point('.total');
        await s.click('form button[type="submit"]', { after: 900 });
        await s.see('.sent', { force: true });
      });
      await s.show('team');
      await s.say('answer', async () => {
        await s.click('a[href="/courses/demo-session-1"]', { after: 800 });
        await s.click('button.todo', { after: 700 });
        await s.click(
          s.page.getByRole('button', { name: ui.confirm, exact: true }),
        );
      });
      await s.say('waiting', async () => {
        await s.click(menu('courses'), { after: 800 });
        await s.click(s.page.getByRole('button', { name: ui.giveDate }).nth(1));
        await s.click('button.line');
      });
      await s.say('after', async () => {
        await s.click('a[href="/courses/demo-session-0"]', { after: 900 });
        await s.click('button.todo', { after: 700 });
      });
    },
  },
];
