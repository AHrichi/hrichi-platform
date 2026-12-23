import { Location } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import {
  type CalendarRemote,
  DemoCalendar,
  DemoCamps,
  DemoCourses,
  DemoParkRemote,
  DemoSiteAdmin,
  ParkDatabase,
  RemoteError,
} from '@ah/products/gabes/data-access';
import {
  addDays,
  type CalendarItem,
  type ParkCalendar,
  parkDay,
  type PlannedEvent,
  type PlannedVisit,
} from '@ah/products/gabes/domain';
import { PreferencesStore } from '@ah/shared/state';
import { shiftMonth } from '@ah/ui';
import { vi } from 'vitest';
import { GABES_ROUTES } from '../../gabes.routes';
import { PARK_DATABASE, PARK_REMOTE } from '../../park/park-remote.token';
import { CAMP_REMOTE } from '../camps/camp-store';
import { COURSE_REMOTE } from '../courses/course-remote.token';
import { SITE_ADMIN } from '../website/site-admin.token';
import { CALENDAR_COPY } from './calendar-i18n';
import { CALENDAR_REMOTE, CalendarStore, monthsIn } from './calendar-store';

const today = () => parkDay(new Date());
const inDays = (n: number) => addDays(today(), n);

let remote: CalendarRemote;
let courses: DemoCourses;
let harness: RouterTestingHarness;
let n = 0;

async function settle(rounds = 20) {
  for (let i = 0; i < rounds; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await harness.fixture.whenStable();
    harness.fixture.detectChanges();
  }
}

/** The demo park behind the calendar, or `with` in its place. */
function provide(instead: CalendarRemote | null = null) {
  const park = new DemoParkRemote();
  const site = new DemoSiteAdmin();
  const camps = new DemoCamps();
  courses = new DemoCourses();
  // A calendar of a test's own: nobody waits for a course date besides.
  if (instead) vi.spyOn(courses, 'waiting').mockResolvedValue(0);
  remote = instead ?? new DemoCalendar({ park, site, camps, courses });
  TestBed.configureTestingModule({
    providers: [
      provideRouter(GABES_ROUTES),
      { provide: PARK_REMOTE, useValue: park },
      { provide: PARK_DATABASE, useValue: new ParkDatabase(`calendar-${++n}`) },
      { provide: SITE_ADMIN, useValue: site },
      { provide: CAMP_REMOTE, useValue: camps },
      { provide: COURSE_REMOTE, useValue: courses },
      { provide: CALENDAR_REMOTE, useValue: remote },
    ],
  });
  TestBed.inject(PreferencesStore).setLanguage('en');
}

async function open(path = '/calendar', instead: CalendarRemote | null = null) {
  provide(instead);
  harness = await RouterTestingHarness.create();
  // As the app does when it starts: the phone's Back is heard.
  TestBed.inject(Router).setUpLocationChangeListener();
  await harness.navigateByUrl(path);
  await settle();
  return harness.fixture.nativeElement as HTMLElement;
}

const visit = (over: Partial<PlannedVisit> = {}): PlannedVisit => ({
  type: 'visit',
  id: 'v1',
  title: 'Amira',
  from: inDays(0),
  to: inDays(0),
  at: null,
  until: null,
  people: 6,
  cancelled: false,
  ref: 'ABCDEFGH',
  kind: 'family',
  status: 'new',
  slot: 'morning',
  activities: ['escalade'],
  phone: '+21620123456',
  note: 'With a pram',
  staffNote: '',
  lang: 'fr',
  source: 'online',
  nights: null,
  campId: null,
  ...over,
});
const event = (over: Partial<PlannedEvent> = {}): PlannedEvent => ({
  type: 'event',
  id: 'e1',
  title: 'Concert',
  from: inDays(0),
  to: inDays(0),
  at: '19:00',
  until: '22:00',
  people: 0,
  cancelled: false,
  kind: 'public',
  place: '',
  note: '',
  ...over,
});

/** A calendar of these items, kept in memory. */
class Fixed implements CalendarRemote {
  readonly calls: string[] = [];
  fails: RemoteError | null = null;
  constructor(public items: CalendarItem[]) {}
  async load(from: string, to: string): Promise<ParkCalendar> {
    this.calls.push(`${from}..${to}`);
    if (this.fails) throw this.fails;
    return {
      from,
      to,
      items: this.items.filter((i) => i.from <= to && i.to >= from),
      week: [],
      exceptions: [],
    };
  }
  addEvents = vi.fn(async () => undefined);
  saveEvent = vi.fn(async () => undefined);
  deleteEvent = vi.fn(async () => undefined);
  addBooking = vi.fn(async () => undefined);
  changeVisit = vi.fn<CalendarRemote['changeVisit']>(async (id, change) => {
    this.items = this.items.map((i) =>
      i.id === id && i.type === 'visit'
        ? {
            ...i,
            status: change.status ?? i.status,
            cancelled: (change.status ?? i.status) === 'declined',
            staffNote: change.staffNote ?? i.staffNote,
            from: change.day ?? i.from,
            to: change.day ?? i.to,
            at: change.at === undefined ? i.at : change.at,
          }
        : i,
    );
  });
  move = vi.fn<CalendarRemote['move']>(async (item, day, at) => {
    this.items = this.items.map((i) =>
      i.id === item.id ? { ...i, from: day, to: day, at: at ?? i.at } : i,
    ) as CalendarItem[];
  });
}

const all = (root: ParentNode, selector: string) => [
  ...root.querySelectorAll<HTMLElement>(selector),
];
const nameOf = (b: HTMLElement) =>
  (b.getAttribute('aria-label') ?? b.textContent ?? '')
    .replace(/\s+/g, ' ')
    .trim();
const button = (root: ParentNode, name: string | RegExp) => {
  const found = all(root, 'button, a, summary').find((b) =>
    typeof name === 'string' ? nameOf(b) === name : name.test(nameOf(b)),
  );
  if (!found) {
    throw new Error(
      `No button ${name}: ${all(root, 'button, a').map(nameOf).join(' | ')}`,
    );
  }
  return found;
};
const type = (root: ParentNode, id: string, value: string) => {
  const box = root.querySelector<HTMLInputElement>(`#${id}`);
  if (!box) throw new Error(`No box ${id}`);
  box.value = value;
  box.dispatchEvent(new Event('input'));
};
const dayButton = (root: ParentNode, day: string) => {
  const found = root.querySelector<HTMLElement>(`[data-day="${day}"]`);
  if (!found) throw new Error(`No day ${day}`);
  return found;
};
const beside = (root: ParentNode) =>
  root.querySelector('.beside') as HTMLElement;
const controls = (root: ParentNode) =>
  root.querySelector('.controls') as HTMLElement;
const dialog = (root: ParentNode) =>
  root.querySelector('ga-calendar-screen dialog') as HTMLDialogElement;
const lines = (root: ParentNode) =>
  all(root, 'ga-calendar-item .name').map((x) => x.textContent?.trim());
const url = () => TestBed.inject(Router).url;

beforeAll(() => {
  const proto = HTMLDialogElement.prototype as HTMLDialogElement & {
    showModal?: () => void;
  };
  proto.showModal ??= function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  proto.close ??= function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  };
});
beforeEach(() => localStorage.clear());

describe('going round the calendar', () => {
  it('shows today and what is on it, films, camps and bookings together', async () => {
    const root = await open();
    expect(root.querySelector('h1')?.textContent).toBe('Calendar');
    expect(beside(root).textContent).toContain('Today');
    expect(lines(beside(root))).toContain('Demo film: The Oasis');
    const tones = new Set(
      all(root, '.bar').map((b) => b.getAttribute('data-tone')),
    );
    expect(tones.size).toBeGreaterThan(1);
  });

  it('opens a day with a tap, and says it all in the day’s name', async () => {
    const day = inDays(1);
    const root = await open(
      '/calendar',
      new Fixed([
        event({ from: day, to: day }),
        visit({ from: day, to: day, status: 'confirmed' }),
      ]),
    );
    expect(beside(root).textContent).toContain('Nothing planned.');
    // Tomorrow may be drawn in this month's last week.
    dayButton(root, day).click();
    await settle();
    expect(lines(beside(root))).toEqual(['Amira', 'Concert']);
    expect(beside(root).textContent).toContain('6 people expected');
    expect(nameOf(dayButton(root, day))).toMatch(
      /2 planned: Amira, 19:00 Concert$/,
    );
    expect(url()).toBe(`/calendar?day=${day}`);
  });

  it('turns the month, and comes back to today', async () => {
    const root = await open();
    const heading = () => root.querySelector('.period')?.textContent;
    const first = heading();
    button(root, 'Next month').click();
    await settle();
    expect(heading()).not.toBe(first);
    const next = `${shiftMonth(today(), 1).slice(0, 7)}-01`;
    expect(url()).toBe(`/calendar?day=${next}`);
    const back = button(controls(root), 'Today') as HTMLButtonElement;
    expect(back.disabled).toBe(false);
    back.click();
    await settle();
    expect(heading()).toBe(first);
    expect(url()).toBe('/calendar');
    expect(
      (button(controls(root), 'Today') as HTMLButtonElement).disabled,
    ).toBe(true);
  });

  it('shows a week or a list, and remembers which', async () => {
    const root = await open(
      '/calendar',
      new Fixed([event(), event({ id: 'e0', title: 'Past', ...past() })]),
    );
    const radio = (name: string) =>
      all(root, '[role=radio]')
        .find((r) => nameOf(r) === name)
        ?.click();
    radio('Week');
    await settle();
    expect(all(root, '.week ga-calendar-day')).toHaveLength(7);
    button(root, 'Next week').click();
    await settle();
    expect(url()).toContain('day=');
    button(controls(root), 'Today').click();
    radio('List');
    await settle();
    expect(lines(root.querySelector('.list') as HTMLElement)).toContain(
      'Concert',
    );
    expect(localStorage.getItem('gabes-calendar-view')).toBe('list');
  });

  it('leaves a kind out, and says so where that hides something', async () => {
    const root = await open('/calendar', new Fixed([event()]));
    expect(all(root, '.bar')).toHaveLength(1);
    button(root, 'Events').click();
    await settle();
    expect(all(root, '.bar')).toHaveLength(0);
    expect(beside(root).textContent).toContain('Nothing with these filters.');
    expect(localStorage.getItem('gabes-calendar-hidden')).toBe('["event"]');
    button(beside(root), 'Show everything').click();
    await settle();
    expect(lines(beside(root))).toEqual(['Concert']);
  });

  it('keeps what was called off out of sight until asked', async () => {
    const root = await open(
      '/calendar',
      new Fixed([visit({ status: 'declined', cancelled: true })]),
    );
    expect(all(root, '.bar')).toHaveLength(0);
    const box = root.querySelector<HTMLInputElement>('.filters .check input');
    box?.click();
    await settle();
    expect(beside(root).textContent).toContain('Declined');
    expect(root.querySelector('.bar.is-cancelled')).not.toBeNull();
  });

  it('puts what waits for someone at the top', async () => {
    const root = await open(
      '/calendar',
      new Fixed([visit(), visit({ id: 'v2', status: 'confirmed' })]),
    );
    const looks = root.querySelector('.looks') as HTMLElement;
    expect(looks.querySelector('summary')?.textContent).toBe(
      '1 thing to look at',
    );
    expect(looks.textContent).toContain('Waiting for an answer');
    button(looks, /Amira/).click();
    await settle();
    expect(dialog(root).open).toBe(true);
  });
});

function past() {
  const day = inDays(-1);
  return { from: day, to: day };
}

describe('one item, opened', () => {
  it('answers a booking on the spot, then offers WhatsApp', async () => {
    const fixed = new Fixed([visit()]);
    const root = await open('/calendar', fixed);
    button(beside(root), /Amira/).click();
    await settle();
    const sheet = dialog(root);
    expect(sheet.querySelector('h2')?.textContent).toBe('Amira');
    expect(sheet.textContent).toContain('6 people · Family');
    expect(sheet.textContent).toContain('With a pram');
    expect(url()).toContain('open=visit:v1');
    // It opens on its text, not on a button further down.
    expect(document.activeElement?.classList.contains('sheet')).toBe(true);

    type(sheet, 'calendar-note', 'Bring the big helmet');
    button(sheet, 'Confirm').click();
    await settle();
    expect(fixed.changeVisit).toHaveBeenCalledWith('v1', {
      status: 'confirmed',
      staffNote: 'Bring the big helmet',
    });
    expect(sheet.textContent).toContain('Confirmed');
    expect(sheet.textContent).toContain('Saved.');
    const wa = button(sheet, 'Write on WhatsApp') as HTMLAnchorElement;
    expect(decodeURIComponent(wa.href)).toMatch(/Bonjour Amira.*confirmée/);
  });

  it('closes with the phone’s Back, and stays on the day', async () => {
    const root = await open('/calendar', new Fixed([visit()]));
    button(beside(root), /Amira/).click();
    await settle();
    expect(dialog(root).open).toBe(true);
    TestBed.inject(Location).back();
    await settle();
    expect(dialog(root).open).toBe(false);
    expect(url()).toBe('/calendar');
    // Closed with its own button: the same address, no step left over.
    button(beside(root), /Amira/).click();
    await settle();
    button(dialog(root), 'Close').click();
    await settle();
    expect(dialog(root).open).toBe(false);
    expect(url()).toBe('/calendar');
  });

  it('opens from a link, on its day', async () => {
    const day = inDays(40);
    const root = await open(
      `/calendar?day=${day}&open=event:e1`,
      new Fixed([event({ from: day, to: day })]),
    );
    expect(dialog(root).open).toBe(true);
    expect(dialog(root).querySelector('h2')?.textContent).toBe('Concert');
    button(dialog(root), 'Close').click();
    await settle();
    expect(url()).toBe(`/calendar?day=${day}`);
  });

  it('asks before it deletes an event', async () => {
    const fixed = new Fixed([event()]);
    const root = await open('/calendar', fixed);
    button(beside(root), /Concert/).click();
    await settle();
    button(dialog(root), 'Delete').click();
    await settle();
    expect(fixed.deleteEvent).not.toHaveBeenCalled();
    fixed.items = [];
    button(dialog(root), 'Yes, delete it').click();
    await settle();
    expect(fixed.deleteEvent).toHaveBeenCalledWith('e1');
    expect(dialog(root).open).toBe(false);
    expect(root.querySelector('.says')?.textContent).toContain(
      'Event deleted.',
    );
    expect(beside(root).textContent).toContain('Nothing planned.');
  });

  it('keeps what was typed when there is no signal', async () => {
    const fixed = new Fixed([visit()]);
    fixed.changeVisit.mockRejectedValueOnce(new RemoteError('offline', 'x'));
    const root = await open('/calendar', fixed);
    button(beside(root), /Amira/).click();
    await settle();
    type(dialog(root), 'calendar-note', 'Typed');
    button(dialog(root), 'Decline').click();
    await settle();
    expect(dialog(root).querySelector('[role=alert]')?.textContent).toContain(
      'No connection: nothing was changed.',
    );
    expect(
      dialog(root).querySelector<HTMLTextAreaElement>('#calendar-note')?.value,
    ).toBe('Typed');
  });
});

describe('moving', () => {
  it('says who expects the old day, moves it, and says to tell them', async () => {
    const fixed = new Fixed([
      visit({ status: 'confirmed' }),
      event({ id: 'e2', title: 'Works', from: inDays(45), to: inDays(45) }),
    ]);
    const root = await open('/calendar', fixed);
    button(beside(root), /Amira/).click();
    await settle();
    button(dialog(root), 'Change day or time').click();
    await settle();
    type(dialog(root), 'move-day', inDays(-3));
    await settle();
    button(dialog(root), 'Move it').click();
    await settle();
    expect(fixed.changeVisit).not.toHaveBeenCalled();
    expect(dialog(root).textContent).toContain('Choose today or a later day.');

    type(dialog(root), 'move-day', inDays(45));
    type(dialog(root), 'move-time', '10:30');
    await settle();
    expect(dialog(root).textContent).toContain('6 people have booked');
    // What else is on, though that month was never on screen.
    expect(dialog(root).querySelector('.others')?.textContent).toContain(
      'Works',
    );
    button(dialog(root), 'Move it').click();
    await settle();
    expect(fixed.changeVisit).toHaveBeenCalledWith('v1', {
      day: inDays(45),
      at: '10:30',
      slot: 'morning',
    });
    // The sheet stays, on the item where it now is, with who to tell.
    expect(dialog(root).open).toBe(true);
    expect(dialog(root).textContent).toContain('tell them');
    expect(dialog(root).textContent).toContain('10:30');
    button(dialog(root), 'Close').click();
    await settle();
    expect(lines(beside(root))).toEqual(['Amira', 'Works']);
    expect(url()).toBe(`/calendar?day=${inDays(45)}`);
  });

  it('puts it back with one tap when nobody was expecting it', async () => {
    const fixed = new Fixed([event()]);
    const root = await open('/calendar', fixed);
    button(beside(root), /Concert/).click();
    await settle();
    button(dialog(root), 'Move').click();
    await settle();
    type(dialog(root), 'move-day', inDays(2));
    await settle();
    button(dialog(root), 'Move it').click();
    await settle();
    expect(dialog(root).open).toBe(false);
    const says = root.querySelector('.says') as HTMLElement;
    expect(says.textContent).toContain('“Concert” is now on');
    // No signal: it says so, and the button stays.
    fixed.saveEvent.mockRejectedValueOnce(new RemoteError('offline', 'x'));
    button(says, 'Undo').click();
    await settle();
    expect(says.textContent).toContain('No connection: nothing was changed.');
    fixed.saveEvent.mockImplementationOnce(async () => {
      fixed.items = [event()];
    });
    button(says, 'Undo').click();
    await settle();
    expect(says.textContent).toContain('Put back.');
    expect(lines(beside(root))).toEqual(['Concert']);
    expect(url()).toBe('/calendar');
  });
});

describe('adding', () => {
  it('writes a booking down, saying what is missing first', async () => {
    const root = await open();
    const add = vi.spyOn(remote, 'addBooking');
    button(root, 'Add').click();
    await settle();
    button(dialog(root), /^Booking/).click();
    await settle();
    // The dialog's new content takes the focus.
    expect(document.activeElement?.id).toBe('booking-name');
    button(dialog(root), 'Save the booking').click();
    await settle();
    expect(add).not.toHaveBeenCalled();
    expect(dialog(root).textContent).toContain('Write a name.');

    type(dialog(root), 'booking-name', 'Lycée');
    type(dialog(root), 'booking-day', inDays(1));
    type(dialog(root), 'booking-time', '09:30');
    await settle();
    button(dialog(root), 'Save the booking').click();
    await settle();
    expect(add).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Lycée',
        at: '09:30',
        slot: 'morning',
        phone: null,
      }),
    );
    expect(dialog(root).open).toBe(false);
    expect(lines(beside(root))).toContain('Lycée');
    expect(url()).toBe(`/calendar?day=${inDays(1)}`);
  });

  it('adds an event every week, each on its own', async () => {
    const fixed = new Fixed([]);
    const root = await open('/calendar?open=event', fixed);
    type(dialog(root), 'event-title', 'Training');
    type(dialog(root), 'event-from', inDays(1));
    type(dialog(root), 'event-repeat', '2');
    await settle();
    expect(dialog(root).textContent).toContain('3 in all');
    button(dialog(root), 'Save the event').click();
    await settle();
    const [events] = fixed.addEvents.mock.calls[0] as unknown as [
      { from: string; to: string }[],
    ];
    expect(events.map((e) => [e.from, e.to])).toEqual(
      [1, 8, 15].map((d) => [inDays(d), inDays(d)]),
    );
  });

  it('offers a movie night and a camp with the day filled in', async () => {
    const day = inDays(3);
    const root = await open(`/calendar?day=${day}&open=add`);
    const film = button(dialog(root), /^Movie night/) as HTMLAnchorElement;
    expect(film.getAttribute('href')).toBe(
      `/screenings?new=${day}&back=${day}`,
    );
    film.click();
    await settle();
    const start = root.querySelector<HTMLInputElement>('#show-start');
    expect(start?.value).toBe(`${day}T20:30`);
    type(root, 'show-title', 'Sa7bak Rajel');
    type(root, 'show-capacity', '60');
    button(root, 'Save the movie night').click();
    await settle();
    // Saved: back on the calendar, with the film on its day.
    expect(url()).toBe(`/calendar?day=${day}`);
    expect(lines(beside(root))).toContain('Sa7bak Rajel');
  });

  it('never puts a new thing on a day that has passed', async () => {
    const root = await open(`/calendar?day=${inDays(-1)}&open=visit`);
    expect(
      dialog(root).querySelector<HTMLInputElement>('#booking-day')?.value,
    ).toBe(today());
  });
});

describe('with no signal, or slow answers', () => {
  it('says so, draws the month all the same, and tries again', async () => {
    const fixed = new Fixed([event()]);
    fixed.fails = new RemoteError('offline', 'x');
    const root = await open('/calendar', fixed);
    expect(root.querySelector('.trouble')?.textContent).toContain(
      'No connection.',
    );
    expect(all(root, '[data-day]').length).toBeGreaterThan(27);
    expect(beside(root).textContent).not.toContain('Nothing planned.');
    fixed.fails = null;
    button(root, 'Try again').click();
    await settle();
    expect(root.querySelector('.trouble')).toBeNull();
    expect(lines(beside(root))).toEqual(['Concert']);
  });

  it('keeps what it had, and says from when', async () => {
    const fixed = new Fixed([event()]);
    const root = await open('/calendar', fixed);
    fixed.fails = new RemoteError('offline', 'x');
    await TestBed.inject(CalendarStore).refresh();
    await settle();
    expect(root.querySelector('.trouble')?.textContent).toMatch(
      /This is how it was at \d\d:\d\d/,
    );
    expect(lines(beside(root))).toEqual(['Concert']);
  });

  it('never lets an older answer replace a newer one', async () => {
    const answers: ((c: ParkCalendar) => void)[] = [];
    const slow = new Fixed([]);
    slow.load = (from, to) =>
      new Promise((resolve) =>
        answers.push((c) => resolve({ ...c, from, to })),
      );
    provide(slow);
    const store = TestBed.inject(CalendarStore);
    const empty = { from: '', to: '', items: [], week: [], exceptions: [] };
    store.show(today(), today());
    const first = store.need(today());
    // Already asked for: not asked for twice.
    void store.need(today());
    expect(answers).toHaveLength(1);
    const second = store.refresh();
    expect(answers).toHaveLength(2);
    answers[1]?.({ ...empty, items: [event({ title: 'Newer' })] });
    await second;
    answers[0]?.({ ...empty, items: [event({ title: 'Older' })] });
    await first;
    expect(store.all().map((i) => i.title)).toEqual(['Newer']);
    expect(store.loading()).toBe(false);
  });

  it('asks for at most five months at once, even far apart', async () => {
    const fixed = new Fixed([]);
    provide(fixed);
    const store = TestBed.inject(CalendarStore);
    await store.need('2027-01-10', '2027-11-20');
    expect(fixed.calls).toEqual([
      '2027-01-01..2027-05-31',
      '2027-06-01..2027-10-31',
      '2027-11-01..2027-11-30',
    ]);
    // Known and fresh: nothing to ask.
    await store.need('2027-02-01', '2027-03-01');
    expect(fixed.calls).toHaveLength(3);
    expect(monthsIn('2026-12-31', '2027-02-01')).toEqual([
      '2026-12',
      '2027-01',
      '2027-02',
    ]);
  });

  it('forgets what moved away or went', async () => {
    const day = '2027-01-31';
    const fixed = new Fixed([
      event({ from: day, to: '2027-02-02' }),
      event({ id: 'e2', title: 'Other', from: '2027-02-10', to: '2027-02-10' }),
    ]);
    provide(fixed);
    const store = TestBed.inject(CalendarStore);
    await store.need('2027-01-01', '2027-02-28');
    expect(store.all()).toHaveLength(2);
    // Deleted by someone else; only February is read again.
    fixed.items = fixed.items.slice(1);
    await store.need('2027-02-01', '2027-02-01', true);
    expect(store.all().map((i) => i.id)).toEqual(['e2']);
  });
});

describe('on Today', () => {
  const section = (root: ParentNode, id: string) =>
    root.querySelector(`#${id}`)?.closest('section') as HTMLElement;

  it('answers a booking from there, with WhatsApp ready and a way back', async () => {
    const fixed = new Fixed([
      visit({ from: inDays(3), to: inDays(3) }),
      event(),
      event({ id: 'e9', title: 'Later', from: inDays(5), to: inDays(5) }),
    ]);
    const root = await open('/today', fixed);
    const needs = section(root, 'needs-title');
    expect(needs.textContent).toContain('Needs you');
    expect(needs.textContent).toContain('Waiting for an answer');
    expect(lines(section(root, 'on-today-title'))).toEqual(['Concert']);
    expect(lines(section(root, 'coming-up-title'))).toEqual(['Amira', 'Later']);

    button(needs, 'Confirm').click();
    await settle();
    expect(fixed.changeVisit).toHaveBeenCalledWith('v1', {
      status: 'confirmed',
    });
    expect(needs.textContent).toContain('Amira: confirmed.');
    const wa = button(needs, 'Write on WhatsApp') as HTMLAnchorElement;
    expect(decodeURIComponent(wa.href)).toMatch(/Bonjour Amira.*confirmée/);
    expect(needs.textContent).toContain('Nobody is waiting for you.');

    button(needs, 'Undo').click();
    await settle();
    expect(needs.textContent).toContain(
      'Amira is waiting for an answer again.',
    );
    expect(needs.querySelectorAll('.need')).toHaveLength(1);
  });

  it('leads each thing that needs someone to where it is done', async () => {
    const root = await open('/today');
    const links = all(section(root, 'needs-title'), '.need a').map((a) =>
      a.getAttribute('href'),
    );
    expect(links).toContainEqual(expect.stringMatching(/^\/camps\//));
    // Those who asked for a course: on a date, and with none yet.
    expect(links).toContain('/courses/demo-session-1');
    expect(links).toContain('/courses');
    expect(section(root, 'needs-title').textContent).toContain(
      '2 course requests without a date',
    );
  });

  it('leads a film without its licence to where it is written', async () => {
    provide();
    await courses.changeRequest('r5', { status: 'confirmed' });
    harness = await RouterTestingHarness.create('/today');
    await settle();
    const root = harness.fixture.nativeElement as HTMLElement;
    const links = all(section(root, 'needs-title'), '.need a').map((a) =>
      a.getAttribute('href'),
    );
    expect(links).toContainEqual(
      expect.stringMatching(/^\/screenings\/[^?]+\?edit=1$/),
    );
  });

  it('says when an answer didn’t go through', async () => {
    const fixed = new Fixed([visit()]);
    fixed.changeVisit.mockRejectedValueOnce(new RemoteError('offline', 'x'));
    const root = await open('/today', fixed);
    const needs = section(root, 'needs-title');
    button(needs, 'Confirm').click();
    await settle();
    expect(needs.textContent).toContain('No connection: nothing was changed.');
    expect(needs.querySelectorAll('.need')).toHaveLength(1);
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
    const en = shape(CALENDAR_COPY.en);
    expect(shape(CALENDAR_COPY.fr)).toEqual(en);
    expect(shape(CALENDAR_COPY.ar)).toEqual(en);
  });

  it('count in Arabic as Arabic does', () => {
    const { people, expected } = CALENDAR_COPY.ar;
    expect(['1', '2', '3', '11', '103'].map(people)).toEqual([
      'شخص واحد',
      'شخصان',
      '3 أشخاص',
      '11 شخصًا',
      '103 أشخاص',
    ]);
    expect(expected('2')).toBe('شخصان منتظران');
  });
});
