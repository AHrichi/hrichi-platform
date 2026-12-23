import {
  type CalendarItem,
  canMove,
  dayOfItem,
  draftOfEvent,
  flagsOf,
  isClosedOn,
  itemsOn,
  type ParkCalendar,
  type ParkEventDraft,
  parkEventProblems,
  parkEvents,
  peopleOn,
  type PlannedCamp,
  type PlannedEvent,
  type PlannedFilm,
  type PlannedVisit,
  readParkCalendar,
  slotOf,
  type TeamBookingDraft,
  teamBookingInput,
  teamBookingProblems,
  toLookAt,
} from './calendar';
import { dayAndTime } from './site/reservations';

const TODAY = '2026-12-23';
const base = {
  title: 'X',
  from: '2026-12-26',
  to: '2026-12-26',
  at: null,
  until: null,
  people: 0,
  cancelled: false,
};
let n = 0;
const film = (over: Partial<PlannedFilm> = {}): PlannedFilm => ({
  ...base,
  id: `f${++n}`,
  type: 'film',
  at: '20:30',
  capacity: 40,
  licensed: true,
  published: true,
  ...over,
});
const camp = (over: Partial<PlannedCamp> = {}): PlannedCamp => ({
  ...base,
  id: `c${++n}`,
  type: 'camp',
  at: '17:00',
  until: '11:00',
  to: '2026-12-28',
  nights: 2,
  capacity: 20,
  group: false,
  published: true,
  toAnswer: 0,
  ...over,
});
const visit = (over: Partial<PlannedVisit> = {}): PlannedVisit => ({
  ...base,
  id: `v${++n}`,
  type: 'visit',
  ref: 'ABCDEFGH',
  kind: 'family',
  status: 'confirmed',
  slot: 'any',
  activities: [],
  phone: null,
  note: '',
  staffNote: '',
  lang: 'fr',
  source: 'online',
  nights: null,
  campId: null,
  ...over,
});
const event = (over: Partial<PlannedEvent> = {}): PlannedEvent => ({
  ...base,
  id: `e${++n}`,
  type: 'event',
  kind: 'public',
  place: '',
  note: '',
  ...over,
});
const NO_HOURS = { week: [], exceptions: [] };
/** Open every day but Monday. */
const HOURS = {
  week: ([2, 3, 4, 5, 6, 7] as const).map((weekday) => ({
    weekday,
    opens: '10:00',
    closes: '19:00',
  })),
  exceptions: [
    {
      day: '2026-12-26',
      closed: true,
      opens: null,
      closes: null,
      note: null,
    },
  ],
};

describe('a day on the calendar', () => {
  it('runs from all day, through the parts of the day, to the evening', () => {
    const list = [
      film({ title: 'film' }),
      visit({ title: 'evening', slot: 'evening' }),
      visit({ title: 'agreed', slot: 'morning', at: '09:30' }),
      visit({ title: 'morning', slot: 'morning' }),
      visit({ title: 'any' }),
      event({ title: 'all day' }),
      camp({ title: 'camp', from: '2026-12-25' }),
      film({ title: 'elsewhere', from: '2026-12-27', to: '2026-12-27' }),
    ];
    expect(itemsOn(list, '2026-12-26').map((i) => i.title)).toEqual([
      'camp',
      'all day',
      'any',
      'morning',
      'agreed',
      'evening',
      'film',
    ]);
  });

  it('knows which day of a camp it is', () => {
    const c = camp();
    expect(dayOfItem(c, '2026-12-27')).toEqual({ n: 2, of: 3 });
    expect(dayOfItem(film(), '2026-12-26')).toBeNull();
  });

  it('counts who comes for sure, not who only asked or was refused', () => {
    expect(
      peopleOn(
        [
          film({ people: 30 }),
          camp({ people: 12 }),
          visit({ people: 6 }),
          visit({ people: 50, status: 'new' }),
          visit({ people: 9, status: 'declined', cancelled: true }),
          film({ people: 40, cancelled: true }),
        ],
        '2026-12-26',
      ),
    ).toBe(48);
  });

  it('is closed by the hours, and never when none are set', () => {
    expect(isClosedOn('2026-12-28', HOURS)).toBe(true); // a Monday
    expect(isClosedOn('2026-12-29', HOURS)).toBe(false);
    expect(isClosedOn('2026-12-26', HOURS)).toBe(true); // that Saturday only
    expect(isClosedOn('2026-12-28', NO_HOURS)).toBe(false);
  });
});

describe('what needs someone', () => {
  const flags = (i: CalendarItem, hours = NO_HOURS) => flagsOf(i, hours, TODAY);

  it('says what, the most pressing first', () => {
    expect(flags(visit({ status: 'new' }))).toEqual(['answer']);
    expect(flags(camp({ toAnswer: 2, people: 25 }))).toEqual([
      'answer',
      'over',
    ]);
    expect(flags(film({ licensed: false, published: false }))).toEqual([
      'no-licence',
      'off-site',
    ]);
    expect(flags(film())).toEqual([]);
  });

  it('warns of visitors on a closed day, not of works', () => {
    const monday = { from: '2026-12-28', to: '2026-12-28' };
    expect(flags(film(monday), HOURS as never)).toEqual(['closed']);
    expect(flags(event(monday), HOURS as never)).toEqual(['closed']);
    expect(flags(event({ ...monday, kind: 'works' }), HOURS as never)).toEqual(
      [],
    );
  });

  it('leaves the past and the cancelled alone', () => {
    expect(
      flags(visit({ status: 'new', from: '2026-12-22', to: '2026-12-22' })),
    ).toEqual([]);
    expect(flags(film({ licensed: false, cancelled: true }))).toEqual([]);
    // A camp still on is not the past.
    expect(
      flags(camp({ from: '2026-12-22', to: '2026-12-24', toAnswer: 1 })),
    ).toEqual(['answer']);
  });

  it('lists it all, the soonest first, without what only informs', () => {
    const c: ParkCalendar = {
      from: '2026-12-01',
      to: '2027-01-31',
      ...NO_HOURS,
      items: [
        film({ title: 'off the site', published: false }),
        visit({
          title: 'later',
          status: 'new',
          from: '2027-01-05',
          to: '2027-01-05',
        }),
        visit({ title: 'sooner', status: 'new' }),
      ],
    };
    expect(toLookAt(c, TODAY).map((x) => x.item.title)).toEqual([
      'sooner',
      'later',
    ]);
  });

  it('moves only what has not begun and is still on', () => {
    expect(canMove(film(), TODAY)).toBe(true);
    expect(canMove(camp({ from: TODAY }), TODAY)).toBe(true);
    expect(canMove(camp({ from: '2026-12-22' }), TODAY)).toBe(false);
    expect(canMove(film({ cancelled: true }), TODAY)).toBe(false);
    expect(canMove(visit({ status: 'done' }), TODAY)).toBe(false);
    expect(
      canMove({ ...base, id: 'o', type: 'openday', capacity: 9 }, TODAY),
    ).toBe(false);
  });
});

describe('the server’s answer', () => {
  it('drops what doesn’t read, and kinds this version doesn’t know', () => {
    expect(readParkCalendar(null)).toBeNull();
    expect(readParkCalendar({ items: 'x' })).toBeNull();
    const c = readParkCalendar({
      from: '2026-12-01',
      to: '2026-12-31',
      items: [
        film(),
        { ...film(), type: 'balloon' },
        { ...film(), from: 'soon' },
        { ...film(), to: '2026-12-01' },
        null,
      ],
    });
    expect(c?.items).toHaveLength(1);
    expect(c?.week).toEqual([]);
  });
});

describe('an event', () => {
  const draft = (over: Partial<ParkEventDraft> = {}): ParkEventDraft => ({
    ...draftOfEvent('2026-12-30'),
    title: 'Concert',
    ...over,
  });
  const problems = (over: Partial<ParkEventDraft>) =>
    parkEventProblems(draft(over), TODAY);

  it('needs a name, days in order, and hours that are ones', () => {
    expect(problems({})).toEqual([]);
    expect(problems({ title: ' ' })).toEqual(['missing-title']);
    expect(problems({ from: '' })).toEqual(['bad-day']);
    expect(problems({ to: '2026-12-29' })).toEqual(['ends-first']);
    expect(problems({ to: '2027-03-30' })).toEqual(['too-long']);
    expect(problems({ from: '2030-01-01', to: '2030-01-01' })).toEqual([
      'too-far',
    ]);
    expect(problems({ at: '' })).toEqual(['bad-time']);
    expect(problems({ at: '', allDay: true })).toEqual([]);
    expect(problems({ until: '17:00' })).toEqual(['time-order']);
    // Until two in the morning: the next day.
    expect(problems({ until: '02:00', to: '2026-12-31' })).toEqual([]);
  });

  it('repeats every week, over the new year, each on its own', () => {
    const list = parkEvents(
      draft({ repeat: 2, to: '2026-12-31', allDay: true, until: '20:00' }),
    );
    expect(list.map((e) => [e.from, e.to, e.at, e.until])).toEqual([
      ['2026-12-30', '2026-12-31', null, null],
      ['2027-01-06', '2027-01-07', null, null],
      ['2027-01-13', '2027-01-14', null, null],
    ]);
    expect(parkEvents(draft({ repeat: 500 }))).toHaveLength(27);
  });

  it('opens an event to change it as it is', () => {
    expect(
      draftOfEvent('2026-12-01', event({ at: null, title: 'Travaux' })),
    ).toMatchObject({ title: 'Travaux', allDay: true, from: '2026-12-26' });
  });
});

describe('a booking the team writes', () => {
  const draft: TeamBookingDraft = {
    kind: 'school',
    day: '2026-12-30',
    slot: 'any',
    at: '14:30',
    people: 28,
    name: ' Lycée ',
    phone: '20 123 456',
    activities: ['escalade', 'escalade'],
    note: ' x ',
    lang: 'ar',
  };

  it('needs a name, a day to come and people; the phone may wait', () => {
    expect(teamBookingProblems(draft, TODAY)).toEqual([]);
    expect(teamBookingProblems({ ...draft, phone: '' }, TODAY)).toEqual([]);
    expect(
      teamBookingProblems(
        {
          ...draft,
          name: '',
          day: '2026-12-01',
          people: 0,
          phone: '12',
          at: '9h',
        },
        TODAY,
      ),
    ).toEqual([
      'missing-name',
      'past-day',
      'bad-people',
      'bad-phone',
      'bad-time',
    ]);
  });

  it('takes the part of the day from its hour', () => {
    expect(teamBookingInput(draft)).toEqual({
      kind: 'school',
      day: '2026-12-30',
      slot: 'afternoon',
      at: '14:30',
      people: 28,
      name: 'Lycée',
      phone: '+21620123456',
      activities: ['escalade'],
      note: 'x',
      lang: 'ar',
    });
    expect(teamBookingInput({ ...draft, at: '', phone: '' })).toMatchObject({
      slot: 'any',
      at: null,
      phone: null,
    });
    expect(['11:59', '12:00', '16:59', '17:00'].map(slotOf)).toEqual([
      'morning',
      'afternoon',
      'afternoon',
      'evening',
    ]);
  });

  it('says the day with its hour once one is agreed', () => {
    expect(dayAndTime('fr', 'samedi 26 décembre', '15:00')).toBe(
      'samedi 26 décembre à 15:00',
    );
    expect(dayAndTime('en', 'Saturday 26 December', null)).toBe(
      'Saturday 26 December',
    );
  });
});
