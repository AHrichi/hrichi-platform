import {
  dinarsOf,
  exceptionProblems,
  hoursOn,
  isClock,
  isOpenAt,
  millimesOf,
  type OpeningException,
  type OpeningPeriod,
  priceProblems,
  sampleParkInfo,
  textProblems,
  tidyException,
  tidyTexts,
  upcomingExceptions,
  weekdayOf,
  weekProblems,
} from './park-info';

const L = (en: string) => ({ ar: `ع ${en}`, fr: `fr ${en}`, en });
const NONE = { ar: '', fr: '', en: '' };

describe('prices', () => {
  it('reads dinars as millimes, three decimals at most', () => {
    expect(millimesOf('25')).toBe(25_000);
    expect(millimesOf('25.5')).toBe(25_500);
    expect(millimesOf(' 25,500 ')).toBe(25_500);
    expect(millimesOf('0')).toBe(0);
    expect(millimesOf('0.050')).toBe(50);
    expect(millimesOf('10000')).toBe(10_000_000);
    expect(millimesOf('10000.001')).toBeNull();
    expect(millimesOf('25.5001')).toBeNull();
    expect(millimesOf('-3')).toBeNull();
    expect(millimesOf('')).toBeNull();
    expect(millimesOf('abc')).toBeNull();
  });

  it('writes millimes back as dinars', () => {
    expect(dinarsOf(25_500)).toBe('25.500');
    expect(dinarsOf(50)).toBe('0.050');
  });

  it('needs a name in every language and a real amount', () => {
    expect(
      priceProblems([
        { id: 'a', activityId: null, name: L('Adult'), amount: '25' },
        { id: 'b', activityId: null, name: { ...L('x'), ar: '' }, amount: 'x' },
      ]),
    ).toEqual([
      { code: 'price-name', index: 1 },
      { code: 'price-amount', index: 1 },
    ]);
  });
});

describe('opening hours', () => {
  const week: OpeningPeriod[] = [
    { weekday: 2, opens: '15:00', closes: '19:00' },
    { weekday: 2, opens: '09:00', closes: '13:00' },
    { weekday: 6, opens: '09:00', closes: '24:00' },
  ];

  it('knows a clock time, up to midnight', () => {
    expect(isClock('09:00')).toBe(true);
    expect(isClock('24:00')).toBe(true);
    expect(isClock('24:01')).toBe(false);
    expect(isClock('9:00')).toBe(false);
  });

  it('knows the weekday, Monday first', () => {
    expect(weekdayOf('2026-12-07')).toBe(1);
    expect(weekdayOf('2026-12-13')).toBe(7);
  });

  it('finds each day’s problems', () => {
    expect(weekProblems(week)).toEqual([]);
    expect(
      weekProblems([
        { weekday: 1, opens: '09:00', closes: '14:00' },
        { weekday: 1, opens: '13:00', closes: '18:00' },
        { weekday: 3, opens: '18:00', closes: '09:00' },
        { weekday: 4, opens: '9', closes: '18:00' },
        ...['08', '10', '12', '14'].map((h) => ({
          weekday: 5 as const,
          opens: `${h}:00`,
          closes: `${h}:30`,
        })),
      ]),
    ).toEqual([
      { code: 'overlap', weekday: 1 },
      { code: 'closes-first', weekday: 3 },
      { code: 'bad-time', weekday: 4 },
      { code: 'too-many-periods', weekday: 5 },
    ]);
  });

  it('gives a day its hours, an exception first', () => {
    const eid: OpeningException = {
      day: '2026-12-12',
      closed: true,
      opens: null,
      closes: null,
      note: L('Eid'),
    };
    // Tuesday 8 December: the usual week, in order.
    const tuesday = hoursOn('2026-12-08', week, [eid]);
    expect(tuesday.periods).toEqual([
      { opens: '09:00', closes: '13:00' },
      { opens: '15:00', closes: '19:00' },
    ]);
    expect(isOpenAt(tuesday, '12:59')).toBe(true);
    expect(isOpenAt(tuesday, '13:00')).toBe(false);
    expect(isOpenAt(tuesday, '15:00')).toBe(true);
    // Saturday 12 December would be open; the exception closes it.
    expect(hoursOn('2026-12-12', week, [eid])).toEqual({
      day: '2026-12-12',
      periods: [],
      special: true,
      note: L('Eid'),
    });
    // Monday: nothing in the usual week, so closed.
    expect(hoursOn('2026-12-07', week, []).periods).toEqual([]);
  });

  it('checks days that differ: upcoming, once each, with hours unless closed', () => {
    const today = '2026-12-01';
    const x = (day: string, more: Partial<OpeningException> = {}) =>
      ({
        day,
        closed: false,
        opens: '20:00',
        closes: '24:00',
        note: null,
        ...more,
      }) as OpeningException;
    expect(
      exceptionProblems(
        [
          x('2026-12-10'),
          x('2026-11-30'),
          x('2026-12-10'),
          x('2026-12-11', { opens: '22:00', closes: '20:00' }),
          x('2026-12-12', { closed: true, opens: null, closes: null }),
          x('2026-12-13', { note: { ...L('Eid'), fr: '' } }),
          x('2026-02-30'),
        ],
        today,
      ),
    ).toEqual([
      { code: 'past-day', index: 1 },
      { code: 'same-day', index: 2 },
      { code: 'closes-first', index: 3 },
      { code: 'note', index: 5 },
      { code: 'bad-day', index: 6 },
    ]);
    expect(
      tidyException(x('2026-12-12', { closed: true, note: NONE })),
    ).toEqual({
      day: '2026-12-12',
      closed: true,
      opens: null,
      closes: null,
      note: null,
    });
    expect(
      upcomingExceptions(
        [x('2026-12-20'), x('2026-11-01'), x('2026-12-02')],
        today,
      ).map((e) => e.day),
    ).toEqual(['2026-12-02', '2026-12-20']);
  });
});

describe('texts', () => {
  it('are in all three languages or none', () => {
    const texts = {
      notice: { ...L('School group'), ar: '' },
      about: NONE,
      rules: L('Closed shoes'),
      directions: L('x'.repeat(2001)),
    };
    expect(textProblems(texts)).toEqual(['notice', 'directions']);
    expect(tidyTexts({ ...texts, notice: NONE, directions: NONE })).toEqual({
      rules: L('Closed shoes'),
    });
  });
});

describe('the demo park', () => {
  it('has placeholder prices, a closed Monday and a holiday ahead', () => {
    const info = sampleParkInfo(new Date('2026-12-01T10:00:00Z'), {
      zipline: 'z',
      archery: 'a',
    });
    expect(info.prices.every((p) => p.name.en.startsWith('Demo:'))).toBe(true);
    expect(weekProblems(info.week)).toEqual([]);
    expect(hoursOn('2026-12-07', info.week, info.exceptions).periods).toEqual(
      [],
    );
    expect(exceptionProblems(info.exceptions, '2026-12-01')).toEqual([]);
  });
});
