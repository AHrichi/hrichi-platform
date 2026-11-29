import { FIRST_VENUE_SLUG } from '@ah/products/lasertag/domain';
import { fakeCredential, fakePasskeys } from '../testing';
import { MemoryRepository } from './memory-repository';
import { createService, ServiceError } from './service';

const BOOTSTRAP = 'open-sesame-warehouse';
const SLUG = FIRST_VENUE_SLUG;
/** Monday 30 November 2026, 18:00 in Tunis. */
const SIX_PM = '2026-11-30T17:00:00.000Z';
const SEVEN_PM = '2026-11-30T18:00:00.000Z';

async function refusal(promise: Promise<unknown>) {
  try {
    await promise;
    return 'resolved';
  } catch (error) {
    if (error instanceof ServiceError) {
      return error.detail ? `${error.code}:${error.detail}` : error.code;
    }
    throw error;
  }
}

async function world() {
  let clock = new Date('2026-11-30T10:00:00Z');
  const repo = new MemoryRepository();
  const passkeys = fakePasskeys();
  const service = createService({
    repo,
    passkeys,
    secret: 'a-test-secret-that-is-long-enough-for-hmac',
    bootstrapCode: BOOTSTRAP,
    now: () => clock,
  });
  const signUp = async (handle: string) => {
    const started = await service.signupStart({
      handle,
      displayName: handle,
      birthYear: 2000,
      language: 'en',
      country: 'TN',
    });
    const done = await service.signupFinish({
      challengeId: started.challengeId,
      credential: fakeCredential(`cred-${handle}`, passkeys.lastChallenge()),
    });
    return { token: done.token, id: done.player.id, handle };
  };
  const boss = await signUp('boss_1');
  await service.staffClaim(boss.token, SLUG, { code: BOOTSTRAP });
  const befriend = async (
    a: { token: string },
    b: { token: string; handle: string },
    aHandle: string,
  ) => {
    await service.addFriend(a.token, { handle: b.handle });
    await service.addFriend(b.token, { handle: aHandle });
  };
  return {
    service,
    signUp,
    boss,
    befriend,
    at: (iso: string) => {
      clock = new Date(iso);
    },
  };
}

describe('slots and bookings', () => {
  it('lists a day’s slots and counts seats as people book', async () => {
    const w = await world();
    const nour = await w.signUp('nour_7');
    const day = await w.service.slots(nour.token, SLUG, '2026-11-30');
    expect(day.slots).toHaveLength(8);
    expect(day.slots.find((s) => s.start === SIX_PM)).toMatchObject({
      seatsLeft: 12,
      bookable: true,
    });
    const booked = await w.service.book(nour.token, SLUG, {
      start: SIX_PM,
      kind: 'open',
      party: 4,
    });
    expect(booked).toMatchObject({
      kind: 'open',
      party: 4,
      mine: true,
      status: 'confirmed',
    });
    expect(booked.code).toMatch(/^BQ-[0-9A-Z]{8}$/);
    expect(booked.quote).toMatchObject({
      subtotal: 60_000,
      total: 60_000,
      currency: 'TND',
    });
    const after = await w.service.slots(nour.token, SLUG, '2026-11-30');
    expect(after.slots.find((s) => s.start === SIX_PM)?.seatsLeft).toBe(8);
  });

  it('keeps private slots whole, with a minimum group', async () => {
    const w = await world();
    const nour = await w.signUp('nour_7');
    expect(
      await refusal(
        w.service.book(nour.token, SLUG, {
          start: SIX_PM,
          kind: 'private',
          party: 4,
        }),
      ),
    ).toBe('BOOKING_REFUSED:private-small');
    const party = await w.service.book(nour.token, SLUG, {
      start: SIX_PM,
      kind: 'private',
      party: 8,
      packageId: 'birthday',
    });
    expect(party.quote.total).toBe(8 * 13_000 + 8 * 5_000);
    const sami = await w.signUp('sami_3');
    expect(
      await refusal(
        w.service.book(sami.token, SLUG, {
          start: SIX_PM,
          kind: 'open',
          party: 1,
        }),
      ),
    ).toBe('BOOKING_REFUSED:private-taken');
  });

  it('invites friends only, who see it and answer', async () => {
    const w = await world();
    const nour = await w.signUp('nour_7');
    const sami = await w.signUp('sami_3');
    const stranger = await w.signUp('other_9');
    await w.befriend(nour, sami, 'nour_7');
    expect(
      await refusal(
        w.service.book(nour.token, SLUG, {
          start: SIX_PM,
          kind: 'open',
          party: 2,
          invite: ['other_9'],
        }),
      ),
    ).toBe('BOOKING_REFUSED:not-a-friend');
    void stranger;
    const booked = await w.service.book(nour.token, SLUG, {
      start: SIX_PM,
      kind: 'open',
      party: 2,
      invite: ['@sami_3'],
    });
    const theirs = await w.service.myBookings(sami.token);
    expect(theirs.map((b) => [b.id, b.mine, b.myAnswer])).toEqual([
      [booked.id, false, 'invited'],
    ]);
    const inbox = await w.service.inbox(sami.token);
    expect(inbox.items.map((i) => i.kind)).toContain('booking-invite');
    const answered = await w.service.answerInvite(sami.token, booked.id, true);
    expect(answered.invited).toEqual([
      { handle: 'sami_3', answer: 'accepted' },
    ]);
  });

  it('cancels free until two hours before', async () => {
    const w = await world();
    const nour = await w.signUp('nour_7');
    const booked = await w.service.book(nour.token, SLUG, {
      start: SIX_PM,
      kind: 'open',
      party: 2,
    });
    w.at('2026-11-30T15:30:00Z');
    expect(await refusal(w.service.cancelBooking(nour.token, booked.id))).toBe(
      'BOOKING_REFUSED:too-late',
    );
    w.at('2026-11-30T14:30:00Z');
    expect((await w.service.cancelBooking(nour.token, booked.id)).status).toBe(
      'cancelled',
    );
  });

  it('shows the counter its day, and finds a booking by code', async () => {
    const w = await world();
    const nour = await w.signUp('nour_7');
    const booked = await w.service.book(nour.token, SLUG, {
      start: SIX_PM,
      kind: 'open',
      party: 3,
    });
    const day = await w.service.venueBookings(w.boss.token, SLUG, '2026-11-30');
    expect(day.map((b) => [b.owner, b.party])).toEqual([['nour_7', 3]]);
    const found = await w.service.bookingByCode(
      w.boss.token,
      SLUG,
      booked.code.toLowerCase(),
    );
    expect(found.id).toBe(booked.id);
    expect(await refusal(w.service.venueBookings(nour.token, SLUG, null))).toBe(
      'FORBIDDEN',
    );
  });
});

describe('coupons', () => {
  it('lets managers make campaign codes that apply by the rules', async () => {
    const w = await world();
    const nour = await w.signUp('nour_7');
    const made = await w.service.createCoupon(w.boss.token, SLUG, {
      label: 'Welcome 20 %',
      kind: 'percent',
      value: 20,
      code: 'barq welcome',
      firstVisitOnly: true,
    });
    expect(made.code).toBe('BARQWELCOME');
    expect(
      await refusal(
        w.service.createCoupon(nour.token, SLUG, {
          label: 'x',
          kind: 'amount',
          value: 1,
        }),
      ),
    ).toBe('FORBIDDEN');
    const priced = await w.service.quote(nour.token, SLUG, {
      start: SIX_PM,
      kind: 'open',
      party: 4,
      codes: ['BarqWelcome', 'NOPE-NOPE'],
    });
    expect(priced.total).toBe(48_000);
    expect(priced.refused).toEqual([{ code: 'NOPE-NOPE', problem: 'unknown' }]);
    const booked = await w.service.book(nour.token, SLUG, {
      start: SIX_PM,
      kind: 'open',
      party: 4,
      codes: ['BARQWELCOME'],
    });
    expect(booked.quote.discounts).toEqual([
      expect.objectContaining({ label: 'Welcome 20 %', amount: 12_000 }),
    ]);
    expect(
      await refusal(
        w.service.book(nour.token, SLUG, {
          start: SEVEN_PM,
          kind: 'open',
          party: 4,
          codes: ['BARQWELCOME'],
        }),
      ),
    ).toBe('COUPON_INVALID:first-visit');
    expect((await w.service.coupons(w.boss.token, SLUG))[0]).toMatchObject({
      uses: 1,
      active: true,
    });
  });

  it('binds personal codes to one player, and frees a use on cancelling', async () => {
    const w = await world();
    const nour = await w.signUp('nour_7');
    const sami = await w.signUp('sami_3');
    const gift = await w.service.createCoupon(w.boss.token, SLUG, {
      label: 'Birthday game',
      kind: 'free-game',
      value: 0,
      forHandle: 'nour_7',
    });
    expect(gift.code).toMatch(/^[0-9A-Z]{5}-[0-9A-Z]{5}$/);
    const code = gift.code ?? '';
    expect(
      await refusal(
        w.service.book(sami.token, SLUG, {
          start: SIX_PM,
          kind: 'open',
          party: 2,
          codes: [code],
        }),
      ),
    ).toBe('COUPON_INVALID:not-yours');
    const first = await w.service.book(nour.token, SLUG, {
      start: SIX_PM,
      kind: 'open',
      party: 2,
      codes: [code],
    });
    expect(first.quote.total).toBe(15_000);
    expect(
      await refusal(
        w.service.book(nour.token, SLUG, {
          start: SEVEN_PM,
          kind: 'open',
          party: 2,
          codes: [code],
        }),
      ),
    ).toBe('COUPON_INVALID:used');
    await w.service.cancelBooking(nour.token, first.id);
    const again = await w.service.book(nour.token, SLUG, {
      start: SEVEN_PM,
      kind: 'open',
      party: 2,
      codes: [code],
    });
    expect(again.quote.total).toBe(15_000);
  });
});

describe('clan fights', () => {
  it('challenges, accepts a slot for both clans, and records the result', async () => {
    const w = await world();
    const a = await w.signUp('alpha_1');
    const b = await w.signUp('bravo_1');
    await w.service.createClan(a.token, {
      name: 'Alpha Wolves',
      tag: 'alf',
      venue: SLUG,
    });
    await w.service.createClan(b.token, {
      name: 'Bravo Owls',
      tag: 'brv',
      venue: SLUG,
    });
    expect(
      await refusal(
        w.service.challenge(a.token, SLUG, { tag: 'alf', slots: [SIX_PM] }),
      ),
    ).toBe('FIGHT_REFUSED:same-clan');
    const fight = await w.service.challenge(a.token, SLUG, {
      tag: 'BRV',
      slots: [SIX_PM, SEVEN_PM],
    });
    expect(fight).toMatchObject({
      status: 'proposed',
      side: 'challenger',
      canAnswer: false,
    });
    expect((await w.service.inbox(b.token)).items.map((i) => i.kind)).toContain(
      'fight-challenge',
    );
    expect(
      await refusal(w.service.acceptFight(a.token, fight.id, { slot: SIX_PM })),
    ).toBe('FORBIDDEN');
    expect(
      await refusal(
        w.service.acceptFight(b.token, fight.id, {
          slot: '2026-11-30T19:00:00Z',
        }),
      ),
    ).toBe('FIGHT_REFUSED:not-a-proposal');

    const accepted = await w.service.acceptFight(b.token, fight.id, {
      slot: SEVEN_PM,
    });
    expect(accepted).toMatchObject({ status: 'accepted', slot: SEVEN_PM });
    const booking = await w.service.booking(a.token, accepted.bookingId ?? '');
    expect(booking).toMatchObject({
      kind: 'private',
      packageId: 'clan-war',
      fightId: fight.id,
    });
    expect((await w.service.inbox(a.token)).items.map((i) => i.kind)).toContain(
      'fight-accepted',
    );

    expect(
      await refusal(
        w.service.fightResult(w.boss.token, fight.id, { result: 'challenged' }),
      ),
    ).toBe('FIGHT_REFUSED:not-started');
    w.at('2026-11-30T18:30:00Z');
    expect(
      await refusal(
        w.service.fightResult(a.token, fight.id, { result: 'challenger' }),
      ),
    ).toBe('FORBIDDEN');
    const played = await w.service.fightResult(w.boss.token, fight.id, {
      result: 'challenged',
    });
    expect(played).toMatchObject({ status: 'played', result: 'challenged' });
    expect((await w.service.clan(a.token, 'brv')).clan.record).toEqual({
      wins: 1,
      losses: 0,
      draws: 0,
    });
    expect((await w.service.myClan(a.token)).clan?.record).toEqual({
      wins: 0,
      losses: 1,
      draws: 0,
    });
  });
});

describe('the inbox', () => {
  it('collects what concerns me, reminds me of tomorrow, and marks read', async () => {
    const w = await world();
    const nour = await w.signUp('nour_7');
    const sami = await w.signUp('sami_3');
    await w.service.addFriend(sami.token, { handle: 'nour_7' });
    await w.service.book(nour.token, SLUG, {
      start: SIX_PM,
      kind: 'open',
      party: 1,
    });
    const inbox = await w.service.inbox(nour.token);
    expect(
      inbox.items.map((i) => [i.kind, i.data['who'] ?? i.data['start']]),
    ).toEqual([
      ['booking-reminder', SIX_PM],
      ['friend-request', 'sami_3'],
    ]);
    expect(inbox.unread).toBe(2);
    const read = await w.service.readInbox(nour.token);
    // The reminder stays until the game: it isn't a message to dismiss.
    expect(read.unread).toBe(1);
  });

  it('starts every progress with no limited badges', async () => {
    const w = await world();
    const nour = await w.signUp('nour_7');
    expect((await w.service.progress(nour.token)).limited).toEqual([]);
  });
});

describe('coupon codes as typed', () => {
  it('finds a campaign code that also reads as a personal code', async () => {
    const w = await world();
    const nour = await w.signUp('nour_7');
    // Without dashes, BARQ-E2E-TEN is ten characters from the code alphabet.
    await w.service.createCoupon(w.boss.token, SLUG, {
      label: 'Ten off',
      kind: 'amount',
      value: 10_000,
      code: 'BARQ-E2E-TEN',
    });
    const priced = await w.service.quote(nour.token, SLUG, {
      start: SIX_PM,
      kind: 'open',
      party: 2,
      codes: ['barq-e2e-ten'],
    });
    expect(priced.refused).toEqual([]);
    expect(priced.total).toBe(20_000);
  });
});
