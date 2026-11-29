import { newId } from '@ah/products/lasertag/domain';
import { FIRST_GEAR, FIRST_MAP, FIRST_VENUE } from './lib/first-venue';
import type { Ceremony, PasskeyVerifier, StoredPasskey } from './lib/passkeys';
import type { LasertagRepository, PlayerRow } from './lib/repository';

/**
 * A passkey verifier for tests. A "credential" is
 * `{ id, rawId, type: 'public-key', response: { challenge, signCount? } }`:
 * it passes when it echoes the challenge, which is what a real
 * authenticator's signature proves.
 */
export function fakePasskeys(): PasskeyVerifier & {
  readonly lastChallenge: () => string;
} {
  let last = '';
  const ceremony = (): Ceremony => {
    last = `challenge-${newId()}`;
    return { options: { challenge: last }, challenge: last };
  };
  const echo = (credential: unknown, challenge: string) => {
    const c = credential as {
      id?: string;
      response?: { challenge?: string; signCount?: number };
    };
    return c.response?.challenge === challenge && c.id ? c : null;
  };
  return {
    lastChallenge: () => last,
    async registrationOptions() {
      return ceremony();
    },
    async verifyRegistration(credential, challenge) {
      const c = echo(credential, challenge);
      return c?.id
        ? {
            id: c.id,
            publicKey: 'fake-key',
            counter: 0,
            transports: ['internal'],
          }
        : null;
    },
    async authenticationOptions() {
      return ceremony();
    },
    async verifyAuthentication(credential, challenge, stored: StoredPasskey) {
      const c = echo(credential, challenge);
      if (!c || c.id !== stored.id) return null;
      return c.response?.signCount ?? stored.counter + 1;
    },
  };
}

/** What a browser would send back for the last ceremony. */
export function fakeCredential(
  id: string,
  challenge: string,
  signCount?: number,
) {
  return {
    id,
    rawId: id,
    type: 'public-key' as const,
    response: { challenge, ...(signCount === undefined ? {} : { signCount }) },
  };
}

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

const player = (overrides: Partial<PlayerRow> = {}): PlayerRow => ({
  id: newId(),
  handle: 'nour_7',
  handleKey: 'nour_7',
  displayName: 'Nour',
  language: 'ar',
  country: 'TN',
  birthYear: 2001,
  minor: false,
  badgeKey: 'k'.repeat(43),
  createdAt: '2026-11-27T10:00:00.000Z',
  ...overrides,
});

/**
 * What every store must do, for the memory store and the D1 store alike.
 * Pass the test runner's functions so this file doesn't import one.
 */
export function runRepositoryContract(
  name: string,
  make: () => Promise<LasertagRepository> | LasertagRepository,
  { describe, it, expect }: { describe: Suite; it: Test; expect: Expect },
): void {
  describe(`${name} repository contract`, () => {
    it('keeps handles unique by key', async () => {
      const repo = await make();
      expect(await repo.insertPlayer(player())).toBe('ok');
      expect(await repo.insertPlayer(player({ handle: 'NOUR_7' }))).toBe(
        'handle-taken',
      );
      const found = await repo.playerByHandleKey('nour_7');
      expect(found?.displayName).toBe('Nour');
    });

    it('stores passkeys and their counters', async () => {
      const repo = await make();
      const p = player();
      await repo.insertPlayer(p);
      await repo.insertPasskey({
        id: 'cred-1',
        playerId: p.id,
        publicKey: 'pk',
        counter: 0,
        transports: ['internal', 'hybrid'],
        createdAt: p.createdAt,
        lastUsedAt: null,
      });
      await repo.touchPasskey('cred-1', 5, '2026-11-27T11:00:00.000Z');
      const stored = await repo.passkeyById('cred-1');
      expect(stored?.counter).toBe(5);
      expect(stored?.transports).toEqual(['internal', 'hybrid']);
      expect(await repo.passkeysOf(p.id)).toHaveLength(1);
    });

    it('gives a challenge out once', async () => {
      const repo = await make();
      const row = {
        id: newId(),
        kind: 'signin' as const,
        challenge: 'c',
        expiresAt: '2026-11-27T10:05:00.000Z',
        data: null,
      };
      await repo.putChallenge(row);
      expect(await repo.takeChallenge(row.id)).toEqual(row);
      expect(await repo.takeChallenge(row.id)).toBeNull();
    });

    it('has the first venue with its map and 24 pieces of gear', async () => {
      const repo = await make();
      const venue = await repo.venueBySlug(FIRST_VENUE.slug);
      expect(venue).toEqual(FIRST_VENUE);
      expect(await repo.mapsOf(FIRST_VENUE.id)).toEqual([FIRST_MAP]);
      const gear = await repo.gearOf(FIRST_VENUE.id);
      expect(gear).toEqual(
        [...FIRST_GEAR].sort((a, b) => a.label.localeCompare(b.label)),
      );
    });

    it('lets a guest be claimed once, and moves their check-ins', async () => {
      const repo = await make();
      const p = player();
      await repo.insertPlayer(p);
      const guestId = newId();
      await repo.insertGuest({
        id: guestId,
        venueId: FIRST_VENUE.id,
        nickname: 'Rayen',
        claimHash: 'h1',
        createdAt: '2026-11-27T10:00:00.000Z',
        expiresAt: '2026-12-27T10:00:00.000Z',
        claimedBy: null,
      });
      const sessionId = newId();
      await repo.insertSession({
        id: sessionId,
        venueId: FIRST_VENUE.id,
        mapId: FIRST_MAP.id,
        openedAt: '2026-11-27T10:00:00.000Z',
        closedAt: null,
        capacity: 12,
      });
      await repo.insertCheckIn({
        id: newId(),
        sessionId,
        wearer: { kind: 'guest', id: guestId },
        vestId: FIRST_GEAR[0].id,
        blasterId: FIRST_GEAR[1].id,
        at: '2026-11-27T10:01:00.000Z',
        releasedAt: null,
      });
      expect((await repo.guestByClaimHash('h1'))?.id).toBe(guestId);
      expect(await repo.claimGuest(guestId, p.id)).toBe(true);
      expect(await repo.claimGuest(guestId, p.id)).toBe(false);
      const [moved] = await repo.checkInsOf(sessionId);
      expect(moved.wearer).toEqual({ kind: 'player', id: p.id });
    });

    it('deletes unclaimed guests once expired', async () => {
      const repo = await make();
      await repo.insertGuest({
        id: newId(),
        venueId: FIRST_VENUE.id,
        nickname: 'Old',
        claimHash: 'h2',
        createdAt: '2026-10-01T10:00:00.000Z',
        expiresAt: '2026-10-31T10:00:00.000Z',
        claimedBy: null,
      });
      expect(await repo.deleteExpiredGuests('2026-11-27T10:00:00.000Z')).toBe(
        1,
      );
      expect(await repo.guestByClaimHash('h2')).toBeNull();
    });

    it('uses a recovery code once, and not after it expires', async () => {
      const repo = await make();
      const p = player();
      await repo.insertPlayer(p);
      const base = {
        playerId: p.id,
        venueId: FIRST_VENUE.id,
        issuedBy: p.id,
        usedAt: null,
      };
      await repo.insertRecovery({
        ...base,
        hash: 'r1',
        expiresAt: '2026-11-28T10:00:00.000Z',
      });
      await repo.insertRecovery({
        ...base,
        hash: 'r2',
        expiresAt: '2026-11-26T10:00:00.000Z',
      });
      const at = '2026-11-27T10:00:00.000Z';
      expect(await repo.useRecovery('r1', at)).toBe(true);
      expect(await repo.useRecovery('r1', at)).toBe(false);
      expect(await repo.useRecovery('r2', at)).toBe(false);
    });

    it('allows one active check-in per vest and per wearer', async () => {
      const repo = await make();
      const sessionId = newId();
      await repo.insertSession({
        id: sessionId,
        venueId: FIRST_VENUE.id,
        mapId: FIRST_MAP.id,
        openedAt: '2026-11-27T10:00:00.000Z',
        closedAt: null,
        capacity: 12,
      });
      const base = {
        sessionId,
        blasterId: null,
        at: '2026-11-27T10:01:00.000Z',
        releasedAt: null,
      };
      const first = {
        ...base,
        id: newId(),
        wearer: { kind: 'guest' as const, id: newId() },
        vestId: FIRST_GEAR[0].id,
      };
      expect(await repo.insertCheckIn(first)).toBe('ok');
      expect(
        await repo.insertCheckIn({
          ...base,
          id: newId(),
          wearer: { kind: 'guest', id: newId() },
          vestId: FIRST_GEAR[0].id,
        }),
      ).toBe('conflict');
      expect(
        await repo.insertCheckIn({
          ...base,
          id: newId(),
          wearer: first.wearer,
          vestId: FIRST_GEAR[2].id,
        }),
      ).toBe('conflict');
      expect(
        await repo.releaseCheckIn(first.id, '2026-11-27T10:30:00.000Z'),
      ).toBe(true);
      expect(
        await repo.insertCheckIn({
          ...base,
          id: newId(),
          wearer: first.wearer,
          vestId: FIRST_GEAR[0].id,
        }),
      ).toBe('ok');
    });

    it('knows who still wears gear', async () => {
      const repo = await make();
      const sessionId = newId();
      await repo.insertSession({
        id: sessionId,
        venueId: FIRST_VENUE.id,
        mapId: FIRST_MAP.id,
        openedAt: '2026-11-27T10:00:00.000Z',
        closedAt: null,
        capacity: 12,
      });
      const wearer = { kind: 'guest' as const, id: newId() };
      const id = newId();
      expect(await repo.hasActiveCheckIn(wearer)).toBe(false);
      await repo.insertCheckIn({
        id,
        sessionId,
        wearer,
        vestId: FIRST_GEAR[0].id,
        blasterId: null,
        at: '2026-11-27T10:01:00.000Z',
        releasedAt: null,
      });
      expect(await repo.hasActiveCheckIn(wearer)).toBe(true);
      await repo.releaseCheckIn(id, '2026-11-27T10:30:00.000Z');
      expect(await repo.hasActiveCheckIn(wearer)).toBe(false);
    });

    it('closes a session and releases what is still checked in', async () => {
      const repo = await make();
      const sessionId = newId();
      await repo.insertSession({
        id: sessionId,
        venueId: FIRST_VENUE.id,
        mapId: FIRST_MAP.id,
        openedAt: '2026-11-27T10:00:00.000Z',
        closedAt: null,
        capacity: 12,
      });
      await repo.insertCheckIn({
        id: newId(),
        sessionId,
        wearer: { kind: 'guest', id: newId() },
        vestId: FIRST_GEAR[0].id,
        blasterId: null,
        at: '2026-11-27T10:01:00.000Z',
        releasedAt: null,
      });
      expect(await repo.openSessionsOf(FIRST_VENUE.id)).toHaveLength(1);
      await repo.closeSession(sessionId, '2026-11-27T11:00:00.000Z');
      expect(await repo.openSessionsOf(FIRST_VENUE.id)).toHaveLength(0);
      const [released] = await repo.checkInsOf(sessionId);
      expect(released.releasedAt).toBe('2026-11-27T11:00:00.000Z');
    });

    it('stores matches and their lines, which follow a claimed guest', async () => {
      const repo = await make();
      const p = player();
      await repo.insertPlayer(p);
      const guestId = newId();
      await repo.insertGuest({
        id: guestId,
        venueId: FIRST_VENUE.id,
        nickname: 'Rayen',
        claimHash: 'h-match',
        createdAt: '2026-11-27T10:00:00.000Z',
        expiresAt: '2026-12-27T10:00:00.000Z',
        claimedBy: null,
      });
      const sessionId = newId();
      await repo.insertSession({
        id: sessionId,
        venueId: FIRST_VENUE.id,
        mapId: FIRST_MAP.id,
        openedAt: '2026-11-27T10:00:00.000Z',
        closedAt: null,
        capacity: 12,
      });
      const stats = {
        slot: 0,
        team: 'red' as const,
        weapon: 'rifle' as const,
        shots: 10,
        hits: 4,
        accuracy: 0.4,
        tags: 2,
        deaths: 1,
        assists: 0,
        headshots: 1,
        hitsTaken: { head: 0, front: 1, back: 0, shoulder: 0 },
        longestStreak: 2,
        respawns: 1,
        timeAliveS: 100,
        distanceM: 50,
        infections: 0,
        infectedAtS: null,
        score: 220,
        placement: 1,
        nemesis: 1,
        victim: 1,
      };
      const heatmap = { cols: 2, rows: 1, cellM: 1, counts: [3, 4] };
      const matchId = newId();
      await repo.insertMatch(
        {
          id: matchId,
          sessionId,
          venueId: FIRST_VENUE.id,
          mapId: FIRST_MAP.id,
          mode: 'team-deathmatch',
          startedAt: '2026-11-27T10:05:00.000Z',
          durationS: 120,
          winner: 'red',
          simulated: true,
          seed: 3,
          teamScores: { red: 2, blue: 1 },
          mvp: 0,
          slotCount: 2,
          arena: { widthM: 30, lengthM: 20, measured: false },
          logKey: null,
          createdBy: p.id,
          createdAt: '2026-11-27T10:08:00.000Z',
        },
        [
          {
            matchId,
            slot: 0,
            wearer: { kind: 'guest', id: guestId },
            label: 'Rayen',
            team: 'red',
            weapon: 'rifle',
            won: true,
            stats,
            heatmap,
            ratingDelta: 7,
          },
          {
            matchId,
            slot: 1,
            wearer: null,
            label: 'Bot 2',
            team: 'blue',
            weapon: 'rifle',
            won: false,
            stats: { ...stats, slot: 1, team: 'blue', placement: 2 },
            heatmap,
            ratingDelta: null,
          },
        ],
      );
      const match = await repo.matchById(matchId);
      expect(match?.teamScores).toEqual({ red: 2, blue: 1 });
      expect(match?.arena).toEqual({
        widthM: 30,
        lengthM: 20,
        measured: false,
      });
      expect(match?.simulated).toBe(true);
      const lines = await repo.matchPlayers(matchId);
      expect(lines.map((l) => l.label)).toEqual(['Rayen', 'Bot 2']);
      expect(lines[0].stats).toEqual(stats);
      expect(lines[0].heatmap).toEqual(heatmap);
      expect(lines[1].wearer).toBeNull();

      await repo.setLogKey(matchId, 'logs/x.json');
      expect((await repo.matchById(matchId))?.logKey).toBe('logs/x.json');

      expect(await repo.claimGuest(guestId, p.id)).toBe(true);
      const mine = await repo.matchesOf({ kind: 'player', id: p.id }, 10);
      expect(mine.map((m) => m.match.id)).toEqual([matchId]);
      expect(mine[0].line.won).toBe(true);
      expect(mine[0].line.ratingDelta).toBe(7);

      // Boards count players only, by venue or country, since a date.
      const all = await repo.leaderboard({
        venueId: FIRST_VENUE.id,
        since: null,
      });
      expect(all).toEqual([
        {
          playerId: p.id,
          handle: p.handle,
          games: 1,
          wins: 1,
          tags: 2,
          score: 220,
        },
      ]);
      expect(
        await repo.leaderboard({
          country: FIRST_VENUE.country,
          since: '2026-11-27T00:00:00.000Z',
        }),
      ).toHaveLength(1);
      expect(
        await repo.leaderboard({
          venueId: FIRST_VENUE.id,
          since: '2026-11-28T00:00:00.000Z',
        }),
      ).toEqual([]);
      expect(await repo.leaderboard({ country: 'FR', since: null })).toEqual(
        [],
      );
    });

    it('keeps skills per player and family, replacing on save', async () => {
      const repo = await make();
      const p = player();
      await repo.insertPlayer(p);
      const row = {
        playerId: p.id,
        family: 'team' as const,
        mu: 26.1,
        sigma: 7.9,
        games: 1,
        updatedAt: '2026-11-27T10:00:00.000Z',
      };
      await repo.saveSkills([row]);
      await repo.saveSkills([{ ...row, mu: 27.5, games: 2 }]);
      const team = await repo.skillsOf([p.id, 'nobody'], 'team');
      expect(team.size).toBe(1);
      expect(team.get(p.id)).toEqual({ ...row, mu: 27.5, games: 2 });
      expect((await repo.skillsOf([p.id], 'solo')).size).toBe(0);
    });

    it('keeps an expired guest’s match lines, without their name', async () => {
      const repo = await make();
      const guestId = newId();
      await repo.insertGuest({
        id: guestId,
        venueId: FIRST_VENUE.id,
        nickname: 'Gone',
        claimHash: 'h-gone',
        createdAt: '2026-10-01T10:00:00.000Z',
        expiresAt: '2026-10-31T10:00:00.000Z',
        claimedBy: null,
      });
      const sessionId = newId();
      await repo.insertSession({
        id: sessionId,
        venueId: FIRST_VENUE.id,
        mapId: FIRST_MAP.id,
        openedAt: '2026-10-01T10:00:00.000Z',
        closedAt: null,
        capacity: 12,
      });
      const matchId = newId();
      const line = {
        matchId,
        slot: 0,
        wearer: { kind: 'guest' as const, id: guestId },
        label: 'Gone',
        team: 'solo',
        weapon: 'rifle',
        won: false,
        stats: {
          slot: 0,
          team: 'solo' as const,
          weapon: 'rifle' as const,
          shots: 0,
          hits: 0,
          accuracy: 0,
          tags: 0,
          deaths: 0,
          assists: 0,
          headshots: 0,
          hitsTaken: { head: 0, front: 0, back: 0, shoulder: 0 },
          longestStreak: 0,
          respawns: 0,
          timeAliveS: 0,
          distanceM: 0,
          infections: 0,
          infectedAtS: null,
          score: 0,
          placement: 1,
          nemesis: null,
          victim: null,
        },
        heatmap: { cols: 1, rows: 1, cellM: 1, counts: [0] },
        ratingDelta: null,
      };
      await repo.insertMatch(
        {
          id: matchId,
          sessionId,
          venueId: FIRST_VENUE.id,
          mapId: FIRST_MAP.id,
          mode: 'free-for-all',
          startedAt: '2026-10-01T10:05:00.000Z',
          durationS: 60,
          winner: 'slot:0',
          simulated: true,
          seed: 1,
          teamScores: {},
          mvp: 0,
          slotCount: 1,
          arena: { widthM: 30, lengthM: 20, measured: false },
          logKey: null,
          createdBy: guestId,
          createdAt: '2026-10-01T10:08:00.000Z',
        },
        [line],
      );
      expect(await repo.deleteExpiredGuests('2026-11-27T10:00:00.000Z')).toBe(
        1,
      );
      const [kept] = await repo.matchPlayers(matchId);
      expect(kept.wearer).toBeNull();
      expect(kept.label).toBe('Guest');
    });

    it('records staff roles', async () => {
      const repo = await make();
      const p = player();
      await repo.insertPlayer(p);
      expect(await repo.staffCount(FIRST_VENUE.id)).toBe(0);
      await repo.addStaff({
        venueId: FIRST_VENUE.id,
        playerId: p.id,
        role: 'manager',
        since: p.createdAt,
      });
      expect(await repo.staffRole(FIRST_VENUE.id, p.id)).toBe('manager');
      expect(await repo.staffOf(p.id)).toEqual([
        { venueSlug: FIRST_VENUE.slug, role: 'manager' },
      ]);
    });
  });
}
export { runSocialContract } from './social-contract';
export { runBookingContract } from './booking-contract';
export { runGuardianContract } from './guardian-contract';
