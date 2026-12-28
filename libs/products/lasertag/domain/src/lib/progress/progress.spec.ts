import type { SlotStats } from '../match/summary';
import { seasonOf, weekOf } from './calendar';
import {
  BADGES,
  challengesOf,
  levelFor,
  levelStart,
  progression,
  type ProgressEntry,
  xpFor,
} from './progression';
import { balanceTeams, playerCard } from './player-card';
import { NEW_SKILL, rateMatch, skillPoints } from './rating';

const stats = (over: Partial<SlotStats> = {}): SlotStats => ({
  slot: 0,
  team: 'red',
  weapon: 'rifle',
  shots: 10,
  hits: 3,
  accuracy: 0.3,
  tags: 1,
  deaths: 2,
  assists: 0,
  headshots: 0,
  hitsTaken: { head: 0, front: 1, back: 0, shoulder: 0 },
  longestStreak: 1,
  respawns: 2,
  timeAliveS: 100,
  distanceM: 200,
  infections: 0,
  infectedAtS: null,
  score: 115,
  placement: 3,
  nemesis: null,
  victim: null,
  ...over,
});

const game = (
  n: number,
  over: Partial<ProgressEntry> = {},
  s: Partial<SlotStats> = {},
): ProgressEntry => ({
  matchId: `m${n}`,
  at: new Date(Date.UTC(2026, 10, 30, 10, n)).toISOString(),
  mode: 'team-deathmatch',
  durationS: 300,
  won: false,
  stats: stats(s),
  ...over,
});

const NOW = new Date('2026-12-02T12:00:00Z');

describe('calendar', () => {
  it('starts weeks on Monday and seasons every eight weeks', () => {
    expect(weekOf(new Date('2026-12-02T12:00:00Z')).key).toBe('2026-11-30');
    expect(weekOf(new Date('2026-11-30T00:00:00Z')).key).toBe('2026-11-30');
    expect(weekOf(new Date('2026-11-29T23:59:00Z')).key).toBe('2026-11-23');
    expect(seasonOf(new Date('2026-11-29T12:00:00Z')).number).toBe(1);
    expect(seasonOf(new Date('2026-12-28T00:00:00Z'))).toMatchObject({
      number: 2,
      start: '2026-12-28T00:00:00.000Z',
    });
  });
});

describe('XP and levels', () => {
  it('pays for every game and more for playing well', () => {
    expect(xpFor(game(1))).toBe(50 + 10 + 5);
    expect(
      xpFor(game(1, { won: true }, { tags: 5, assists: 2 })),
    ).toBeGreaterThan(xpFor(game(1)));
  });

  it('climbs levels at 100, 300, 600 XP', () => {
    expect([
      levelStart(1),
      levelStart(2),
      levelStart(3),
      levelStart(4),
    ]).toEqual([0, 100, 300, 600]);
    expect(levelFor(0)).toBe(1);
    expect(levelFor(99)).toBe(1);
    expect(levelFor(100)).toBe(2);
    expect(levelFor(650)).toBe(4);
  });
});

describe('badges', () => {
  it('has twenty with unique ids', () => {
    expect(BADGES).toHaveLength(20);
    expect(new Set(BADGES.map((b) => b.id)).size).toBe(20);
  });

  it('awards each once, at the game that earned it', () => {
    const games = [
      game(1),
      game(
        2,
        { won: true },
        { placement: 1, shots: 40, accuracy: 0.75, hits: 30 },
      ),
      game(3, { won: true, mode: 'free-for-all' }),
      game(4, { won: true, mode: 'infection' }, { infections: 6 }),
    ];
    const p = progression(games, NOW);
    const byId = new Map(p.badges.map((b) => [b.id, b]));
    expect(byId.get('first-game')?.matchId).toBe('m1');
    expect(byId.get('eagle-eye')?.matchId).toBe('m2');
    expect(byId.get('mvp')?.matchId).toBe('m2');
    expect(byId.get('all-modes')?.matchId).toBe('m4');
    expect(byId.get('win-streak-3')?.matchId).toBe('m4');
    expect(byId.get('outbreak')?.matchId).toBe('m4');
    expect(byId.has('veteran')).toBe(false);
  });
});

describe('weekly challenges', () => {
  it('picks the same three distinct challenges for a week, for everyone', () => {
    const a = challengesOf('2026-11-30').map((c) => c.id);
    expect(a).toHaveLength(3);
    expect(new Set(a).size).toBe(3);
    expect(challengesOf('2026-11-30').map((c) => c.id)).toEqual(a);
  });

  it('counts this week, and adds the XP of challenges done', () => {
    const games = Array.from({ length: 6 }, (_, i) =>
      game(
        i,
        { won: true },
        {
          tags: 6,
          assists: 2,
          headshots: 3,
          longestStreak: 3,
          shots: 30,
          accuracy: 0.6,
          distanceM: 400,
        },
      ),
    );
    const p = progression(games, NOW);
    expect(p.week.start).toBe('2026-11-30T00:00:00.000Z');
    expect(p.week.challenges.every((c) => c.done)).toBe(true);
    const plain = games.reduce((t, g) => t + xpFor(g), 0);
    const rewards = p.week.challenges.reduce((t, c) => t + c.rewardXp, 0);
    expect(p.xp).toBe(plain + rewards);
    expect(p.level).toBe(levelFor(p.xp));
  });
});

describe('ratings', () => {
  it('raises the winners and lowers the losers', () => {
    const after = rateMatch('team-deathmatch', 'red', [
      { key: 'a', team: 'red', placement: 1, skill: NEW_SKILL },
      { key: 'b', team: 'blue', placement: 2, skill: NEW_SKILL },
    ]);
    expect(skillPoints(after.get('a') ?? NEW_SKILL)).toBeGreaterThan(
      skillPoints(after.get('b') ?? NEW_SKILL),
    );
    const solo = rateMatch('free-for-all', 'slot:0', [
      { key: 'x', team: 'solo', placement: 1, skill: NEW_SKILL },
      { key: 'y', team: 'solo', placement: 2, skill: NEW_SKILL },
      { key: 'z', team: 'solo', placement: 3, skill: NEW_SKILL },
    ]);
    expect((solo.get('x')?.mu ?? 0) > (solo.get('z')?.mu ?? 0)).toBe(true);
  });

  it('balances teams like a snake draft', () => {
    const teams = balanceTeams([100, 90, 80, 70].map((points) => ({ points })));
    expect(teams).toEqual(['red', 'blue', 'blue', 'red']);
  });
});

describe('the player card', () => {
  it('keeps every attribute between 0 and 99', () => {
    const card = playerCard([
      game(
        1,
        { won: true },
        { tags: 30, accuracy: 1, hits: 10, shots: 10, assists: 20 },
      ),
    ]);
    for (const value of Object.values(card)) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThanOrEqual(99);
    }
    expect(playerCard([]).overall).toBe(0);
  });
});
