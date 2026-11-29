import { newId, type SlotStats } from '@ah/products/lasertag/domain';
import { FIRST_MAP, FIRST_VENUE } from './lib/first-venue';
import type { LasertagRepository, PlayerRow } from './lib/repository';
import type { ClanRow, MembershipRow } from './lib/social-repository';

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

const T0 = '2026-12-01T10:00:00.000Z';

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

function clanRow(tag: string, by: string): ClanRow {
  return {
    id: newId(),
    tag,
    tagKey: tag.toLowerCase(),
    name: `Clan ${tag}`,
    motto: '',
    venueId: FIRST_VENUE.id,
    recruiting: true,
    createdBy: by,
    createdAt: T0,
    disbandedAt: null,
  };
}

const leaderOf = (clan: ClanRow, playerId: string): MembershipRow => ({
  clanId: clan.id,
  playerId,
  role: 'leader',
  joinedAt: T0,
  leftAt: null,
});

/** The social part of the store contract (P4): both stores run it. */
export function runSocialContract(
  name: string,
  make: () => Promise<LasertagRepository> | LasertagRepository,
  { describe, it, expect }: { describe: Suite; it: Test; expect: Expect },
): void {
  describe(`${name} social contract`, () => {
    it('stores a friendship once per pair, and removes it', async () => {
      const repo = await make();
      const [a, b] = [person('aa_1'), person('bb_1')];
      await repo.insertPlayer(a);
      await repo.insertPlayer(b);
      const [low, high] = a.id < b.id ? [a.id, b.id] : [b.id, a.id];
      const row = {
        low,
        high,
        requestedBy: a.id,
        createdAt: T0,
        acceptedAt: null,
      };
      await repo.putFriendship(row);
      await repo.putFriendship({ ...row, acceptedAt: T0 });
      expect(await repo.friendship(low, high)).toEqual({
        ...row,
        acceptedAt: T0,
      });
      expect(await repo.friendshipsOf(b.id)).toHaveLength(1);
      expect(await repo.deleteFriendship(low, high)).toBe(true);
      expect(await repo.deleteFriendship(low, high)).toBe(false);
    });

    it('keeps tags unique among live clans and players to one clan', async () => {
      const repo = await make();
      const [a, b] = [person('aa_1'), person('bb_1')];
      await repo.insertPlayer(a);
      await repo.insertPlayer(b);
      const first = clanRow('WLF', a.id);
      expect(await repo.insertClan(first, leaderOf(first, a.id))).toBe('ok');
      const again = clanRow('WLF', b.id);
      expect(await repo.insertClan(again, leaderOf(again, b.id))).toBe(
        'tag-taken',
      );
      const second = clanRow('OWL', a.id);
      expect(await repo.insertClan(second, leaderOf(second, a.id))).toBe(
        'in-clan',
      );
      expect(await repo.clanById(second.id)).toBeNull();

      const join = {
        clanId: first.id,
        playerId: b.id,
        role: 'recruit' as const,
        joinedAt: T0,
        leftAt: null,
      };
      expect(await repo.addMember(join)).toBe('ok');
      expect(await repo.addMember(join)).toBe('conflict');
      await repo.setRole(first.id, b.id, 'officer');
      expect((await repo.membersOf(first.id)).map((m) => m.role)).toEqual([
        'leader',
        'officer',
      ]);
      expect(
        await repo.endMembership(first.id, b.id, '2026-12-02T10:00:00.000Z'),
      ).toBe(true);
      expect(await repo.membershipOf(b.id)).toBeNull();
      const stints = await repo.stintsOf(b.id);
      expect(stints.map((s) => [s.clan.tag, s.stint.leftAt])).toEqual([
        ['WLF', '2026-12-02T10:00:00.000Z'],
      ]);

      await repo.updateClan(first.id, { motto: 'Strike', recruiting: false });
      expect((await repo.clanByTagKey('wlf'))?.motto).toBe('Strike');
      expect(await repo.listClans(true, 10)).toEqual([]);
      await repo.endMembership(first.id, a.id, T0);
      await repo.disbandClan(first.id, T0);
      expect(await repo.clanByTagKey('wlf')).toBeNull();
      const reborn = clanRow('WLF', b.id);
      expect(await repo.insertClan(reborn, leaderOf(reborn, b.id))).toBe('ok');
    });

    it('decides a request once and closes a joiner’s others', async () => {
      const repo = await make();
      const [a, b] = [person('aa_1'), person('bb_1')];
      await repo.insertPlayer(a);
      await repo.insertPlayer(b);
      const clan = clanRow('WLF', a.id);
      await repo.insertClan(clan, leaderOf(clan, a.id));
      const base = {
        clanId: clan.id,
        playerId: b.id,
        createdBy: b.id,
        createdAt: T0,
        decidedAt: null,
        decision: null,
      };
      const one = { ...base, id: newId(), kind: 'request' as const };
      const two = {
        ...base,
        id: newId(),
        kind: 'invite' as const,
        createdBy: a.id,
      };
      await repo.insertClanRequest(one);
      await repo.insertClanRequest(two);
      expect((await repo.openClanRequest(clan.id, b.id))?.playerId).toBe(b.id);
      expect(await repo.openRequestsOfClan(clan.id)).toHaveLength(2);
      expect(await repo.decideClanRequest(one.id, 'declined', T0)).toBe(true);
      expect(await repo.decideClanRequest(one.id, 'accepted', T0)).toBe(false);
      await repo.closeRequestsOf(b.id, T0);
      expect(await repo.openRequestsOfPlayer(b.id)).toEqual([]);
      expect((await repo.clanRequestById(two.id))?.decision).toBe('cancelled');
    });

    it('lists visible messages in order and counts reports per player', async () => {
      const repo = await make();
      const a = person('aa_1');
      await repo.insertPlayer(a);
      const clan = clanRow('WLF', a.id);
      await repo.insertClan(clan, leaderOf(clan, a.id));
      const at = (s: number) => `2026-12-01T10:00:0${s}.000Z`;
      const ids = [newId(), newId(), newId()];
      for (const [i, id] of ids.entries()) {
        await repo.insertMessage({
          id,
          clanId: clan.id,
          playerId: a.id,
          text: `m${i}`,
          createdAt: at(i),
          hiddenAt: null,
        });
      }
      await repo.hideMessage(ids[1], at(5));
      expect(
        (await repo.messagesOf(clan.id, null, 10)).map((m) => m.text),
      ).toEqual(['m0', 'm2']);
      expect(
        (await repo.messagesOf(clan.id, at(0), 10)).map((m) => m.text),
      ).toEqual(['m2']);
      expect(
        (await repo.messagesOf(clan.id, null, 1)).map((m) => m.text),
      ).toEqual(['m2']);
      expect(await repo.countMessagesSince(a.id, at(1))).toBe(2);
      const report = {
        messageId: ids[0],
        playerId: a.id,
        reason: 'spam' as const,
        createdAt: at(6),
      };
      expect(await repo.reportMessage(report)).toBe(1);
      expect(await repo.reportMessage(report)).toBe(1);
    });

    it('keeps meetings and one answer per player', async () => {
      const repo = await make();
      const a = person('aa_1');
      await repo.insertPlayer(a);
      const clan = clanRow('WLF', a.id);
      await repo.insertClan(clan, leaderOf(clan, a.id));
      const meeting = {
        id: newId(),
        clanId: clan.id,
        title: 'Plan',
        agenda: '',
        startsAt: '2026-12-05T17:00:00.000Z',
        durationMin: 30,
        createdBy: a.id,
        createdAt: T0,
      };
      await repo.insertMeeting(meeting);
      expect(await repo.meetingById(meeting.id)).toEqual(meeting);
      expect(
        await repo.meetingsOf(clan.id, '2026-12-06T00:00:00.000Z'),
      ).toEqual([]);
      await repo.setRsvp({
        meetingId: meeting.id,
        playerId: a.id,
        answer: 'yes',
        at: T0,
      });
      await repo.setRsvp({
        meetingId: meeting.id,
        playerId: a.id,
        answer: 'no',
        at: T0,
      });
      expect((await repo.rsvpsOf(meeting.id)).map((r) => r.answer)).toEqual([
        'no',
      ]);
    });

    it('sums clan points from games played while a member, and boards a circle', async () => {
      const repo = await make();
      const [a, b] = [person('aa_1'), person('bb_1')];
      await repo.insertPlayer(a);
      await repo.insertPlayer(b);
      const clan = clanRow('WLF', a.id);
      await repo.insertClan(clan, {
        ...leaderOf(clan, a.id),
        joinedAt: '2026-12-01T09:00:00.000Z',
      });
      const sessionId = newId();
      await repo.insertSession({
        id: sessionId,
        venueId: FIRST_VENUE.id,
        mapId: FIRST_MAP.id,
        openedAt: T0,
        closedAt: null,
        capacity: 12,
      });
      const game = async (startedAt: string, score: number) => {
        const matchId = newId();
        const stats = { score, tags: 1, placement: 1 } as unknown as SlotStats;
        await repo.insertMatch(
          {
            id: matchId,
            sessionId,
            venueId: FIRST_VENUE.id,
            mapId: FIRST_MAP.id,
            mode: 'free-for-all',
            startedAt,
            durationS: 60,
            winner: 'slot:0',
            simulated: true,
            seed: 1,
            teamScores: {},
            mvp: 0,
            slotCount: 2,
            arena: { widthM: 30, lengthM: 20, measured: false },
            logKey: null,
            createdBy: a.id,
            createdAt: startedAt,
          },
          [a, b].map((p, slot) => ({
            matchId,
            slot,
            wearer: { kind: 'player' as const, id: p.id },
            label: p.handle,
            team: 'solo',
            weapon: 'rifle',
            won: slot === 0,
            stats: { ...stats, slot },
            heatmap: { cols: 1, rows: 1, cellM: 1, counts: [1] },
            ratingDelta: null,
          })),
        );
      };
      await game('2026-12-01T08:00:00.000Z', 500); // before joining
      await game('2026-12-01T11:00:00.000Z', 300);
      expect((await repo.clanPoints([clan.id], null)).get(clan.id)).toBe(300);
      expect(
        (await repo.clanPoints([clan.id], '2026-12-02T00:00:00.000Z')).get(
          clan.id,
        ),
      ).toBe(0);
      const circle = await repo.leaderboard({ playerIds: [b.id], since: null });
      expect(circle.map((r) => [r.handle, r.games, r.score])).toEqual([
        ['bb_1', 2, 800],
      ]);
      expect(await repo.leaderboard({ playerIds: [], since: null })).toEqual(
        [],
      );
    });
  });
}
