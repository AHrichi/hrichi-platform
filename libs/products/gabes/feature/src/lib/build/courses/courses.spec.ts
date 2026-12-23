import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import {
  DemoCourses,
  DemoParkRemote,
  DemoSiteAdmin,
  ParkDatabase,
  RemoteError,
} from '@ah/products/gabes/data-access';
import { addDays, parkDay } from '@ah/products/gabes/domain';
import { PreferencesStore } from '@ah/shared/state';
import { vi } from 'vitest';
import { settled } from '../../../testing/settled';
import { GABES_ROUTES } from '../../gabes.routes';
import { PARK_DATABASE, PARK_REMOTE } from '../../park/park-remote.token';
import { SITE_ADMIN } from '../website/site-admin.token';
import { COURSE_REMOTE } from './course-remote.token';
import { COURSES_COPY } from './courses-i18n';

const DATE = '/courses/demo-session-1';
const PAST = '/courses/demo-session-0';
const today = () => parkDay(new Date());

let courses: DemoCourses;
let harness: RouterTestingHarness;
let n = 0;

async function settle(rounds = 25) {
  for (let i = 0; i < rounds; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await settled(harness);
    harness.fixture.detectChanges();
  }
}

async function open(path: string): Promise<HTMLElement> {
  TestBed.configureTestingModule({
    providers: [
      provideRouter(GABES_ROUTES),
      { provide: PARK_REMOTE, useValue: new DemoParkRemote() },
      {
        provide: PARK_DATABASE,
        useValue: new ParkDatabase(`courses-test-${++n}`),
      },
      { provide: SITE_ADMIN, useValue: new DemoSiteAdmin() },
      { provide: COURSE_REMOTE, useValue: courses },
    ],
  });
  TestBed.inject(PreferencesStore).setLanguage('en');
  harness = await RouterTestingHarness.create(path);
  await settle();
  return harness.fixture.nativeElement as HTMLElement;
}

const all = (root: ParentNode, selector: string) => [
  ...root.querySelectorAll<HTMLElement>(selector),
];
const label = (b: HTMLElement) =>
  b.getAttribute('aria-label') ?? b.textContent?.trim() ?? '';
const maybe = (root: ParentNode, name: string | RegExp) =>
  all(root, 'button, a, summary').find((b) =>
    typeof name === 'string' ? label(b) === name : name.test(label(b)),
  );
const button = (root: ParentNode, name: string | RegExp) => {
  const found = maybe(root, name);
  if (!found) throw new Error(`No button ${name}`);
  return found;
};
/** The box, list or choice with this label. */
const field = (root: ParentNode, name: string) => {
  const found = all(root, 'label').find((l) => l.textContent?.trim() === name);
  const box = found && document.getElementById(found.getAttribute('for') ?? '');
  if (!box) throw new Error(`No field ${name}`);
  return box as HTMLInputElement;
};
const type = (root: ParentNode, name: string, value: string) => {
  const box = field(root, name);
  box.value = value;
  box.dispatchEvent(new Event('input'));
};
/** One of the choices side by side. */
const choose = (root: ParentNode, name: string) => {
  const found = all(root, '[role="radio"], input[type="radio"]').find(
    (r) =>
      (r.getAttribute('aria-label') ?? r.textContent?.trim()) === name ||
      r.closest('label')?.textContent?.trim() === name,
  );
  if (!found) throw new Error(`No choice ${name}`);
  found.click();
};
const card = (root: ParentNode, text: string) => {
  const found = all(root, 'li.card, li').find((li) =>
    li.textContent?.includes(text),
  );
  if (!found) throw new Error(`No card ${text}`);
  return found;
};
const part = (root: HTMLElement, id: string) => {
  const found = root.querySelector(`#${id}`)?.closest('section');
  if (!found) throw new Error(`No part ${id}`);
  return found as HTMLElement;
};
/** The page with the paper-only parts left out. */
const screen = (root: HTMLElement) =>
  root.querySelector('.no-print') as HTMLElement;
const dateOf = async (id: string) =>
  (await courses.sessions()).find((s) => s.id === id);
const requestOf = async (id: string) =>
  (await courses.requests()).find((r) => r.id === id);

vi.setConfig({ testTimeout: 30_000 });
beforeEach(() => {
  localStorage.clear();
  courses = new DemoCourses();
});

describe('the dates', () => {
  it('shows who waits for a date first, then what is coming and what it needs', async () => {
    const root = await open('/courses');
    const waiting = part(root, 'courses-waiting');
    expect(all(waiting, 'li.card .who bdi').map((x) => x.textContent)).toEqual([
      'Démo · Association',
      'Démo · Karim',
    ]);
    expect(waiting.textContent).toContain('14 people');
    expect(waiting.textContent).toContain('in the afternoon');

    const cards = all(root, '.tabpanel > .cards .card');
    expect(cards).toHaveLength(4);
    expect(cards[0].textContent).toContain('4 of 12 places taken');
    expect(cards[0].textContent).toContain('1 request to answer');
    expect(cards[1].textContent).toContain('No instructor yet');
    expect(cards[3].textContent).toContain('One group’s own');
    // Past, and still something to say about it.
    expect(root.querySelector('.past summary')?.textContent).toContain('(1)');
    expect(root.querySelector('.past')?.textContent).toContain(
      'Say whether 1 person came',
    );
  });

  it('plans one from the calendar’s day, and says what is wrong first', async () => {
    const root = await open(`/courses?new=${addDays(today(), 40)}`);
    const form = root.querySelector('ga-session-form') as HTMLElement;
    expect(field(form, 'First day').value).toBe(addDays(today(), 40));
    type(form, 'From', '14:00');
    type(form, 'Until', '12:00');
    button(form, 'Plan it').click();
    await settle();
    expect(form.textContent).toContain('It ends before it begins.');

    type(form, 'Until', '17:00');
    type(form, 'Where', 'The hall');
    button(form, 'Plan it').click();
    await settle();
    expect(TestBed.inject(Router).url).toMatch(/^\/courses\/demo-session-new-/);
    const made = (await courses.sessions()).at(-1);
    expect(made).toMatchObject({
      courseId: 'demo-course-1',
      startsOn: addDays(today(), 40),
      startsAt: '14:00',
      endsAt: '17:00',
      place: 'The hall',
      kind: 'open',
    });
  });

  it('warns when the instructor or the room is taken at that time', async () => {
    const root = await open(`/courses?new=${addDays(today(), 9)}`);
    const form = root.querySelector('ga-session-form') as HTMLElement;
    type(form, 'Instructor', 'démo · formateur');
    await settle();
    expect(all(form, '.clash')[0]?.textContent).toContain(
      'The same instructor already has',
    );
    type(form, 'From', '13:00');
    type(form, 'Until', '15:00');
    await settle();
    expect(all(form, '.clash')).toHaveLength(0);
  });

  it('gives a date to someone who asked without one, with the message ready', async () => {
    const root = await open('/courses');
    const asked = () => card(part(root, 'courses-waiting'), 'Démo · Karim');
    button(asked(), 'Give them a date').click();
    await settle();
    const [first] = all(asked(), '.choose .line');
    expect(first.textContent).toContain('8 places left');
    first.click();
    await settle();
    expect(await requestOf('r8')).toMatchObject({
      sessionId: 'demo-session-2',
      status: 'confirmed',
    });
    const told = root.querySelector('.told') as HTMLElement;
    expect(told.textContent).toContain('Démo · Karim is confirmed');
    const link = button(told, 'Write on WhatsApp') as HTMLAnchorElement;
    // In the language they asked in.
    expect(decodeURIComponent(link.href)).toMatch(/[\u0600-\u06ff]/);
  });

  it('plans a group its own date from its request', async () => {
    const root = await open('/courses');
    const asked = () => card(root, 'Démo · Association');
    button(asked(), 'Give them a date').click();
    await settle();
    button(asked(), 'Plan a new date for them').click();
    await settle();
    const form = asked().querySelector('ga-session-form') as HTMLElement;
    expect(form.textContent).toContain('A date for Démo · Association');
    // The day they wished for, room for them all, and not on the website.
    expect(field(form, 'First day').value).toBe(addDays(today(), 20));
    expect(Number(field(form, 'Places').value)).toBeGreaterThanOrEqual(14);
    button(form, 'Plan it').click();
    await settle();
    const request = await requestOf('r7');
    expect(request?.status).toBe('confirmed');
    expect(await dateOf(request?.sessionId ?? '')).toMatchObject({
      kind: 'group',
      published: false,
    });
  });
});

describe('one date', () => {
  it('answers a request, and says so to them', async () => {
    const root = await open(DATE);
    const requests = part(root, 'course-requests');
    button(card(requests, 'Démo · Rim'), 'Confirm').click();
    await settle();
    expect((await requestOf('r5'))?.status).toBe('confirmed');
    expect(requests.textContent).toContain('Démo · Rim is confirmed');
    expect(screen(root).textContent).toContain('Nothing left to do.');
  });

  it('writes down who calls, for a group, with its price', async () => {
    const root = await open(DATE);
    const requests = part(root, 'course-requests');
    button(requests, 'Add someone who called').click();
    await settle();
    const form = requests.querySelector('ga-guest-form') as HTMLElement;
    choose(form, 'A group');
    await settle();
    button(form, 'Add them').click();
    await settle();
    expect(form.textContent).toContain('Write the group’s name.');
    type(form, 'Company, school or association', 'Lycée');
    type(form, 'Name', 'Hela');
    type(form, 'People', '8');
    button(form, 'Add them').click();
    await settle();
    const made = (await courses.requests()).find(
      (r) => r.organisation === 'Lycée',
    );
    expect(made).toMatchObject({
      name: 'Hela',
      people: 8,
      who: 'group',
      source: 'team',
      status: 'confirmed',
      totalMillimes: 350_000,
      sessionId: 'demo-session-1',
    });
  });

  it('shows the request the search asked for, glowing', async () => {
    const wanted = await requestOf('r4');
    const root = await open(`${DATE}?find=${wanted?.ref}`);
    expect(root.querySelector('.ah-fix-on')?.textContent).toContain(
      'Démo · Yassine',
    );
  });

  it('asks before calling it off; those people then wait for a date', async () => {
    const root = await open(DATE);
    button(screen(root), 'Call it off').click();
    await settle();
    expect(root.querySelector('.confirm')?.textContent).toContain(
      '4 people expect it',
    );
    expect((await dateOf('demo-session-1'))?.cancelled).toBe(false);
    button(root, 'Yes, call it off').click();
    await settle();
    expect((await dateOf('demo-session-1'))?.cancelled).toBe(true);
    expect(screen(root).textContent).toContain('visitors can’t choose it');

    await harness.navigateByUrl('/courses');
    await settle();
    expect(part(root, 'courses-waiting').textContent).toContain('Démo · Amel');
  });

  it('says who came, then gives and prints certificates of attendance', async () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => undefined);
    const root = await open(PAST);
    const names = part(root, 'course-names');
    expect(names.textContent).toContain('2 of 3 came');
    // The one nobody spoke of didn't come.
    choose(card(names, 'Démo · Hedi'), 'Absent');
    await settle();
    button(names, 'Give 2 certificates').click();
    await settle();
    const given = (await courses.persons(['demo-session-0'])).filter(
      (p) => p.certificateNo,
    );
    expect(given.map((p) => p.fullName).sort()).toEqual([
      'Démo · Leïla',
      'Démo · Sami',
    ]);

    button(names, 'Print the 2 certificates').click();
    await settle();
    expect(print).toHaveBeenCalledTimes(1);
    const pages = all(root, 'ga-course-certificates .page');
    expect(pages).toHaveLength(2);
    // In their language, saying only that they were there.
    expect(pages[0].getAttribute('lang')).toBe('fr');
    expect(pages[0].textContent).toContain(COURSES_COPY.fr.certificate.title);
    expect(pages[0].textContent).toContain(COURSES_COPY.fr.certificate.only);
    expect(pages.map((p) => p.textContent).join()).toContain(
      given[0].certificateNo ?? 'none',
    );
    print.mockRestore();
  });

  it('gives no certificate before the last day', async () => {
    const root = await open(DATE);
    const names = part(root, 'course-names');
    expect(names.textContent).toContain('From the first day, say here who');
    expect(names.textContent).toContain('from the last day on');
    expect(maybe(names, /^Give /)).toBeUndefined();
  });

  it('takes a pasted list of names, no more than the people expected', async () => {
    const root = await open('/courses/demo-session-4');
    const names = part(root, 'course-names');
    const list = Array.from({ length: 11 }, (_, i) => `Pupil ${i + 1}`);
    type(names, 'Add names', list.join('\n'));
    await settle();
    expect(names.textContent).toContain('One name too many.');
    expect(maybe(names, 'Save the names')).toBeUndefined();
    type(names, 'Add names', list.slice(0, 10).join('\n'));
    await settle();
    button(names, 'Save the names').click();
    await settle();
    expect(await courses.persons(['demo-session-4'])).toHaveLength(10);
  });

  it('prints the list to sign, only those confirmed', async () => {
    const root = await open(DATE);
    const sheet = root.querySelector('ga-session-sheet') as HTMLElement;
    const rows = all(sheet, 'tbody tr');
    expect(rows).toHaveLength(3); // two for Amel, one for Yassine
    expect(sheet.textContent).not.toContain('Démo · Rim');
  });

  it('says when there is no signal, and changes nothing', async () => {
    const root = await open(DATE);
    vi.spyOn(courses, 'changeRequest').mockRejectedValue(
      new RemoteError('offline', 'x'),
    );
    button(part(root, 'course-requests'), 'Confirm').click();
    await settle();
    expect(root.querySelector('[role="alert"]')?.textContent).toMatch(
      /connection/i,
    );
    expect((await requestOf('r5'))?.status).toBe('new');
  });

  it('says when a date isn’t there', async () => {
    const root = await open('/courses/nope');
    expect(root.textContent).toContain('This date doesn’t exist.');
  });
});

describe('what the park teaches', () => {
  const write = (root: HTMLElement, name: string, value: string) => {
    const group = all(root, 'ga-loc-field').find((f) =>
      f.textContent?.includes(name),
    );
    const box = group?.querySelector<HTMLInputElement>('[id$="-en"]');
    if (!box) throw new Error(`No text ${name}`);
    box.value = value;
    box.dispatchEvent(new Event('input'));
  };
  const flip = (root: HTMLElement, name: string) => {
    const found = all(root, '[role="switch"]').find((s) =>
      s.closest('ah-switch')?.textContent?.includes(name),
    );
    if (!found) throw new Error(`No switch ${name}`);
    found.click();
  };

  it('adds a new kind of course, which needs its own words to be shown', async () => {
    const root = await open('/courses?tab=courses');
    button(root, 'Add a course').click();
    await settle();
    expect(TestBed.inject(Router).url).toBe('/courses/course/new');
    // Never a ready-made text: the page says whose words they are.
    expect(root.textContent).toContain('The app never fills in');
    write(root, 'Name of the course', 'Rope rescue');
    flip(root, 'Show it on the website');
    type(root, 'Price per person (DT)', '45,5');
    await settle();
    button(root, 'Save the course').click();
    await settle();
    expect(root.textContent).toContain('Before visitors see it, write');
    expect((await courses.courses()).some((c) => c.title.en)).toBe(true);
    expect(
      (await courses.courses()).some((c) => c.title.en === 'Rope rescue'),
    ).toBe(false);

    write(root, 'In a sentence or two', 'What the owner wrote.');
    await settle();
    button(root, 'Save the course').click();
    await settle();
    const made = (await courses.courses()).find(
      (c) => c.title.en === 'Rope rescue',
    );
    expect(made).toMatchObject({
      slug: 'rope-rescue',
      published: true,
      personMillimes: 45_500,
      groupMillimes: null,
      certificate: true,
    });
    expect(TestBed.inject(Router).url).toBe(`/courses/course/${made?.id}`);
    expect(root.textContent).toContain('Saved.');
  });

  it('refuses a price or a length that isn’t one', async () => {
    const root = await open('/courses/course/demo-course-1');
    type(root, 'Price per person (DT)', 'forty');
    type(root, 'Length, in hours', 'a day');
    await settle();
    button(root, 'Save the course').click();
    await settle();
    const alert = root.querySelector('[role="alert"]');
    expect(alert?.textContent).toContain('A price in dinars');
    expect(alert?.textContent).toContain('A length in hours');
    expect((await courses.courses())[0].personMillimes).toBe(40_000);
  });

  it('asks before leaving what isn’t saved', async () => {
    const root = await open('/courses/course/demo-course-1');
    type(root, 'Note for the team', 'Bring the dummy');
    await settle();
    void harness.navigateByUrl('/courses');
    await settle();
    expect(TestBed.inject(Router).url).toBe('/courses/course/demo-course-1');
    expect(document.querySelector('dialog[open], [role="dialog"]')).not.toBe(
      null,
    );
  });

  it('stops giving one: off the list and the website, its dates kept', async () => {
    const root = await open('/courses/course/demo-course-1');
    button(root, 'Stop giving it').click();
    await settle();
    expect((await courses.courses())[0]).toMatchObject({
      archived: true,
      published: false,
    });
    expect(await courses.sessions()).toHaveLength(5);
    await harness.navigateByUrl('/courses?tab=courses');
    await settle();
    expect(root.querySelector('.past summary')?.textContent).toContain('(1)');
  });

  it('puts them in the order visitors see', async () => {
    const root = await open('/courses?tab=courses');
    const second = all(root, 'ah-reorder-list li')[1];
    button(second, /Move up/).click();
    await settle();
    expect((await courses.courses()).map((c) => c.id)).toEqual([
      'demo-course-2',
      'demo-course-1',
      'demo-course-3',
    ]);
  });

  it('starts with the courses when there are none, not with empty dates', async () => {
    vi.spyOn(courses, 'courses').mockResolvedValue([]);
    vi.spyOn(courses, 'sessions').mockResolvedValue([]);
    vi.spyOn(courses, 'requests').mockResolvedValue([]);
    const root = await open('/courses');
    expect(root.textContent).toContain('No course yet');
    expect(maybe(root, 'Add a course')).toBeDefined();
  });
});

describe('the words', () => {
  it('are there in the three languages, none left out', () => {
    const shape = (v: unknown): unknown =>
      typeof v === 'object' && v
        ? Object.fromEntries(
            Object.entries(v)
              .sort(([a], [b]) => a.localeCompare(b))
              .map(([k, x]) => [k, shape(x)]),
          )
        : typeof v;
    const en = shape(COURSES_COPY.en);
    expect(shape(COURSES_COPY.fr)).toEqual(en);
    expect(shape(COURSES_COPY.ar)).toEqual(en);
  });
});
