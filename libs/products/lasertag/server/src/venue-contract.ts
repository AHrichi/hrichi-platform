import { newId } from '@ah/products/lasertag/domain';
import { FIRST_GEAR, FIRST_MAP, FIRST_VENUE } from './lib/first-venue';
import type { LasertagRepository } from './lib/repository';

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

const T0 = '2026-12-27T10:00:00.000Z';
const T1 = '2026-12-27T11:00:00.000Z';

/** What every store must do with a venue's settings, gear and team. */
export function runVenueContract(
  name: string,
  make: () => Promise<LasertagRepository> | LasertagRepository,
  { describe, it, expect }: { describe: Suite; it: Test; expect: Expect },
): void {
  const venueId = FIRST_VENUE.id;
  const person = async (repo: LasertagRepository, handle: string) => {
    const id = newId();
    await repo.insertPlayer({
      id,
      handle,
      handleKey: handle,
      displayName: handle,
      language: 'fr',
      country: 'TN',
      birthYear: 1990,
      minor: false,
      badgeKey: 'k'.repeat(43),
      createdAt: T0,
    });
    return id;
  };

  describe(`${name} venue contract`, () => {
    it('keeps the last calendar saved', async () => {
      const repo = await make();
      expect(await repo.calendarOf(venueId)).toBeNull();
      await repo.saveCalendar(venueId, '{"a":1}', T0);
      await repo.saveCalendar(venueId, '{"a":2}', T1);
      expect(await repo.calendarOf(venueId)).toBe('{"a":2}');
    });

    it('ticks a line of the opening list and takes it back', async () => {
      const repo = await make();
      const by = await person(repo, 'boss');
      await repo.setCheck(venueId, 'insurance', T0, by);
      await repo.setCheck(venueId, 'insurance', T1, by);
      await repo.setCheck(venueId, 'rehearsal', T0, by);
      expect([...(await repo.checksOf(venueId))].sort()).toEqual([
        ['insurance', T1],
        ['rehearsal', T0],
      ]);
      await repo.setCheck(venueId, 'insurance', null, by);
      expect([...(await repo.checksOf(venueId))]).toEqual([['rehearsal', T0]]);
    });

    it('keeps the notes, and refuses to save over ones not read', async () => {
      const repo = await make();
      const [boss, friend] = [
        await person(repo, 'boss'),
        await person(repo, 'friend'),
      ];
      expect(await repo.notesOf(venueId)).toBeNull();
      expect(await repo.saveNotes(venueId, 'too soon', 1, T0, boss)).toBe(
        false,
      );
      expect(await repo.saveNotes(venueId, 'one', 0, T0, boss)).toBe(true);
      // Both read the empty page; the second to save must read again.
      expect(await repo.saveNotes(venueId, 'mine', 0, T1, friend)).toBe(false);
      expect(await repo.notesOf(venueId)).toEqual({
        text: 'one',
        rev: 1,
        updatedAt: T0,
        updatedBy: boss,
      });
      expect(await repo.saveNotes(venueId, 'two', 1, T1, friend)).toBe(true);
      expect(await repo.saveNotes(venueId, 'old', 1, T1, boss)).toBe(false);
      expect(await repo.notesOf(venueId)).toEqual({
        text: 'two',
        rev: 2,
        updatedAt: T1,
        updatedBy: friend,
      });
    });

    it('counts what is kept', async () => {
      const repo = await make();
      await person(repo, 'boss');
      await person(repo, 'friend');
      const { bytes, ...counted } = await repo.numbersOf(venueId);
      expect(counted).toEqual({
        players: 2,
        matches: 0,
        events: 0,
        bookings: 0,
        phones: 0,
      });
      // The size only comes from Cloudflare itself.
      expect(bytes).toBeNull();
    });

    it('measures a map', async () => {
      const repo = await make();
      await repo.setMapSize(FIRST_MAP.id, { widthM: 24.5, lengthM: 18 });
      expect((await repo.mapsOf(venueId))[0].size).toEqual({
        widthM: 24.5,
        lengthM: 18,
      });
    });

    it('adds gear whole or not at all, and changes its state', async () => {
      const repo = await make();
      const kit = (label: string) => ({
        id: newId(),
        venueId,
        kind: 'vest' as const,
        label,
        pairedWith: null,
        status: 'ready' as const,
      });
      const fresh = kit('V-13');
      expect(await repo.insertGear([fresh])).toBe('ok');
      expect(await repo.insertGear([kit('V-14'), kit('V-13')])).toBe(
        'conflict',
      );
      expect(await repo.gearOf(venueId)).toHaveLength(FIRST_GEAR.length + 1);
      await repo.setGearStatus(fresh.id, 'repair');
      expect(await repo.gearById(fresh.id)).toEqual({
        ...fresh,
        status: 'repair',
      });
      await repo.setGearStatus(fresh.id, 'planned');
      expect((await repo.gearById(fresh.id))?.status).toBe('planned');
      await repo.setGearStatus(fresh.id, 'ready');
      expect(await repo.gearById(fresh.id)).toEqual(fresh);
      const later = { ...kit('V-15'), status: 'planned' as const };
      await repo.insertGear([later]);
      expect(await repo.gearById(later.id)).toEqual(later);
      expect(await repo.gearById(newId())).toBeNull();
    });

    it('lists the team and never loses the last manager', async () => {
      const repo = await make();
      const boss = await person(repo, 'boss');
      const master = await person(repo, 'master');
      await repo.addStaff({
        venueId,
        playerId: boss,
        role: 'manager',
        since: T0,
      });
      await repo.addStaff({
        venueId,
        playerId: master,
        role: 'game-master',
        since: T1,
      });
      expect(
        (await repo.staffAt(venueId)).map((s) => [s.playerId, s.role]),
      ).toEqual([
        [boss, 'manager'],
        [master, 'game-master'],
      ]);
      expect(await repo.removeStaff(venueId, boss)).toBe(false);
      expect(await repo.removeStaff(venueId, master)).toBe(true);
      expect(await repo.staffAt(venueId)).toHaveLength(1);
    });
  });
}
