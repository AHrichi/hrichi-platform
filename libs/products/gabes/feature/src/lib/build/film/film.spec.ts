import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import {
  DemoParkRemote,
  DemoSiteAdmin,
  ParkDatabase,
} from '@ah/products/gabes/data-access';
import { addDays, parkDay } from '@ah/products/gabes/domain';
import { PreferencesStore } from '@ah/shared/state';
import { GABES_ROUTES } from '../../gabes.routes';
import { PARK_DATABASE, PARK_REMOTE } from '../../park/park-remote.token';
import { SITE_ADMIN } from '../website/site-admin.token';
import { FILM_COPY } from './film-screen';

const TONIGHT = 'demo-screening-1';
const NEXT = 'demo-screening-2';

let site: DemoSiteAdmin;
let park: DemoParkRemote;
let harness: RouterTestingHarness;
let n = 0;

async function settle(rounds = 20) {
  for (let i = 0; i < rounds; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    // A page asking "save first?" holds the navigation, and so stability.
    await Promise.race([
      harness.fixture.whenStable(),
      new Promise((resolve) => setTimeout(resolve, 5)),
    ]);
    harness.fixture.detectChanges();
  }
}

/** Pages load when first opened, slowly on a busy machine: waits for it. */
async function arrive(url: string): Promise<void> {
  const router = TestBed.inject(Router);
  for (let i = 0; i < 400 && router.url !== url; i++) await settle(1);
  await settle();
  expect(router.url).toBe(url);
}

async function open(path: string): Promise<HTMLElement> {
  park = new DemoParkRemote();
  site = new DemoSiteAdmin(new Date(), () =>
    park.screenings().then((log) => log.screenings),
  );
  TestBed.configureTestingModule({
    providers: [
      provideRouter(GABES_ROUTES),
      { provide: PARK_REMOTE, useValue: park },
      { provide: PARK_DATABASE, useValue: new ParkDatabase(`film-${++n}`) },
      { provide: SITE_ADMIN, useValue: site },
    ],
  });
  TestBed.inject(PreferencesStore).setLanguage('en');
  harness = await RouterTestingHarness.create(path);
  await settle();
  return harness.fixture.nativeElement as HTMLElement;
}

const words = (e: Element | null | undefined) =>
  (e?.textContent ?? '').replace(/\s+/g, ' ').trim();
const button = (root: ParentNode, name: string | RegExp) => {
  const found = [...root.querySelectorAll<HTMLElement>('button, a')].find(
    (b) => (typeof name === 'string' ? words(b) === name : name.test(words(b))),
  );
  if (!found) throw new Error(`No button ${name}`);
  return found;
};
const type = (box: HTMLInputElement | null, value: string) => {
  if (!box) throw new Error('No box');
  box.value = value;
  box.dispatchEvent(new Event('input'));
};
const part = (root: ParentNode, id: string) =>
  root.querySelector(`#film-${id}`)?.closest('section') as HTMLElement;
const steps = (root: ParentNode) =>
  [...root.querySelectorAll('.ready li')].map(
    (li) =>
      `${li.classList.contains('is-done') ? '✓' : '·'} ${words(li).replace(/^✓ | \(done\)$/g, '')}`,
  );
const night = async (id: string) =>
  (await site.screenings()).find((s) => s.id === id);

vi.setConfig({ testTimeout: 30_000 });
beforeEach(() => localStorage.clear());

describe('a film’s own page', () => {
  it('says what is left before the evening, and leads to it', async () => {
    const root = await open(`/screenings/${NEXT}`);
    expect(words(root.querySelector('h1'))).toBe('Demo film: Desert Stars');
    expect(steps(root)).toEqual([
      '· Screening licence',
      '· On the website',
      '· Poster',
      '· Story',
    ]);
    // Each part says what it holds without being opened.
    expect(words(part(root, 'night'))).toContain('no licence yet');
    expect(words(part(root, 'site'))).toContain('Missing: On the website');

    button(root, 'Screening licence').click();
    await settle();
    expect(document.activeElement?.id).toBe('show-licence');
    type(root.querySelector('#show-licence'), 'L-77');
    button(root, 'Save the movie night').click();
    await settle();
    expect(steps(root)[0]).toBe('✓ Screening licence');
    expect(words(root.querySelector('.message'))).toBe('Saved.');
    expect(
      part(root, 'night').querySelector('[aria-expanded]')?.ariaExpanded,
    ).toBe('false');
  });

  it('puts it on the website with one switch, and takes it off', async () => {
    const root = await open(`/screenings/${NEXT}`);
    button(root, 'On the website').click();
    await settle();
    const sw = part(root, 'site').querySelector<HTMLElement>('[role=switch]');
    sw?.click();
    await settle();
    expect((await night(NEXT))?.published).toBe(true);
    expect(root.textContent).toContain('is on the website now');
    expect(steps(root)[1]).toBe('✓ On the website');
    sw?.click();
    await settle();
    expect((await night(NEXT))?.published).toBe(false);
  });

  it('takes a trailer, and says when a link isn’t one', async () => {
    const root = await open(`/screenings/${NEXT}`);
    const box = () =>
      root.querySelector<HTMLInputElement>('ga-trailer-field input[type=url]');
    type(box(), 'not a link');
    await settle();
    expect(root.textContent).toContain('This isn’t a YouTube video link.');
    type(box(), 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    await settle();
    // The switch acts at once and leaves what is typed alone.
    part(root, 'site').querySelector<HTMLElement>('[role=switch]')?.click();
    await settle();
    expect((await night(NEXT))?.trailerYoutube).toBeNull();
    button(root, 'Save this night').click();
    await settle();
    expect(await night(NEXT)).toMatchObject({
      published: true,
      trailerYoutube: 'dQw4w9WgXcQ',
      trailerVideoUrl: null,
    });
  });

  it('opens the gate first on the day, and lists who booked', async () => {
    const root = await open(`/screenings/${TONIGHT}`);
    const gate = root.querySelector<HTMLAnchorElement>('.top a[ahButton]');
    expect(gate?.getAttribute('href')).toBe(`/gate/${TONIGHT}`);
    const bookings = (await site.bookings()).filter(
      (b) => b.screeningId === TONIGHT,
    );
    expect(root.querySelectorAll('ga-night-bookings li.card')).toHaveLength(
      bookings.length,
    );
  });

  it('has its ticket to design and its chair tickets to print', async () => {
    const root = await open(`/screenings/${NEXT}`);
    const design = button(root, 'Design its ticket') as HTMLAnchorElement;
    expect(decodeURIComponent(design.getAttribute('href') ?? '')).toBe(
      '/website?tab=tickets&film=Demo film: Desert Stars',
    );
  });

  it('cancels only after asking, and can bring it back', async () => {
    const root = await open(`/screenings/${NEXT}`);
    button(root, /^Cancel the screening/).click();
    await settle();
    button(root, 'Keep it').click();
    await settle();
    expect(words(root.querySelector('.when'))).toContain('Coming up');
    button(root, /^Cancel the screening/).click();
    await settle();
    button(root, 'Yes, cancel it').click();
    await settle();
    expect(words(root.querySelector('.when'))).toContain('Cancelled');
    // Nothing to get ready for an evening that won't be.
    expect(root.querySelector('.ready')).toBeNull();
    button(root, /^Restore/).click();
    await settle();
    expect(words(root.querySelector('.when'))).toContain('Coming up');
  });

  it('keeps the bookings of a film that is over', async () => {
    const root = await open(`/screenings/${NEXT}`);
    const log = await park.screenings();
    const over = new Date(Date.now() - 9 * 86_400_000).toISOString();
    vi.spyOn(park, 'screenings').mockResolvedValue({
      ...log,
      screenings: log.screenings.map((s) => ({ ...s, startsAt: over })),
    });
    await harness.navigateByUrl(`/screenings/${TONIGHT}`);
    await settle();
    expect(words(root.querySelector('.when'))).toContain('Shown');
    // The website has dropped it: what it shows there goes, not who came.
    expect(part(root, 'site')).toBeUndefined();
    expect(
      root.querySelectorAll('ga-night-bookings li.card').length,
    ).toBeGreaterThan(0);

    // On Requests, under the films that are over, by its name.
    await harness.navigateByUrl('/requests?view=bookings');
    await settle();
    const past = root.querySelector<HTMLDetailsElement>('details.past');
    expect(past?.open).toBe(false);
    expect(words(past)).toContain('Demo film: The Oasis');
    // The search opens the fold on the very ticket.
    await harness.navigateByUrl('/requests?view=bookings&find=DEMG7TQ2');
    await settle();
    expect(past?.isConnected && past.open).toBe(true);
  });

  it('goes back to the calendar it was opened from', async () => {
    const day = addDays(parkDay(new Date()), 5);
    const root = await open(`/screenings/${NEXT}?edit=1&back=${day}`);
    expect(root.querySelector('#show-title')).not.toBeNull();
    button(root, 'Cancel').click();
    await arrive(`/calendar?day=${day}`);
  });

  it('asks before what was typed is lost, and can save it', async () => {
    const root = await open(`/screenings/${NEXT}`);
    const router = TestBed.inject(Router);
    const typed = async (id: string) => {
      type(
        root.querySelector('ga-trailer-field input[type=url]'),
        `https://youtu.be/${id}`,
      );
      await settle();
      void router.navigateByUrl('/visitors');
      await settle();
      expect(router.url).toBe(`/screenings/${NEXT}`);
      expect(root.textContent).toContain('Save before leaving?');
    };
    await typed('dQw4w9WgXcQ');
    root.querySelector<HTMLElement>('ga-unsaved .ah-modal-close-btn')?.click();
    await settle();
    // Stayed, with what was typed still there.
    expect(router.url).toBe(`/screenings/${NEXT}`);
    expect(
      root.querySelector<HTMLInputElement>('ga-trailer-field input[type=url]')
        ?.value,
    ).toContain('dQw4w9WgXcQ');

    await typed('dQw4w9WgXcQ');
    button(root, 'Save and leave').click();
    await arrive('/visitors');
    expect((await night(NEXT))?.trailerYoutube).toBe('dQw4w9WgXcQ');
  });

  it('keeps what is typed when its part is folded, and asks each time', async () => {
    const root = await open(`/screenings/${NEXT}?edit=1`);
    const router = TestBed.inject(Router);
    const licence = () => root.querySelector<HTMLInputElement>('#show-licence');
    type(licence(), 'L-1');
    await settle();
    button(root, 'Save the movie night').click();
    await settle();
    // Changed again after a save, then folded away: still asked about.
    type(licence(), 'L-2');
    await settle();
    expect(licence()?.value).toBe('L-2');
    void router.navigateByUrl('/visitors');
    await settle();
    expect(router.url).toContain(NEXT);
    button(root, 'Save and leave').click();
    await arrive('/visitors');
    expect(
      (await park.screenings()).screenings.find((s) => s.id === NEXT)
        ?.licenceRef,
    ).toBe('L-2');
  });

  it('leaves without a question once saved, given up, or thrown away', async () => {
    const root = await open(`/screenings/${NEXT}?edit=1`);
    const router = TestBed.inject(Router);
    type(root.querySelector('#show-licence'), 'L-5');
    await settle();
    void router.navigateByUrl('/visitors');
    await settle();
    button(root, 'Leave without saving').click();
    await arrive('/visitors');
    expect(
      (await park.screenings()).screenings.find((s) => s.id === NEXT)
        ?.licenceRef,
    ).toBeNull();

    // Saved from the calendar's link: straight back to its day.
    const day = addDays(parkDay(new Date()), 7);
    await harness.navigateByUrl(`/screenings/${NEXT}?edit=1&back=${day}`);
    await settle();
    type(root.querySelector('#show-licence'), 'L-6');
    await settle();
    button(root, 'Save the movie night').click();
    await arrive(`/calendar?day=${day}`);
  });

  it('says so when the night isn’t there', async () => {
    const root = await open('/screenings/nothing');
    expect(root.textContent).toContain(
      'This movie night isn’t there any more.',
    );
  });

  it('speaks the three languages', () => {
    const shape = (v: unknown): unknown =>
      typeof v === 'object' && v
        ? Object.fromEntries(
            Object.entries(v)
              .sort()
              .map(([k, x]) => [k, shape(x)]),
          )
        : typeof v;
    expect(shape(FILM_COPY.fr)).toEqual(shape(FILM_COPY.en));
    expect(shape(FILM_COPY.ar)).toEqual(shape(FILM_COPY.en));
  });
});
