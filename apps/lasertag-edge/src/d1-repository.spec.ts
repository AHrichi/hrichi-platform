import {
  FIRST_GEAR,
  FIRST_MAP,
  FIRST_VENUE,
  MemoryRepository,
} from '@ah/products/lasertag/server';
import {
  runRepositoryContract,
  runBookingContract,
  runEventContract,
  runGuardianContract,
  runSocialContract,
  runVenueContract,
} from '@ah/products/lasertag/server/testing';
import { emptyDb, migrate, sqliteD1 } from '../tests/sqlite-d1';
import { D1LasertagRepository } from './d1-repository';

runRepositoryContract('D1', () => new D1LasertagRepository(sqliteD1()), {
  describe,
  it,
  expect,
});
runGuardianContract('D1', () => new D1LasertagRepository(sqliteD1()), {
  describe,
  it,
  expect,
});
runBookingContract('D1', () => new D1LasertagRepository(sqliteD1()), {
  describe,
  it,
  expect,
});
runSocialContract('D1', () => new D1LasertagRepository(sqliteD1()), {
  describe,
  it,
  expect,
});
runVenueContract('D1', () => new D1LasertagRepository(sqliteD1()), {
  describe,
  it,
  expect,
});

runEventContract('D1', () => new D1LasertagRepository(sqliteD1()), {
  describe,
  it,
  expect,
});

describe('the first-venue migration', () => {
  it('inserts exactly the rows the server lib seeds', async () => {
    const d1 = new D1LasertagRepository(sqliteD1());
    const memory = new MemoryRepository();
    expect(await d1.venueBySlug(FIRST_VENUE.slug)).toEqual(
      await memory.venueBySlug(FIRST_VENUE.slug),
    );
    expect(await d1.mapsOf(FIRST_VENUE.id)).toEqual([FIRST_MAP]);
    expect(await d1.gearOf(FIRST_VENUE.id)).toEqual(
      await memory.gearOf(FIRST_VENUE.id),
    );
    expect(FIRST_GEAR).toHaveLength(24);
  });

  it('leaves alone the kits someone already used or marked', async () => {
    const db = emptyDb();
    migrate(db, '0000', '0010');
    const id = (label: string) =>
      FIRST_GEAR.find((g) => g.label === label)?.id ?? '';
    const [player, session] = [FIRST_VENUE.id, FIRST_MAP.id];
    db.exec(`
      INSERT INTO play_sessions (id, venue_id, map_id, opened_at, capacity)
        VALUES ('${session}', '${FIRST_VENUE.id}', '${FIRST_MAP.id}', '2026-12-28', 12);
      INSERT INTO checkins (id, session_id, wearer_kind, wearer_id, vest_id, blaster_id, at)
        VALUES ('c1', '${session}', 'player', '${player}', '${id('V-03')}', '${id('B-03')}', '2026-12-28');
      INSERT INTO audit_log (at, venue_id, actor_id, action, subject_id)
        VALUES ('2026-12-28', '${FIRST_VENUE.id}', '${player}', 'gear.repair', '${id('B-07')}');
      UPDATE gear SET status = 'repair' WHERE id = '${id('B-07')}';
    `);
    migrate(db, '0010');
    const gear = await new D1LasertagRepository(sqliteD1(db)).gearOf(
      FIRST_VENUE.id,
    );
    expect(
      gear
        .filter((g) => g.status !== 'planned')
        .map((g) => [g.label, g.status]),
    ).toEqual([
      ['B-03', 'ready'],
      ['B-07', 'repair'],
      ['V-03', 'ready'],
      ['V-07', 'ready'],
    ]);
  });
});
