import { newId, NO_RULES } from '@ah/products/lasertag/domain';
import type { BookingRow, CouponRow } from './lib/booking-repository';
import { FIRST_VENUE } from './lib/first-venue';
import type { LasertagRepository, PlayerRow } from './lib/repository';

type Suite = (name: string, body: () => void) => void;
type Test = (name: string, body: () => Promise<void>) => void;
interface Expect {
  (value: unknown): {
    toBe(expected: unknown): void;
    toEqual(expected: unknown): void;
    toBeNull(): void;
    toHaveLength(length: number): void;
  };
}

const T0 = '2026-11-30T10:00:00.000Z';
const SIX = '2026-11-30T17:00:00.000Z';
const SEVEN = '2026-11-30T18:00:00.000Z';

function person(handle: string): PlayerRow {
  return {
    id: newId(),
    handle,
    handleKey: handle,
    displayName: handle,
    language: 'en',
    country: 'TN',
    birthYear: 2000,
    minor: false,
    badgeKey: 'k'.repeat(43),
    createdAt: T0,
  };
}

function bookingRow(owner: string, over: Partial<BookingRow> = {}): BookingRow {
  return {
    id: newId(),
    code: newId().replace(/-/g, '').slice(0, 8).toUpperCase(),
    venueId: FIRST_VENUE.id,
    start: SIX,
    kind: 'open',
    packageId: null,
    party: 3,
    ownerId: owner,
    status: 'confirmed',
    quote: { lines: [], subtotal: 0, discounts: [], total: 0 },
    createdAt: T0,
    cancelledAt: null,
    fightId: null,
    ...over,
  };
}

function couponRow(by: string, hash: string): CouponRow {
  return {
    id: newId(),
    venueId: FIRST_VENUE.id,
    label: 'Welcome',
    kind: 'percent',
    value: 20,
    rules: { ...NO_RULES, hours: [14, 18] },
    codeHash: hash,
    active: true,
    createdBy: by,
    createdAt: T0,
  };
}

/** The bookings part of the store contract (P5): both stores run it. */
export function runBookingContract(
  name: string,
  make: () => Promise<LasertagRepository> | LasertagRepository,
  { describe, it, expect }: { describe: Suite; it: Test; expect: Expect },
): void {
  describe(`${name} booking contract`, () => {
    it('sums seats per slot and holds one private group per slot', async () => {
      const repo = await make();
      const [a, b] = [person('aa_1'), person('bb_1')];
      await repo.insertPlayer(a);
      await repo.insertPlayer(b);
      const one = bookingRow(a.id);
      expect(await repo.insertBooking(one, [], [])).toBe('ok');
      expect(
        await repo.insertBooking(bookingRow(b.id, { party: 2 }), [], []),
      ).toBe('ok');
      expect(
        await repo.insertBooking(bookingRow(b.id, { code: one.code }), [], []),
      ).toBe('conflict');
      const priv = bookingRow(a.id, {
        start: SEVEN,
        kind: 'private',
        party: 8,
      });
      expect(await repo.insertBooking(priv, [], [])).toBe('ok');
      expect(
        await repo.insertBooking(
          bookingRow(b.id, { start: SEVEN, kind: 'private', party: 6 }),
          [],
          [],
        ),
      ).toBe('conflict');
      const uses = await repo.slotUses(
        FIRST_VENUE.id,
        SIX,
        '2026-11-30T19:00:00.000Z',
      );
      expect(uses.get(SIX)).toEqual({ kind: 'open', players: 5 });
      expect(uses.get(SEVEN)).toEqual({ kind: 'private', players: 8 });
      expect((await repo.bookingByCode(FIRST_VENUE.id, one.code))?.id).toBe(
        one.id,
      );
      expect(await repo.bookingsAt(FIRST_VENUE.id, SIX, SEVEN)).toHaveLength(2);
      expect(await repo.hasVisited(a.id, FIRST_VENUE.id)).toBe(true);
    });

    it('lists bookings owned or invited to, and keeps one answer per invite', async () => {
      const repo = await make();
      const [a, b] = [person('aa_1'), person('bb_1')];
      await repo.insertPlayer(a);
      await repo.insertPlayer(b);
      const row = bookingRow(a.id);
      await repo.insertBooking(
        row,
        [{ bookingId: row.id, playerId: b.id, answer: 'invited', at: T0 }],
        [],
      );
      expect((await repo.bookingsOf(b.id, T0)).map((x) => x.id)).toEqual([
        row.id,
      ]);
      expect(await repo.bookingsOf(b.id, SEVEN)).toEqual([]);
      await repo.setInvite({
        bookingId: row.id,
        playerId: b.id,
        answer: 'accepted',
        at: SIX,
      });
      expect((await repo.invitesOf(row.id)).map((i) => i.answer)).toEqual([
        'accepted',
      ]);
      expect(await repo.hasVisited(b.id, FIRST_VENUE.id)).toBe(false);
      expect((await repo.bookingById(row.id))?.quote).toEqual(row.quote);
    });

    it('counts coupon uses, frees them on cancelling, and keeps active codes unique', async () => {
      const repo = await make();
      const a = person('aa_1');
      await repo.insertPlayer(a);
      const c = couponRow(a.id, 'hash-1');
      expect(await repo.insertCoupon(c)).toBe('ok');
      expect(await repo.insertCoupon(couponRow(a.id, 'hash-1'))).toBe('taken');
      expect(
        (await repo.couponByHash(FIRST_VENUE.id, 'hash-1'))?.rules,
      ).toEqual(c.rules);
      const row = bookingRow(a.id);
      await repo.insertBooking(
        row,
        [],
        [{ couponId: c.id, bookingId: row.id, playerId: a.id, at: T0 }],
      );
      expect(await repo.couponUses(c.id, a.id)).toEqual({ total: 1, mine: 1 });
      expect(await repo.couponUses(c.id, 'someone')).toEqual({
        total: 1,
        mine: 0,
      });
      expect(await repo.cancelBooking(row.id, SIX)).toBe(true);
      expect(await repo.cancelBooking(row.id, SIX)).toBe(false);
      expect((await repo.bookingById(row.id))?.status).toBe('cancelled');
      expect(await repo.couponUses(c.id, a.id)).toEqual({ total: 0, mine: 0 });
      await repo.setCouponActive(c.id, false);
      expect(await repo.couponByHash(FIRST_VENUE.id, 'hash-1')).toBeNull();
      expect(await repo.insertCoupon(couponRow(a.id, 'hash-1'))).toBe('ok');
      expect(await repo.couponsOf(FIRST_VENUE.id)).toHaveLength(2);
    });

    it('keeps fights and their changes', async () => {
      const repo = await make();
      const a = person('aa_1');
      await repo.insertPlayer(a);
      const clan = (tag: string) => ({
        id: newId(),
        tag,
        tagKey: tag.toLowerCase(),
        name: tag,
        motto: '',
        venueId: FIRST_VENUE.id,
        recruiting: true,
        createdBy: a.id,
        createdAt: T0,
        disbandedAt: null,
      });
      const [x, y] = [clan('XXX'), clan('YYY')];
      await repo.insertClan(x, {
        clanId: x.id,
        playerId: a.id,
        role: 'leader',
        joinedAt: T0,
        leftAt: null,
      });
      const b = person('bb_1');
      await repo.insertPlayer(b);
      await repo.insertClan(y, {
        clanId: y.id,
        playerId: b.id,
        role: 'leader',
        joinedAt: T0,
        leftAt: null,
      });
      const fight = {
        id: newId(),
        venueId: FIRST_VENUE.id,
        challengerId: x.id,
        challengedId: y.id,
        slots: [SIX, SEVEN],
        status: 'proposed' as const,
        slot: null,
        bookingId: null,
        result: null,
        createdBy: a.id,
        createdAt: T0,
        decidedAt: null,
      };
      await repo.insertFight(fight);
      await repo.updateFight(fight.id, {
        status: 'accepted',
        slot: SEVEN,
        decidedAt: SIX,
      });
      expect(await repo.fightById(fight.id)).toEqual({
        ...fight,
        status: 'accepted',
        slot: SEVEN,
        decidedAt: SIX,
      });
      expect(await repo.fightsOfClan(y.id)).toHaveLength(1);
    });

    it('keeps notices newest first, marks them read and forgets old ones', async () => {
      const repo = await make();
      const a = person('aa_1');
      await repo.insertPlayer(a);
      const notice = (at: string) => ({
        id: newId(),
        playerId: a.id,
        kind: 'friend-request' as const,
        data: { who: 'bb_1' },
        createdAt: at,
        readAt: null,
      });
      await repo.insertNotices([notice(T0), notice(SIX)]);
      const list = await repo.noticesOf(a.id, 10);
      expect(list.map((n) => n.createdAt)).toEqual([SIX, T0]);
      expect(list[0].data).toEqual({ who: 'bb_1' });
      await repo.markNoticesRead(a.id, SEVEN);
      expect((await repo.noticesOf(a.id, 10)).map((n) => n.readAt)).toEqual([
        SEVEN,
        SEVEN,
      ]);
      expect(await repo.deleteNoticesBefore(SIX)).toBe(1);
      expect(await repo.noticesOf(a.id, 10)).toHaveLength(1);
    });
  });
}
