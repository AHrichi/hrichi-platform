import { fillPlan, planAgain, readyPlan } from './camp-plan';
import {
  type Camp,
  type CampBooking,
  campCounts,
  campEndsOn,
  campPhase,
  campSize,
  campTodos,
  EMPTY_CAMP_PLAN,
  extrasWanted,
  fullNights,
  nextRollCall,
  nightsWeather,
  overlapping,
  placeEveryone,
  readCampPlan,
  type RollCall,
  rollCallSum,
  type Supply,
  supplyTotal,
  takenByOthers,
  tentProblems,
} from './camps';
import {
  addPitches,
  campBookingInput,
  campBookingProblems,
  type CampBookingDraft,
  type CampPitch,
  campSettingsProblems,
  campTotal,
  DEFAULT_CAMP_SETTINGS,
  type PublicCamp,
  readCampSettings,
  readPublicCamping,
  sleepsIn,
} from './site/camping';
import type { Forecast, ForecastPoint } from './weather';

const camp = (over: Partial<Camp> = {}): Camp => ({
  id: 'c1',
  title: 'Nuit d’hiver',
  kind: 'open',
  startsOn: '2027-01-02',
  nights: 2,
  arrive: '17:00',
  leave: '11:00',
  capacity: 20,
  adultMillimes: 60_000,
  childMillimes: 40_000,
  story: null,
  posterUrl: null,
  published: true,
  cancelled: false,
  plan: EMPTY_CAMP_PLAN,
  planVersion: 0,
  ...over,
});

let n = 0;
const booking = (
  adults: number,
  children = 0,
  over: Partial<CampBooking> = {},
): CampBooking => ({
  id: `b${++n}`,
  ref: 'ABCDEFGH',
  campId: 'c1',
  name: `Groupe ${n}`,
  phone: '+21620123456',
  adults,
  children,
  ownTent: false,
  extras: {},
  note: '',
  lang: 'fr',
  source: 'online',
  status: 'confirmed',
  totalMillimes: null,
  paidAt: null,
  pitches: [],
  staffNote: '',
  createdAt: '2026-12-22T10:00:00Z',
  ...over,
});

const pitch = (
  id: string,
  sleeps: number,
  over: Partial<CampPitch> = {},
): CampPitch => ({ id, name: id, kind: 'tent', sleeps, out: false, ...over });

describe('the camping site’s settings', () => {
  it('keeps what reads and falls back for the rest', () => {
    expect(readCampSettings(null)).toEqual(DEFAULT_CAMP_SETTINGS);
    const s = readCampSettings({
      published: true,
      capacity: 48,
      arrive: '16:30',
      leave: '25:00',
      childUnder: 12,
      adultMillimes: -5,
      facilities: ['fire', 'pool', 'toilets'],
      pitches: [
        { id: 't1', name: 'T1', kind: 'tent', sleeps: 4 },
        { id: 'Bad id', name: 'x' },
        'nothing',
      ],
      extras: [{ id: 'bag', name: { fr: 'Duvet' }, priceMillimes: 5000 }],
      rules: { fr: 'Calme', ar: '', en: '' },
    });
    expect(s).toMatchObject({
      published: true,
      capacity: 48,
      arrive: '16:30',
      leave: '11:00',
      childUnder: 12,
      adultMillimes: null,
      facilities: ['toilets', 'fire'],
      rules: { fr: 'Calme', ar: '', en: '' },
    });
    expect(s.pitches).toEqual([
      { id: 't1', name: 'T1', kind: 'tent', sleeps: 4, out: false },
    ]);
    expect(s.extras[0].name).toEqual({ fr: 'Duvet', ar: '', en: '' });
  });

  it('adds several tents alike, carrying on the numbers', () => {
    let pitches = addPitches([], 'tent', 3, 4, 'T');
    expect(pitches.map((p) => p.name)).toEqual(['T1', 'T2', 'T3']);
    pitches = addPitches(
      pitches.filter((p) => p.name !== 'T2'),
      'tent',
      2,
      6,
      'T',
    );
    expect(pitches.map((p) => p.name)).toEqual(['T1', 'T3', 'T2', 'T4']);
    expect(new Set(pitches.map((p) => p.id)).size).toBe(4);
    expect(sleepsIn(pitches)).toBe(20);
    expect(addPitches(pitches, 'tent', 500, 2, 'X')).toHaveLength(120);
  });

  it('says what to fix, and warns when the tents sleep too few', () => {
    const s = {
      ...DEFAULT_CAMP_SETTINGS,
      capacity: 20,
      arrive: '',
      pitches: [
        pitch('a', 4, { name: 'T1' }),
        pitch('b', 4, { name: ' t1' }),
        pitch('c', 4, { name: '', out: true }),
      ],
      extras: [
        { id: 'x', name: { fr: ' ', ar: '', en: '' }, priceMillimes: null },
      ],
    };
    expect(campSettingsProblems(s)).toEqual([
      { code: 'bad-time', at: 'arrive' },
      { code: 'pitch-twice', at: 'b' },
      { code: 'pitch-name', at: 'c' },
      { code: 'extra-name', at: 'x' },
      { code: 'sleeps-less' },
    ]);
    expect(campSettingsProblems(DEFAULT_CAMP_SETTINGS)).toEqual([]);
  });
});

describe('a visitor books a camp', () => {
  const open: PublicCamp = {
    id: 'c1',
    title: 'Nuit d’hiver',
    startsOn: '2027-01-02',
    nights: 2,
    arrive: '17:00',
    leave: '11:00',
    story: null,
    posterUrl: null,
    adultMillimes: 60_000,
    childMillimes: null,
    placesLeft: 5,
    bookable: true,
  };
  const draft: CampBookingDraft = {
    campId: 'c1',
    adults: 2,
    children: 2,
    ownTent: false,
    extras: { bag: 2, mat: 0 },
    name: ' Amira ',
    phone: '20 123 456',
    note: '',
    consent: true,
  };

  it('needs an adult, room, a name, a phone and a yes', () => {
    expect(campBookingProblems(draft, open)).toEqual([]);
    expect(
      campBookingProblems(
        {
          ...draft,
          adults: 0,
          children: 6,
          name: '',
          phone: '12',
          consent: false,
        },
        open,
      ),
    ).toEqual([
      'no-adult',
      'too-many',
      'missing-name',
      'bad-phone',
      'no-consent',
    ]);
    expect(campBookingProblems(draft, { ...open, bookable: false })).toEqual([
      'no-camp',
    ]);
    expect(campBookingProblems(draft, { ...open, placesLeft: 3 })).toEqual([
      'too-many',
    ]);
  });

  it('sends the phone with its country and only the extras asked for', () => {
    expect(campBookingInput(draft, 'ar')).toEqual({
      camp: 'c1',
      adults: 2,
      children: 2,
      ownTent: false,
      extras: { bag: 2 },
      name: 'Amira',
      phone: '+21620123456',
      note: '',
      lang: 'ar',
    });
  });

  it('adds up the stay, or gives no total when a price is missing', () => {
    const extras = [
      { id: 'bag', name: { fr: '', ar: '', en: '' }, priceMillimes: 5_000 },
      { id: 'mat', name: { fr: '', ar: '', en: '' }, priceMillimes: null },
    ];
    // Children pay the adults' price when they have none.
    expect(campTotal(open, extras, draft)).toBe(4 * 60_000 + 2 * 5_000);
    expect(
      campTotal({ ...open, childMillimes: 0 }, extras, {
        ...draft,
        extras: {},
      }),
    ).toBe(120_000);
    expect(
      campTotal(open, extras, { ...draft, extras: { mat: 1 } }),
    ).toBeNull();
    expect(campTotal({ ...open, adultMillimes: null }, [], draft)).toBeNull();
  });

  it('reads what the server publishes, and nothing the team keeps', () => {
    expect(readPublicCamping(null)).toBeNull();
    const c = readPublicCamping({
      site: { arrive: '17:00', facilities: ['fire'] },
      camps: [
        { ...open, posterUrl: 'http://no.test/x.jpg' },
        { id: 'x', startsOn: 'soon' },
      ],
    });
    expect(c?.camps).toHaveLength(1);
    expect(c?.camps[0].posterUrl).toBeNull();
    expect(c?.site.facilities).toEqual(['fire']);
  });
});

describe('counting a camp', () => {
  it('leaves cancelled bookings out and says what is owed', () => {
    const list = [
      booking(2, 1, { totalMillimes: 160_000, extras: { bag: 2 } }),
      booking(1, 0, { totalMillimes: 60_000, paidAt: '2026-12-22T10:00:00Z' }),
      booking(4, 0, { status: 'new', ownTent: true, extras: { bag: 1 } }),
      booking(9, 9, { status: 'cancelled', extras: { bag: 9 } }),
    ];
    expect(campCounts(list)).toEqual({
      adults: 7,
      children: 1,
      people: 8,
      toAnswer: 1,
      inOwnTent: 4,
      unpaid: 1,
      unpaidMillimes: 160_000,
      paidMillimes: 60_000,
    });
    expect(extrasWanted(list)).toEqual({ bag: 3 });
  });

  it('knows a camp’s days', () => {
    const c = camp();
    expect(campEndsOn(c)).toBe('2027-01-04');
    expect(
      ['2027-01-01', '2027-01-02', '2027-01-04', '2027-01-05'].map((d) =>
        campPhase(c, d),
      ),
    ).toEqual(['coming', 'now', 'now', 'past']);
  });

  it('finds the nights two camps together overfill the site', () => {
    const a = camp();
    const b = camp({ id: 'c2', startsOn: '2027-01-03', nights: 2 });
    // One leaves the morning the next arrives: no night in common.
    const after = camp({ id: 'c3', startsOn: '2027-01-04', nights: 1 });
    const people: Record<string, number> = { c1: 18, c2: 15, c3: 5 };
    expect(fullNights([a, b, after], (id) => people[id], 30)).toEqual([
      { night: '2027-01-03', people: 33 },
    ]);
    expect(overlapping(a, [a, b, after]).map((c) => c.id)).toEqual(['c2']);
  });
});

describe('tents', () => {
  const pitches = [
    pitch('t2', 2),
    pitch('t4', 4),
    pitch('t6', 6),
    pitch('wet', 8, { out: true }),
    pitch('own1', 4, { kind: 'own' }),
  ];

  it('gives each group the smallest tent that sleeps it, the biggest first', () => {
    const [couple, family, six, own] = [
      booking(2),
      booking(2, 2),
      booking(6),
      booking(3, 0, { ownTent: true }),
    ];
    const { given, left } = placeEveryone([couple, family, six, own], pitches);
    expect(left).toEqual([]);
    expect(Object.fromEntries(given)).toEqual({
      [couple.id]: ['t2'],
      [family.id]: ['t4'],
      [six.id]: ['t6'],
      [own.id]: ['own1'],
    });
  });

  it('splits a big group over a few tents, and says who has none', () => {
    const [big, late] = [booking(9), booking(3)];
    const { given, left } = placeEveryone([late, big], pitches);
    // 6 and then the 4 that takes the last three; the 2 is too small.
    expect(given.get(big.id)).toEqual(['t6', 't4']);
    expect(left).toEqual([late.id]);
  });

  it('never moves whom the team has placed, nor takes another camp’s tent', () => {
    const [placed, next] = [booking(2, 0, { pitches: ['t4'] }), booking(3)];
    const { given } = placeEveryone([placed, next], pitches, new Set(['t2']));
    expect(Object.fromEntries(given)).toEqual({ [next.id]: ['t6'] });
  });

  it('says what is wrong with each', () => {
    const list = [
      booking(5, 0, { pitches: ['t4'] }),
      booking(2, 0, { pitches: ['t4'] }),
      booking(2, 0, { pitches: ['wet'] }),
      booking(2, 0, { pitches: ['burnt'] }),
      booking(2, 0, { pitches: ['own1'] }),
      booking(2),
      booking(2, 0, { pitches: ['t2'] }),
      booking(2, 0, { status: 'cancelled' }),
    ];
    const problems = tentProblems(list, pitches);
    expect(list.map((b) => problems.get(b.id) ?? [])).toEqual([
      ['too-small', 'shared'],
      ['shared'],
      ['out'],
      ['gone'],
      ['wrong-kind'],
      ['no-tent'],
      [],
      [],
    ]);
    expect(
      tentProblems([list[6]], pitches, new Set(['t2'])).get(list[6].id),
    ).toEqual(['other-camp']);
  });

  it('counts another camp’s tents only for shared nights', () => {
    const a = camp();
    const same = camp({ id: 'c2', startsOn: '2027-01-03' });
    const later = camp({ id: 'c3', startsOn: '2027-01-04' });
    const taken = takenByOthers(
      a,
      [a, same, later],
      [
        booking(2, 0, { campId: 'c2', pitches: ['t2'] }),
        booking(2, 0, { campId: 'c2', pitches: ['t6'], status: 'cancelled' }),
        booking(2, 0, { campId: 'c3', pitches: ['t4'] }),
      ],
    );
    expect([...taken]).toEqual(['t2']);
  });
});

describe('what to pack and buy', () => {
  const supply = (over: Partial<Supply>): Supply => ({
    id: 's',
    list: 'kit',
    name: 'x',
    each: 1,
    per: 'camp',
    unit: '',
    done: false,
    ...over,
  });
  const size = { people: 14, nights: 2, tents: 4 };

  it('counts by person, tent or night, and rounds up', () => {
    const total = (over: Partial<Supply>) => supplyTotal(supply(over), size);
    expect(total({ each: 1, per: 'camp' })).toBe(1);
    expect(total({ each: 1, per: 'person' })).toBe(14);
    expect(total({ each: 2, per: 'tent' })).toBe(8);
    expect(total({ each: 3, per: 'person-night', unit: 'L' })).toBe(84);
    expect(total({ each: 0.5, per: 'person' })).toBe(7);
    expect(total({ each: 0.1, per: 'person' })).toBe(2);
    expect(total({ each: 0.1, per: 'person', unit: 'kg' })).toBe(1.4);
    expect(total({ each: 2, per: 'ten-people' })).toBe(4);
  });

  it('follows the bookings: people and the tents given', () => {
    expect(
      campSize({ nights: 2 }, [
        booking(2, 0, { pitches: ['t1'] }),
        booking(6, 0, { pitches: ['t2', 't3'] }),
        booking(3, 0, { ownTent: true, pitches: ['own1'] }),
        booking(9, 0, { status: 'cancelled', pitches: ['t9'] }),
      ]),
    ).toEqual({ people: 11, nights: 2, tents: 3 });
  });
});

describe('roll call', () => {
  it('expects everyone confirmed, and names who is missing', () => {
    const [a, b, c] = [
      booking(2, 2),
      booking(3),
      booking(5, 0, { status: 'new' }),
    ];
    const sum = rollCallSum([a, b, c], { [a.id]: 3, [b.id]: 9 });
    expect(sum).toMatchObject({ expected: 7, present: 6 });
    expect(sum.missing).toEqual([{ booking: a, missing: 1 }]);
  });

  it('offers the count that makes sense now', () => {
    const c = camp();
    const done = [{} as RollCall];
    expect(nextRollCall(c, [], '2027-01-02', '17:10')).toBe('arrival');
    expect(nextRollCall(c, done, '2027-01-02', '22:50')).toBe('evening');
    expect(nextRollCall(c, done, '2027-01-03', '00:30')).toBe('evening');
    expect(nextRollCall(c, done, '2027-01-03', '08:00')).toBe('morning');
    expect(nextRollCall(c, done, '2027-01-04', '08:00')).toBe('morning');
    expect(nextRollCall(c, done, '2027-01-04', '10:30')).toBe('departure');
  });
});

describe('the nights’ weather', () => {
  const point = (at: string, over: Partial<ForecastPoint>): ForecastPoint => ({
    at,
    hours: 1,
    temperatureC: null,
    windKmh: null,
    gustKmh: null,
    fromDegrees: null,
    rainMm: null,
    symbol: null,
    ...over,
  });
  const forecast: Forecast = {
    configured: true,
    updatedAt: null,
    fetchedAt: null,
    points: [
      // Noon doesn't count for the night.
      point('2027-01-02T11:00:00Z', { temperatureC: 1, windKmh: 90 }),
      point('2027-01-02T18:00:00Z', {
        temperatureC: 14,
        windKmh: 20,
        rainMm: 0.2,
        symbol: 'fair_night',
      }),
      point('2027-01-03T04:00:00Z', {
        temperatureC: 6.4,
        windKmh: 38,
        rainMm: 1.1,
        symbol: 'rain',
      }),
      point('2027-01-03T08:00:00Z', { temperatureC: 2 }),
    ],
  };

  it('takes each night from six to nine, and warns above the wind set', () => {
    const [first, second] = nightsWeather(camp(), forecast, 35);
    expect(first).toEqual({
      day: '2027-01-02',
      night: {
        lowC: 6.4,
        windKmh: 38,
        rainMm: 1.3,
        sky: 'rain',
        tooWindy: true,
      },
    });
    expect(second).toEqual({ day: '2027-01-03', night: null });
    expect(nightsWeather(camp(), forecast, null)[0].night?.tooWindy).toBe(
      false,
    );
  });
});

describe('the ready-made plan', () => {
  let i = 0;
  const id = () => `r${++i}`;
  const settings = { ...DEFAULT_CAMP_SETTINGS, facilities: ['fire'] as const };

  it('lays out every day in order, around the camp’s own hours', () => {
    const plan = readyPlan(camp({ arrive: '16:00' }), settings, 'en', id);
    const first = plan.programme.filter((p) => p.day === 0);
    expect(first.map((p) => p.at)).toEqual([
      '16:00',
      '16:30',
      '17:00',
      '19:30',
      '21:00',
      '23:00',
    ]);
    expect(plan.programme.at(-1)).toMatchObject({ day: 2, at: '11:00' });
    expect(new Set(plan.programme.map((p) => p.day))).toEqual(
      new Set([0, 1, 2]),
    );
    // Two watches and a cook every night, one leader for the camp.
    expect(plan.shifts).toHaveLength(2 + 3 * 2);
    // The watch from 03:00 is on the day after the night began.
    expect(
      plan.shifts
        .filter((s) => s.task.startsWith('Night watch'))
        .map((s) => `${s.day} ${s.from}`),
    ).toEqual(['0 23:00', '1 23:00', '1 03:00', '2 03:00']);
    expect(readCampPlan(JSON.parse(JSON.stringify(plan)))).toEqual(plan);
  });

  it('has no firewood where there is no fire', () => {
    const names = (facilities: readonly 'fire'[]) =>
      readyPlan(camp(), { ...settings, facilities }, 'en', id).supplies.map(
        (s) => s.name,
      );
    expect(names(['fire'])).toContain('Firewood');
    expect(names([])).not.toContain('Firewood');
  });

  it('is written in all three languages', () => {
    for (const lang of ['fr', 'ar', 'en'] as const) {
      const plan = readyPlan(camp(), settings, lang, id);
      const words = [
        ...plan.programme.map((p) => p.what),
        ...plan.supplies.map((s) => s.name),
        ...plan.shifts.map((s) => s.task),
        ...plan.checks.map((c) => c.text),
      ];
      expect(words.every((w) => w.trim().length > 0)).toBe(true);
      expect(words.some((w) => /[؀-ۿ]/.test(w))).toBe(lang === 'ar');
    }
  });

  it('fills only empty lists, and starts the next camp unticked', () => {
    const ready = readyPlan(camp(), settings, 'en', id);
    const own = {
      ...EMPTY_CAMP_PLAN,
      checks: [
        {
          id: 'mine',
          when: 'before' as const,
          text: 'Mine',
          doneAt: '2027-01-01T10:00:00Z',
          doneBy: 'Ines',
        },
      ],
    };
    const filled = fillPlan(own, ready);
    expect(filled.checks).toEqual(own.checks);
    expect(filled.programme).toEqual(ready.programme);
    const again = planAgain(filled, id);
    expect(again.checks[0]).toMatchObject({
      text: 'Mine',
      doneAt: null,
      doneBy: '',
    });
    expect(again.checks[0].id).not.toBe('mine');
  });
});

describe('what is left to do', () => {
  const settings = { pitches: [pitch('t4', 4)] };
  it('puts people first, and the plan from a week before', () => {
    const c = camp({ capacity: 3 });
    const list = [booking(2), booking(2, 0, { status: 'new' })];
    expect(campTodos(c, list, settings, '2026-12-22')).toEqual([
      { kind: 'answer', count: 1 },
      { kind: 'over', count: 1 },
      { kind: 'tents', count: 1 },
    ]);
    expect(campTodos(c, [], settings, '2026-12-27')).toEqual([
      { kind: 'no-plan' },
    ]);
    const plan = readyPlan(c, DEFAULT_CAMP_SETTINGS, 'en');
    expect(
      campTodos({ ...c, plan }, [], settings, '2026-12-27').map((t) => t.kind),
    ).toEqual(['packing', 'checks', 'no-watch']);
    expect(campTodos({ ...c, plan }, [], settings, '2027-02-01')).toEqual([]);
    expect(
      campTodos(camp({ cancelled: true }), list, settings, '2026-12-22'),
    ).toEqual([]);
  });
});
