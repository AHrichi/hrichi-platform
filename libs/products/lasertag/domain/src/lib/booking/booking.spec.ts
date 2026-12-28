import type { ProgressEntry } from '../progress/progression';
import {
  bookingProblem,
  type BookingRequest,
  FIRST_VENUE_BOOKING as CONFIG,
  isSlotStart,
  localDay,
  localTime,
  momentOf,
  quote,
  slotStarts,
  slotView,
} from './calendar';
import {
  campaignCode,
  type Coupon,
  type CouponContext,
  couponProblem,
  NO_RULES,
  priceWith,
} from './coupons';
import { clanRecord, proposalProblem } from './fights';
import { limitedBadges, nextTheme, themeOn } from './themes';

const NOW = new Date('2026-11-30T10:00:00Z'); // Monday, 11:00 in Tunis
const MONDAY_6PM = '2026-11-30T17:00:00.000Z'; // 18:00 local
const request = (over: Partial<BookingRequest> = {}): BookingRequest => ({
  start: MONDAY_6PM,
  kind: 'open',
  party: 4,
  packageId: null,
  ...over,
});
const EMPTY = { kind: null, players: 0 } as const;

describe('the calendar', () => {
  it('cuts each local day into hour slots within opening hours', () => {
    const monday = slotStarts('2026-11-30', CONFIG);
    expect(monday).toHaveLength(8);
    expect(monday[0]).toBe('2026-11-30T13:00:00.000Z'); // 14:00 local
    expect(monday.at(-1)).toBe('2026-11-30T20:00:00.000Z'); // 21:00 local
    expect(slotStarts('2026-12-06', CONFIG)).toHaveLength(13); // Sunday 10–23
    expect(isSlotStart(MONDAY_6PM, CONFIG)).toBe(true);
    expect(isSlotStart('2026-11-30T17:30:00.000Z', CONFIG)).toBe(false);
    expect(localDay(new Date('2026-11-30T23:30:00Z'), CONFIG)).toBe(
      '2026-12-01',
    );
  });

  it('goes from a day and a time to a moment, and back', () => {
    const at = momentOf('2027-05-01', '00:30', CONFIG);
    // Half past midnight at the venue is still the day before in London.
    expect(at).toBe('2027-04-30T23:30:00.000Z');
    const back = new Date(at ?? '');
    expect(localDay(back, CONFIG)).toBe('2027-05-01');
    expect(localTime(back, CONFIG)).toBe('00:30');
  });

  it('has no moment for a half-typed or impossible day', () => {
    for (const [day, time] of [
      ['', '19:00'],
      ['2027-05-01', ''],
      ['1/5/2027', '19:00'],
      ['2027-13-01', '19:00'],
      ['2027-05-01', '25:00'],
    ]) {
      expect(momentOf(day, time, CONFIG)).toBeNull();
    }
  });

  it('shows seats left, and closes private and past slots', () => {
    expect(
      slotView(MONDAY_6PM, { kind: 'open', players: 5 }, CONFIG, NOW),
    ).toMatchObject({
      seatsLeft: 7,
      bookable: true,
      end: '2026-11-30T18:00:00.000Z',
    });
    expect(
      slotView(MONDAY_6PM, { kind: 'private', players: 8 }, CONFIG, NOW)
        .bookable,
    ).toBe(false);
    expect(
      slotView('2026-11-30T10:00:00.000Z', EMPTY, CONFIG, NOW).bookable,
    ).toBe(false);
  });
});

describe('booking rules', () => {
  it('fits open play to the seats and keeps private slots whole', () => {
    expect(bookingProblem(request(), EMPTY, CONFIG, NOW)).toBeNull();
    expect(
      bookingProblem(
        request({ party: 5 }),
        { kind: 'open', players: 8 },
        CONFIG,
        NOW,
      ),
    ).toBe('full');
    expect(
      bookingProblem(request(), { kind: 'private', players: 6 }, CONFIG, NOW),
    ).toBe('private-taken');
    expect(
      bookingProblem(
        request({ kind: 'private' }),
        { kind: 'open', players: 1 },
        CONFIG,
        NOW,
      ),
    ).toBe('private-taken');
    expect(
      bookingProblem(
        request({ kind: 'private', party: 4 }),
        EMPTY,
        CONFIG,
        NOW,
      ),
    ).toBe('private-small');
    expect(
      bookingProblem(request({ packageId: 'birthday' }), EMPTY, CONFIG, NOW),
    ).toBe('package-open');
  });

  it('refuses odd times, the last half hour, and more than a month ahead', () => {
    expect(
      bookingProblem(
        request({ start: '2026-11-30T17:15:00Z' }),
        EMPTY,
        CONFIG,
        NOW,
      ),
    ).toBe('not-a-slot');
    expect(
      bookingProblem(
        request({ start: '2026-11-30T13:00:00.000Z' }),
        EMPTY,
        CONFIG,
        new Date('2026-11-30T12:45:00Z'),
      ),
    ).toBe('too-soon');
    expect(
      bookingProblem(
        request({ start: '2027-01-11T17:00:00.000Z' }),
        EMPTY,
        CONFIG,
        NOW,
      ),
    ).toBe('too-far');
    expect(bookingProblem(request({ party: 13 }), EMPTY, CONFIG, NOW)).toBe(
      'party',
    );
  });

  it('prices players and packages, billing private groups at the minimum', () => {
    expect(quote(request(), CONFIG).subtotal).toBe(60_000);
    const party = quote(
      request({ kind: 'private', party: 4, packageId: 'birthday' }),
      CONFIG,
    );
    expect(party.lines).toEqual([
      { kind: 'players', count: 6, unit: 13_000, amount: 78_000 },
      { kind: 'package', count: 6, unit: 5_000, amount: 30_000 },
    ]);
    expect(party.subtotal).toBe(108_000);
  });
});

describe('coupons', () => {
  const coupon = (over: Partial<Coupon> = {}, rules = {}): Coupon => ({
    id: 'c1',
    venueId: 'v',
    label: '20 % off',
    kind: 'percent',
    value: 20,
    rules: { ...NO_RULES, ...rules },
    active: true,
    ...over,
  });
  const ctx = (over: Partial<CouponContext> = {}): CouponContext => ({
    request: request(),
    config: CONFIG,
    playerId: 'p1',
    clanId: null,
    visitedBefore: false,
    usesTotal: 0,
    usesByPlayer: 0,
    together: 1,
    othersStack: false,
    ...over,
  });

  it('checks dates, off-peak hours, days, party and first visits', () => {
    expect(couponProblem(coupon(), ctx())).toBeNull();
    expect(
      couponProblem(coupon({}, { validTo: '2026-11-30T00:00:00.000Z' }), ctx()),
    ).toBe('expired');
    expect(couponProblem(coupon({}, { hours: [14, 18] }), ctx())).toBe('hours');
    expect(couponProblem(coupon({}, { hours: [14, 19] }), ctx())).toBeNull();
    expect(couponProblem(coupon({}, { weekdays: [0, 6] }), ctx())).toBe('day');
    expect(couponProblem(coupon({}, { minParty: 6 }), ctx())).toBe('party');
    expect(
      couponProblem(
        coupon({}, { firstVisitOnly: true }),
        ctx({ visitedBefore: true }),
      ),
    ).toBe('first-visit');
    expect(couponProblem(coupon({ active: false }), ctx())).toBe('inactive');
  });

  it('limits uses, owners and stacking', () => {
    expect(
      couponProblem(coupon({}, { maxUses: 10 }), ctx({ usesTotal: 10 })),
    ).toBe('used-up');
    expect(couponProblem(coupon(), ctx({ usesByPlayer: 1 }))).toBe('used');
    expect(couponProblem(coupon({}, { playerId: 'p2' }), ctx())).toBe(
      'not-yours',
    );
    expect(
      couponProblem(coupon({}, { clanId: 'k1' }), ctx({ clanId: 'k1' })),
    ).toBeNull();
    expect(
      couponProblem(coupon(), ctx({ together: 2, othersStack: true })),
    ).toBe('stack');
    expect(
      couponProblem(
        coupon({}, { stacks: true }),
        ctx({ together: 2, othersStack: true }),
      ),
    ).toBeNull();
    expect(couponProblem(coupon({ kind: 'upgrade' }), ctx())).toBe(
      'nothing-to-upgrade',
    );
  });

  it('takes off percent, amounts, a free game or the package, never below zero', () => {
    const q = quote(
      request({ kind: 'private', party: 6, packageId: 'birthday' }),
      CONFIG,
    );
    expect(priceWith(q, [coupon()]).total).toBe(86_400);
    expect(priceWith(q, [coupon({ kind: 'free-game' })]).total).toBe(95_000);
    expect(priceWith(q, [coupon({ kind: 'upgrade' })]).total).toBe(78_000);
    const both = priceWith(q, [
      coupon({ kind: 'amount', value: 100_000 }),
      coupon({ id: 'c2' }),
    ]);
    expect(both.discounts.map((d) => d.amount)).toEqual([100_000, 1_600]);
    expect(both.total).toBe(6_400);
    expect(
      priceWith(q, [coupon({ kind: 'amount', value: 500_000 })]).total,
    ).toBe(0);
  });

  it('reads campaign codes as people type them', () => {
    expect(campaignCode(' barq summer ')).toBe('BARQSUMMER');
    expect(campaignCode('barq_summer')).toBe('BARQ-SUMMER');
    expect(campaignCode('no')).toBeNull();
  });
});

describe('themes', () => {
  it('switches on by date, across New Year and on moon dates', () => {
    expect(themeOn('2026-10-31')?.id).toBe('halloween');
    expect(themeOn('2026-12-31')?.id).toBe('new-year');
    expect(themeOn('2027-01-02')?.id).toBe('new-year');
    expect(themeOn('2027-02-20')?.id).toBe('ramadan');
    expect(themeOn('2027-03-11')?.id).toBe('eid');
    expect(themeOn('2026-11-30')).toBeNull();
    expect(nextTheme('2026-11-30')).toMatchObject({
      day: '2026-12-26',
      theme: { id: 'new-year' },
    });
  });

  it('gives one limited badge per theme and year', () => {
    const game = (n: number, at: string): ProgressEntry =>
      ({
        matchId: `m${n}`,
        at,
        mode: 'infection',
        durationS: 300,
        won: true,
      }) as ProgressEntry;
    const badges = limitedBadges(
      [
        game(1, '2026-10-30T18:00:00Z'),
        game(2, '2026-10-31T18:00:00Z'),
        game(3, '2026-11-20T18:00:00Z'),
      ],
      (at) => localDay(new Date(at), CONFIG),
    );
    expect(badges).toEqual([
      {
        id: 'theme:halloween:2026',
        themeId: 'halloween',
        year: 2026,
        earnedAt: '2026-10-30T18:00:00Z',
        matchId: 'm1',
      },
    ]);
  });
});

describe('fights', () => {
  it('takes one to three distinct slots against another clan', () => {
    expect(proposalProblem('a', 'b', ['s1', 's2'])).toBeNull();
    expect(proposalProblem('a', 'a', ['s1'])).toBe('same-clan');
    expect(proposalProblem('a', 'b', [])).toBe('slots');
    expect(proposalProblem('a', 'b', ['s1', 's1'])).toBe('slots');
    expect(proposalProblem('a', 'b', ['1', '2', '3', '4'])).toBe('slots');
  });

  it('counts records from both sides', () => {
    const fights = [
      { challengerId: 'a', challengedId: 'b', result: 'challenger' as const },
      { challengerId: 'b', challengedId: 'a', result: 'challenger' as const },
      { challengerId: 'a', challengedId: 'b', result: 'draw' as const },
      { challengerId: 'a', challengedId: 'b', result: null },
    ];
    expect(clanRecord('a', fights)).toEqual({ wins: 1, losses: 1, draws: 1 });
    expect(clanRecord('b', fights)).toEqual({ wins: 1, losses: 1, draws: 1 });
  });
});
