import * as v from 'valibot';
import {
  lineOfSight,
  navGraph,
  route,
  segmentsCross,
  warehouseLayout,
  zoneAt,
} from './arena';
import { career } from './career';
import type { MatchLog } from './log';
import { seededRandom, simulate, teamsFor } from './simulate';
import { summarize, topZone, won } from './summary';
import { MatchUploadSchema, uploadProblem } from './upload';
import { hitChance, PLAYABLE_WEAPONS, WEAPONS } from './weapons';

const ARENA = { widthM: 30, lengthM: 20, measured: false };
const layout = warehouseLayout(ARENA);

function players(mode: Parameters<typeof teamsFor>[0], count: number) {
  return teamsFor(mode, count).map((team, i) => ({
    team,
    weapon: 'rifle' as const,
    gearId: i < 2 ? `00000000-0000-4000-8000-00000000010${i + 1}` : null,
    label: `Bot ${i + 1}`,
  }));
}

/** A tiny hand-written match whose numbers are known. */
const handmade: MatchLog = {
  v: 1,
  mode: 'team-deathmatch',
  durationS: 120,
  seed: 1,
  simulated: false,
  arena: ARENA,
  slots: [
    { team: 'red', weapon: 'rifle', gearId: null, label: 'A' },
    { team: 'blue', weapon: 'pistol', gearId: null, label: 'B' },
    { team: 'red', weapon: 'smg', gearId: null, label: 'C' },
  ],
  events: [
    ['p', 0, 0, 15, 15],
    ['p', 0, 1, 285, 185],
    ['s', 1000, 0],
    ['s', 1200, 0],
    ['h', 1200, 0, 1, 0, 30],
    ['h', 1500, 2, 1, 1, 12],
    ['p', 2000, 0, 45, 15],
    ['s', 3000, 1],
    ['k', 4000, 0, 1, [2]],
    ['r', 12000, 1],
    ['k', 30000, 1, 0, []],
    ['e', 60000, 'red'],
  ],
};

describe('the arena', () => {
  it('scales the warehouse and names its zones', () => {
    expect(layout.zones.map((z) => z.id)).toEqual([
      'nw',
      'n',
      'ne',
      'sw',
      's',
      'se',
    ]);
    expect(zoneAt(layout, { x: 2, y: 2 })).toBe('nw');
    expect(zoneAt(layout, { x: 28, y: 18 })).toBe('se');
  });

  it('blocks a beam through a wall, not through the door', () => {
    // The west partition at x = 10 runs from y = 0 to 7.6, then from 12.4.
    expect(lineOfSight(layout, { x: 5, y: 3 }, { x: 15, y: 3 })).toBe(false);
    expect(lineOfSight(layout, { x: 5, y: 10 }, { x: 12, y: 10 })).toBe(true);
    expect(
      segmentsCross(
        { a: { x: 0, y: 0 }, b: { x: 2, y: 2 } },
        { a: { x: 0, y: 2 }, b: { x: 2, y: 0 } },
      ),
    ).toBe(true);
  });

  it('can walk from one spawn to the other', () => {
    const graph = navGraph(layout);
    const path = route(graph, 0, graph.nodes.length - 1);
    expect(path.length).toBeGreaterThan(2);
    for (let i = 1; i < path.length; i++) {
      expect(
        lineOfSight(layout, graph.nodes[path[i - 1]], graph.nodes[path[i]]),
      ).toBe(true);
    }
  });
});

describe('weapons', () => {
  it('lose accuracy with distance and nothing counts past range', () => {
    for (const id of PLAYABLE_WEAPONS) {
      const w = WEAPONS[id];
      expect(hitChance(w, 2, false)).toBeGreaterThan(
        hitChance(w, w.rangeM * 0.8, false),
      );
      expect(hitChance(w, w.rangeM + 0.1, false)).toBe(0);
      expect(hitChance(w, 3, true)).toBeLessThan(hitChance(w, 3, false));
    }
  });

  it('make a shotgun strong close and a sniper far', () => {
    expect(hitChance(WEAPONS.shotgun, 3, false)).toBeGreaterThan(
      hitChance(WEAPONS.sniper, 3, false) - 0.2,
    );
    expect(hitChance(WEAPONS.sniper, 25, false)).toBeGreaterThan(
      hitChance(WEAPONS.rifle, 25, false),
    );
  });
});

describe('the simulator', () => {
  const options = {
    mode: 'team-deathmatch' as const,
    durationS: 120,
    seed: 42,
    arena: ARENA,
    slots: players('team-deathmatch', 8),
  };

  it('plays the same match for the same seed, and another for another', () => {
    const a = simulate(options);
    expect(simulate(options)).toEqual(a);
    expect(simulate({ ...options, seed: 43 }).events).not.toEqual(a.events);
    expect(seededRandom(1)()).toBe(seededRandom(1)());
  });

  it('writes a match that has shots, hits, tags and an end', () => {
    const log = simulate(options);
    const kinds = new Set<string>(log.events.map((e) => e[0]));
    for (const kind of ['s', 'h', 'k', 'p', 'e'])
      expect(kinds.has(kind)).toBe(true);
    expect(log.events.at(-1)?.[0]).toBe('e');
    // Times never go backwards.
    for (let i = 1; i < log.events.length; i++) {
      expect(log.events[i][1]).toBeGreaterThanOrEqual(log.events[i - 1][1]);
    }
  });

  it('keeps everyone inside the arena', () => {
    const log = simulate(options);
    for (const e of log.events) {
      if (e[0] !== 'p') continue;
      expect(e[3]).toBeGreaterThanOrEqual(0);
      expect(e[3]).toBeLessThanOrEqual(300);
      expect(e[4]).toBeGreaterThanOrEqual(0);
      expect(e[4]).toBeLessThanOrEqual(200);
    }
  });

  it('spreads an infection and ends it', () => {
    const log = simulate({
      ...options,
      mode: 'infection',
      durationS: 600,
      slots: players('infection', 8),
    });
    const infected = log.events.filter((e) => e[0] === 'i');
    expect(infected[0]).toEqual(['i', 0, expect.any(Number), -1]);
    expect(infected.length).toBeGreaterThan(1);
    expect(['human', 'infected']).toContain(log.events.at(-1)?.[2]);
  });
});

describe('the summary', () => {
  it('counts a hand-written match exactly', () => {
    const summary = summarize(handmade);
    const [a, b, c] = summary.slots;
    expect(a).toMatchObject({
      shots: 2,
      hits: 1,
      accuracy: 0.5,
      tags: 1,
      deaths: 1,
      headshots: 1,
      longestStreak: 1,
      victim: 1,
      nemesis: 1,
    });
    expect(b).toMatchObject({
      shots: 1,
      hits: 0,
      tags: 1,
      deaths: 1,
      respawns: 1,
    });
    expect(b.hitsTaken).toEqual({ head: 1, front: 1, back: 0, shoulder: 0 });
    expect(c).toMatchObject({ assists: 1, hits: 1 });
    // A: alive 0 to 30 s. B: 0 to 4 s, then 12 to 60 s.
    expect(a.timeAliveS).toBe(30);
    expect(b.timeAliveS).toBe(52);
    expect(a.distanceM).toBe(3);
    expect(summary).toMatchObject({
      winner: 'red',
      durationS: 60,
      teamScores: { red: 1, blue: 1 },
    });
    expect(a.score).toBe(100 + 5);
    expect(summary.mvp).toBe(0);
    expect(summary.heatmaps[0].counts.reduce((x, y) => x + y, 0)).toBe(2);
  });

  it('says where a player spent their time, and who won', () => {
    const summary = summarize(handmade);
    expect(topZone(summary.heatmaps[0], layout)).toEqual({
      zone: 'nw',
      share: 1,
    });
    expect(won(summary, 0)).toBe(true);
    expect(won(summary, 1)).toBe(false);
  });

  it('sums a career', () => {
    const summary = summarize(handmade);
    const total = career([
      {
        mode: 'team-deathmatch',
        durationS: 60,
        won: true,
        stats: summary.slots[0],
      },
      {
        mode: 'team-deathmatch',
        durationS: 60,
        won: false,
        stats: summary.slots[0],
      },
    ]);
    expect(total).toMatchObject({
      matches: 2,
      wins: 1,
      winRate: 0.5,
      tags: 2,
      deaths: 2,
      kd: 1,
      accuracy: 0.5,
      timePlayedS: 120,
      favouriteWeapon: 'rifle',
    });
    expect(total.byMode['team-deathmatch']).toEqual({ matches: 2, wins: 1 });
  });
});

describe('the upload', () => {
  const log = simulate({
    mode: 'team-deathmatch',
    durationS: 120,
    seed: 7,
    arena: ARENA,
    slots: players('team-deathmatch', 6),
  });
  const upload = {
    mode: log.mode,
    startedAt: '2026-11-29T10:00:00.000Z',
    durationS: log.durationS,
    seed: log.seed,
    simulated: true,
    arena: log.arena,
    slots: log.slots,
    summary: summarize(log),
  };

  it('accepts what the hub computes', () => {
    const parsed = v.safeParse(MatchUploadSchema, upload);
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(uploadProblem(parsed.output)).toBeNull();
  });

  it('catches parts that disagree', () => {
    const parse = (value: unknown) => {
      const result = v.safeParse(MatchUploadSchema, value);
      return result.success ? uploadProblem(result.output) : 'schema';
    };
    expect(
      parse({
        ...upload,
        summary: { ...upload.summary, slots: upload.summary.slots.slice(1) },
      }),
    ).toBe('slots');
    expect(
      parse({
        ...upload,
        slots: upload.slots.map((s) => ({ ...s, gearId: 'same' })),
      }),
    ).toBe('gear-twice');
    const cheat = upload.summary.slots.map((s, i) =>
      i === 0 ? { ...s, hits: s.shots + 1 } : s,
    );
    expect(
      parse({ ...upload, summary: { ...upload.summary, slots: cheat } }),
    ).toBe('stats');
    expect(parse({ ...upload, durationS: 10 })).toBe('schema');
  });
});
