import {
  type CalendarBody,
  calendarBody,
  FIRST_VENUE_BOOKING,
  FIRST_VENUE_SLUG,
  openingList,
  type VenueView,
} from '@ah/products/lasertag/domain';
import { fakeCredential, fakePasskeys } from '../testing';
import { FIRST_MAP } from './first-venue';
import { MemoryRepository, WORKING_VENUE_SEED } from './memory-repository';
import { createService, ServiceError } from './service';

const BOOTSTRAP = 'open-sesame-warehouse';
const SLUG = FIRST_VENUE_SLUG;
/** Monday 28 December 2026, 18:00 in Tunis. */
const SIX_PM = '2026-12-28T17:00:00.000Z';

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
  const repo = new MemoryRepository(WORKING_VENUE_SEED);
  const passkeys = fakePasskeys();
  const service = createService({
    repo,
    passkeys,
    secret: 'a-test-secret-that-is-long-enough-for-hmac',
    bootstrapCode: BOOTSTRAP,
    now: () => new Date('2026-12-28T10:00:00Z'),
  });
  const signUp = async (handle: string, birthYear = 2000) => {
    const started = await service.signupStart({
      handle,
      displayName: handle,
      birthYear,
      language: 'en',
      country: 'TN',
    });
    const done = await service.signupFinish({
      challengeId: started.challengeId,
      credential: fakeCredential(`cred-${handle}`, passkeys.lastChallenge()),
    });
    return { token: done.token, id: done.player.id };
  };
  const boss = await signUp('boss_1');
  await service.staffClaim(boss.token, SLUG, { code: BOOTSTRAP });
  return { service, signUp, boss, repo };
}

const calendar = (change: Partial<CalendarBody> = {}): CalendarBody => ({
  ...calendarBody(FIRST_VENUE_BOOKING),
  ...change,
});

const left = (view: VenueView) =>
  openingList({
    maps: view.maps,
    gear: view.gear,
    calendarSet: view.calendarSet,
    teamSize: view.team.length,
    checks: view.checks,
  })
    .filter((line) => !line.done)
    .map((line) => line.id);

describe('the calendar and prices', () => {
  it('starts on placeholders, then follows what the manager saves', async () => {
    const { service, boss } = await world();
    expect((await service.venue(boss.token, SLUG)).calendarSet).toBe(false);
    const saved = await service.saveCalendar(
      boss.token,
      SLUG,
      calendar({
        capacity: 20,
        // Closed on Mondays.
        hours: FIRST_VENUE_BOOKING.hours.map(([o, c], day) =>
          day === 1 ? [0, 0] : [o, c],
        ),
      }),
    );
    expect(saved.outside).toBe(0);
    expect(saved.venue.calendarSet).toBe(true);
    const monday = await service.slots(boss.token, SLUG, '2026-12-28');
    expect(monday.slots).toEqual([]);
    const tuesday = await service.slots(boss.token, SLUG, '2026-12-29');
    expect(tuesday.capacity).toBe(20);
    expect(tuesday.slots[0].seatsLeft).toBe(20);
  });

  it('counts the bookings a new calendar leaves outside', async () => {
    const { service, boss } = await world();
    const booked = await service.book(boss.token, SLUG, {
      start: SIX_PM,
      kind: 'open',
      party: 2,
    });
    const saved = await service.saveCalendar(
      boss.token,
      SLUG,
      calendar({ hours: FIRST_VENUE_BOOKING.hours.map(() => [10, 16]) }),
    );
    expect(saved.outside).toBe(1);
    // The people who booked keep their time and price.
    const kept = await service.booking(boss.token, booked.id);
    expect(kept.start).toBe(SIX_PM);
    expect(kept.quote.total).toBe(booked.quote.total);
  });

  it('refuses a calendar that can’t work', async () => {
    const { service, boss } = await world();
    const save = (change: Partial<CalendarBody>) =>
      refusal(service.saveCalendar(boss.token, SLUG, calendar(change)));
    expect(
      await save({ hours: FIRST_VENUE_BOOKING.hours.map(() => [20, 10]) }),
    ).toBe('SETTINGS_INVALID:hours-order');
    expect(
      await save({ hours: FIRST_VENUE_BOOKING.hours.map(() => [0, 0]) }),
    ).toBe('SETTINGS_INVALID:always-closed');
    expect(await save({ capacity: 4, privateMin: 6 })).toBe(
      'SETTINGS_INVALID:private-size',
    );
    await service.book(boss.token, SLUG, {
      start: SIX_PM,
      kind: 'open',
      party: 2,
    });
    expect(await save({ slotMin: 90 })).toBe('SETTINGS_INVALID:slot-booked');
  });
});

describe('the gear register', () => {
  it('numbers new kits after the last one', async () => {
    const { service, boss } = await world();
    const view = await service.addKits(boss.token, SLUG, { count: 2 });
    const labels = view.gear.map((g) => g.label);
    expect(labels).toContain('V-13');
    expect(labels).toContain('B-14');
    const vest = view.gear.find((g) => g.label === 'V-13');
    const blaster = view.gear.find((g) => g.label === 'B-13');
    expect(vest?.pairedWith).toBe(blaster?.id);
    expect(blaster?.pairedWith).toBe(vest?.id);
  });

  it('stops at the venue’s limit', async () => {
    const { service, boss } = await world();
    await service.addKits(boss.token, SLUG, { count: 20 });
    expect(
      await refusal(service.addKits(boss.token, SLUG, { count: 20 })),
    ).toBe('GEAR_REFUSED:limit');
  });

  it('keeps a broken vest out of the next check-in', async () => {
    const { service, boss, signUp } = await world();
    const master = await signUp('master_1');
    await service.addStaff(boss.token, SLUG, {
      handle: '@master_1',
      role: 'game-master',
    });
    const vest = (await service.venue(boss.token, SLUG)).gear.find(
      (g) => g.label === 'V-01',
    );
    // Whoever finds it broken marks it, manager or not.
    await service.setGearStatus(master.token, vest?.id ?? '', {
      status: 'repair',
    });
    const { session } = await service.openSession(boss.token, SLUG, {
      mapId: FIRST_MAP.id,
    });
    expect(session.capacity).toBe(11);
    const { guest } = await service.createGuest(boss.token, SLUG, {
      nickname: 'Rayen',
    });
    expect(
      await refusal(
        service.checkIn(boss.token, session.id, {
          guestId: guest.id,
          gear: 'V-01',
        }),
      ),
    ).toBe('CHECKIN_REFUSED:gear-not-ready');
  });
});

describe('the team', () => {
  it('lets only a manager change things', async () => {
    const { service, boss, signUp } = await world();
    const master = await signUp('master_1');
    const stranger = await signUp('stranger_1');
    await service.addStaff(boss.token, SLUG, {
      handle: 'master_1',
      role: 'game-master',
    });
    // One at a time: a refusal nobody waits for yet counts as an error.
    const tries: readonly ((token: string) => Promise<unknown>)[] = [
      (token) => service.saveCalendar(token, SLUG, calendar()),
      (token) =>
        service.measureMap(token, SLUG, {
          mapId: FIRST_MAP.id,
          widthM: 20,
          lengthM: 20,
        }),
      (token) => service.addKits(token, SLUG, { count: 1 }),
      (token) =>
        service.setCheck(token, SLUG, { check: 'insurance', done: true }),
      (token) =>
        service.addStaff(token, SLUG, { handle: 'boss_1', role: 'manager' }),
      (token) => service.removeStaff(token, SLUG, boss.id),
    ];
    for (const { token } of [master, stranger]) {
      for (const attempt of tries) {
        expect(await refusal(attempt(token))).toBe('FORBIDDEN');
      }
    }
    expect(await refusal(service.venue(stranger.token, SLUG))).toBe(
      'FORBIDDEN',
    );
  });

  it('keeps one manager, takes adults, and once each', async () => {
    const { service, boss, signUp } = await world();
    await signUp('teen_1', 2011);
    const add = (handle: string) =>
      refusal(
        service.addStaff(boss.token, SLUG, { handle, role: 'game-master' }),
      );
    expect(await add('teen_1')).toBe('STAFF_REFUSED:minor');
    expect(await add('nobody_1')).toBe('NOT_FOUND');
    expect(await add('boss_1')).toBe('STAFF_REFUSED:already');
    expect(await refusal(service.removeStaff(boss.token, SLUG, boss.id))).toBe(
      'STAFF_REFUSED:last-manager',
    );
  });
});

describe('the opening list', () => {
  it('starts with the law and empties as things get done', async () => {
    const { service, boss, signUp } = await world();
    const start = left(await service.venue(boss.token, SLUG));
    expect(start.slice(0, 2)).toEqual(['minors-law', 'toy-law']);
    expect(start).not.toContain('kits');
    await signUp('master_1');
    await service.addStaff(boss.token, SLUG, {
      handle: 'master_1',
      role: 'game-master',
    });
    await service.measureMap(boss.token, SLUG, {
      mapId: FIRST_MAP.id,
      widthM: 24.5,
      lengthM: 18,
    });
    await service.saveCalendar(boss.token, SLUG, calendar());
    for (const check of [
      'minors-law',
      'toy-law',
      'insurance',
      'fire-safety',
      'gear-test',
      'rehearsal',
    ]) {
      await service.setCheck(boss.token, SLUG, { check, done: true });
    }
    expect(left(await service.venue(boss.token, SLUG))).toEqual([]);
    const undone = await service.setCheck(boss.token, SLUG, {
      check: 'insurance',
      done: false,
    });
    expect(left(undone)).toEqual(['insurance']);
  });
});
