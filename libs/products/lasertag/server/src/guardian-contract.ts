import { newId, type SlotStats } from '@ah/products/lasertag/domain';
import { FIRST_MAP, FIRST_VENUE } from './lib/first-venue';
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

const T0 = '2026-11-29T10:00:00.000Z';

function person(handle: string, minor = false): PlayerRow {
  return {
    id: newId(),
    handle,
    handleKey: handle,
    displayName: handle,
    language: 'en',
    country: 'TN',
    birthYear: minor ? 2016 : 1985,
    minor,
    badgeKey: 'k'.repeat(43),
    createdAt: T0,
  };
}

/** The guardian part of the store contract (P6): both stores run it. */
export function runGuardianContract(
  name: string,
  make: () => Promise<LasertagRepository> | LasertagRepository,
  { describe, it, expect }: { describe: Suite; it: Test; expect: Expect },
): void {
  describe(`${name} guardian contract`, () => {
    it('keeps a child with the consent, and a handle once', async () => {
      const repo = await make();
      const parent = person('mama_1');
      await repo.insertPlayer(parent);
      const child = person('kid_1', true);
      const link = {
        childId: child.id,
        guardianId: parent.id,
        consentVersion: 'tn-2026-11',
        consentedAt: T0,
      };
      expect(await repo.insertChild(child, link)).toBe('ok');
      expect(
        await repo.insertChild(
          { ...person('kid_1', true) },
          { ...link, childId: newId() },
        ),
      ).toBe('handle-taken');
      const children = await repo.childrenOf(parent.id);
      expect(
        children.map((c) => [
          c.player.handle,
          c.player.minor,
          c.link.consentVersion,
        ]),
      ).toEqual([['kid_1', true, 'tn-2026-11']]);
      expect(await repo.guardianLinkOf(child.id)).toEqual(link);
    });

    it('erases a player everywhere, keeping their games without a name', async () => {
      const repo = await make();
      const parent = person('mama_1');
      const child = person('kid_1', true);
      await repo.insertPlayer(parent);
      await repo.insertChild(child, {
        childId: child.id,
        guardianId: parent.id,
        consentVersion: 'tn-2026-11',
        consentedAt: T0,
      });
      await repo.insertPasskey({
        id: 'cred-kid',
        playerId: child.id,
        publicKey: 'pk',
        counter: 0,
        transports: [],
        createdAt: T0,
        lastUsedAt: null,
      });
      const [low, high] =
        parent.id < child.id ? [parent.id, child.id] : [child.id, parent.id];
      await repo.putFriendship({
        low,
        high,
        requestedBy: parent.id,
        createdAt: T0,
        acceptedAt: T0,
      });
      const booking = {
        id: newId(),
        code: 'KIDB00K1',
        venueId: FIRST_VENUE.id,
        start: '2026-12-01T17:00:00.000Z',
        kind: 'open' as const,
        packageId: null,
        party: 2,
        ownerId: child.id,
        status: 'confirmed' as const,
        quote: { lines: [], subtotal: 0, discounts: [], total: 0 },
        createdAt: T0,
        cancelledAt: null,
        fightId: null,
      };
      await repo.insertBooking(
        booking,
        [
          {
            bookingId: booking.id,
            playerId: parent.id,
            answer: 'invited',
            at: T0,
          },
        ],
        [],
      );
      await repo.insertNotices([
        {
          id: newId(),
          playerId: child.id,
          kind: 'friend-accepted',
          data: { who: 'mama_1' },
          createdAt: T0,
          readAt: null,
        },
      ]);
      const sessionId = newId();
      await repo.insertSession({
        id: sessionId,
        venueId: FIRST_VENUE.id,
        mapId: FIRST_MAP.id,
        openedAt: T0,
        closedAt: null,
        capacity: 12,
      });
      const matchId = newId();
      await repo.insertMatch(
        {
          id: matchId,
          sessionId,
          venueId: FIRST_VENUE.id,
          mapId: FIRST_MAP.id,
          mode: 'free-for-all',
          startedAt: T0,
          durationS: 60,
          winner: 'slot:0',
          simulated: true,
          seed: 1,
          teamScores: {},
          mvp: 0,
          slotCount: 1,
          arena: { widthM: 30, lengthM: 20, measured: false },
          logKey: null,
          createdBy: parent.id,
          createdAt: T0,
        },
        [
          {
            matchId,
            slot: 0,
            wearer: { kind: 'player', id: child.id },
            label: 'kid_1',
            team: 'solo',
            weapon: 'rifle',
            won: true,
            stats: {
              score: 10,
              tags: 1,
              placement: 1,
              slot: 0,
            } as unknown as SlotStats,
            heatmap: { cols: 1, rows: 1, cellM: 1, counts: [1] },
            ratingDelta: null,
          },
        ],
      );

      await repo.erasePlayer(child.id);
      expect(await repo.playerById(child.id)).toBeNull();
      expect(await repo.passkeysOf(child.id)).toEqual([]);
      expect(await repo.friendshipsOf(parent.id)).toEqual([]);
      expect(await repo.bookingsOf(parent.id, T0)).toEqual([]);
      expect(await repo.noticesOf(child.id, 10)).toEqual([]);
      expect(await repo.childrenOf(parent.id)).toEqual([]);
      expect(await repo.guardianLinkOf(child.id)).toBeNull();
      const [line] = await repo.matchPlayers(matchId);
      expect([line.wearer, line.label]).toEqual([null, 'Player']);
      expect(await repo.playerById(parent.id)).toEqual(parent);
    });
  });
}
