import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import {
  DemoParkRemote,
  DemoSiteAdmin,
  ParkDatabase,
} from '@ah/products/gabes/data-access';
import type { AppPermission, Me } from '@ah/products/gabes/domain';
import { PreferencesStore } from '@ah/shared/state';
import { GABES_ROUTES } from '../../gabes.routes';
import { PARK_DATABASE, PARK_REMOTE } from '../../park/park-remote.token';
import { SITE_ADMIN } from '../website/site-admin.token';
import { QuickSearch, SEARCH_COPY } from './quick-search';
import { SearchSheet } from './search-sheet';

let harness: RouterTestingHarness;
let site: DemoSiteAdmin;
let n = 0;

async function settle(rounds = 25) {
  for (let i = 0; i < rounds; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await harness.fixture.whenStable();
    harness.fixture.detectChanges();
  }
}

/** The app on a page, with its search read, as this person has it. */
async function open(url = '/today', permissions?: readonly AppPermission[]) {
  const park = new DemoParkRemote();
  if (permissions) {
    park.me = async (): Promise<Me> => ({
      staffId: 'S-1',
      fullName: 'Ines K.',
      roleId: 'test',
      permissions: [...permissions],
    });
  }
  site = new DemoSiteAdmin(new Date(), () =>
    park.screenings().then((log) => log.screenings),
  );
  TestBed.configureTestingModule({
    providers: [
      provideRouter(GABES_ROUTES),
      { provide: PARK_REMOTE, useValue: park },
      { provide: PARK_DATABASE, useValue: new ParkDatabase(`search-${++n}`) },
      { provide: SITE_ADMIN, useValue: site },
    ],
  });
  TestBed.inject(PreferencesStore).setLanguage('en');
  harness = await RouterTestingHarness.create(url);
  await settle();
  const search = TestBed.inject(QuickSearch);
  await search.load();
  return { search, root: harness.fixture.nativeElement as HTMLElement };
}

/** The first answer to what is typed. */
function top(search: QuickSearch, typed: string) {
  search.query.set(typed);
  const part = search.found()[0];
  return part ? { group: part.group, ...part.list[0] } : null;
}

vi.setConfig({ testTimeout: 30_000 });
beforeEach(() => localStorage.clear());

describe('the quick search', () => {
  it('finds a booking by its code, however it is written', async () => {
    const { search } = await open();
    const booking = (await site.bookings()).find(
      (b) => b.screeningId === 'demo-screening-1',
    );
    const typed = booking!.code.toLowerCase().replace(/(.{4})/, '$1 ');
    expect(top(search, typed)).toMatchObject({
      group: 'people',
      title: booking!.name,
      code: booking!.code,
      link: ['/screenings', booking!.screeningId],
      params: { find: booking!.code },
    });
  });

  it('finds a request by its name and the end of its phone', async () => {
    const { search } = await open();
    const [request] = await site.requests();
    for (const typed of [request!.name, request!.phone!.slice(-6)]) {
      expect(top(search, typed)).toMatchObject({
        key: `request:${request!.id}`,
        link: ['/requests'],
        params: { view: 'requests', find: request!.ref },
      });
    }
  });

  it('puts the page whose name was typed first', async () => {
    const { search } = await open();
    expect(top(search, 'calendar')).toMatchObject({
      group: 'pages',
      link: ['/calendar'],
    });
    // A part of the Website page, straight to its tab.
    expect(top(search, 'questions')).toMatchObject({
      link: ['/website'],
      params: { tab: 'faq' },
    });
  });

  it('finds films, camps, guides, materials and what is built', async () => {
    const { search } = await open();
    expect(top(search, 'desert stars')).toMatchObject({
      group: 'planned',
      link: ['/screenings', 'demo-screening-2'],
    });
    search.query.set('ladder');
    const guides = search.found().find((p) => p.group === 'guides');
    expect(guides?.list.length).toBeGreaterThan(0);
    expect(guides?.list[0]?.link[0]).toMatch(/^\/guides\//);
  });

  it('finds the video that shows how to do it', async () => {
    const { search } = await open();
    search.query.set('plan a movie');
    const links = search
      .found()
      .flatMap((part) => part.list.map((x) => x.link.join('/')));
    expect(links).toContain('/guides/howto/movie-night');
  });

  it('finds who asked for a course, its dates and the course', async () => {
    const { search } = await open();
    // On a date: that date's page, at their request.
    expect(top(search, 'demf 24xy')).toMatchObject({
      group: 'people',
      link: ['/courses', 'demo-session-1'],
      params: { find: 'DEMF24XY' },
    });
    // With no date yet: the list of those who wait.
    expect(top(search, 'DEMF28XY')).toMatchObject({ link: ['/courses'] });
    search.query.set('height');
    const links = search.found().flatMap((p) => p.list.map((x) => x.link));
    expect(links).toContainEqual(['/courses', 'demo-session-2']);
    expect(links).toContainEqual(['/courses/course', 'demo-course-2']);
  });

  it('holds only what this person may open', async () => {
    const { search } = await open('/today', ['build.manage']);
    const [booking] = await site.bookings();
    expect(top(search, booking!.code)).toBeNull();
    search.query.set('calendar');
    expect(
      search.found().flatMap((p) => p.list.map((x) => x.link[0])),
    ).not.toContain('/calendar');
    expect(search.start().map((x) => x.link[0])).toEqual(['/today']);
  });

  it('says so when the bookings can’t be read, and still finds pages', async () => {
    const { search } = await open();
    vi.spyOn(site, 'requests').mockRejectedValue(new Error('broken'));
    await search.load();
    expect(search.missing()).toBe('failed');
    expect(search.reading()).toBe(false);
    expect(top(search, 'calendar')?.link).toEqual(['/calendar']);
    // What was read before is still there.
    vi.restoreAllMocks();
    const [request] = await site.requests();
    expect(top(search, request!.ref)?.title).toBe(request!.name);
  });

  it('opens the very card, glowing, whatever tab it is in', async () => {
    const { root } = await open();
    const answered = (await site.requests()).find((r) => r.status !== 'new')!;
    await harness.navigateByUrl(`/requests?find=${answered.ref}`);
    await settle();
    const card = root.querySelector<HTMLElement>('.ah-fix-on');
    expect(card?.textContent).toContain(answered.ref);
    expect(document.activeElement).toBe(card);

    // Asked again from the same page: the other tab, the other card.
    const [booking] = await site.bookings();
    await harness.navigateByUrl(
      `/requests?view=bookings&find=${booking!.code}`,
    );
    await settle();
    expect(root.querySelector('.ah-fix-on')?.textContent).toContain(
      booking!.code,
    );

    // A ticket the filters hide is still found: they are cleared.
    const find = root.querySelector<HTMLInputElement>('#ticket-find')!;
    find.value = 'nobody by this name';
    find.dispatchEvent(new Event('input'));
    await settle();
    expect(root.querySelector('ga-night-bookings li.card')).toBeNull();
    const other = (await site.bookings()).at(-1)!;
    await harness.navigateByUrl(`/requests?view=bookings&find=${other.code}`);
    await settle();
    expect(root.querySelector('.ah-fix-on')?.textContent).toContain(other.code);
  });

  it('goes from one film to another without leaving the page', async () => {
    const { root } = await open('/screenings/demo-screening-1');
    expect(root.querySelector('h1')?.textContent).toContain('The Oasis');
    await harness.navigateByUrl('/screenings/demo-screening-2');
    await settle();
    expect(root.querySelector('h1')?.textContent).toContain('Desert Stars');
  });
});

describe('the search’s sheet', () => {
  async function sheet() {
    const { search } = await open();
    const fixture = TestBed.createComponent(SearchSheet);
    fixture.componentRef.setInput('open', true);
    const root = fixture.nativeElement as HTMLElement;
    const draw = async () => {
      for (let i = 0; i < 10; i++) {
        await new Promise((resolve) => setTimeout(resolve, 0));
        fixture.detectChanges();
        await fixture.whenStable();
      }
    };
    document.body.append(root);
    await draw();
    const box = root.querySelector<HTMLInputElement>('#quick-search')!;
    const type = async (words: string) => {
      box.value = words;
      box.dispatchEvent(new Event('input'));
      await draw();
    };
    const press = (el: Element, key: string) =>
      el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    return { search, fixture, root, draw, box, type, press };
  }

  it('starts with the pages of every day, and says when nothing answers', async () => {
    const { root, type } = await sheet();
    expect(root.querySelectorAll('a.hit').length).toBeGreaterThan(4);
    await type('zzzzqqq');
    expect(root.querySelectorAll('a.hit')).toHaveLength(0);
    expect(root.querySelector('[role=status]')?.textContent).toContain(
      'Nothing for “zzzzqqq”.',
    );
  });

  it('opens the first answer on Enter, and closes', async () => {
    const { root, type, fixture } = await sheet();
    await type('calendar');
    root.querySelector('form')?.dispatchEvent(new Event('submit'));
    const router = TestBed.inject(Router);
    for (let i = 0; i < 400 && router.url !== '/calendar'; i++) await settle(1);
    expect(router.url).toBe('/calendar');
    expect(fixture.componentInstance.open()).toBe(false);
  });

  it('goes through the answers with the arrows, and shows more', async () => {
    const { root, box, type, press, draw } = await sheet();
    await type('demo');
    const hits = () => [...root.querySelectorAll<HTMLElement>('a.hit')];
    box.focus();
    press(box, 'ArrowDown');
    expect(document.activeElement).toBe(hits()[0]);
    press(hits()[0]!, 'ArrowDown');
    expect(document.activeElement).toBe(hits()[1]);
    press(hits()[1]!, 'ArrowUp');
    press(hits()[0]!, 'ArrowUp');
    expect(document.activeElement).toBe(box);

    const before = hits().length;
    const more = root.querySelector<HTMLButtonElement>('ga-more button');
    if (more) {
      more.click();
      await draw();
      expect(hits().length).toBeGreaterThan(before);
    }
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
    expect(shape(SEARCH_COPY.fr)).toEqual(shape(SEARCH_COPY.en));
    expect(shape(SEARCH_COPY.ar)).toEqual(shape(SEARCH_COPY.en));
  });
});
