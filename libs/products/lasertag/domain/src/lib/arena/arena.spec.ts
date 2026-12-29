import * as v from 'valibot';
import { lineOfSight, navGraph } from '../match/arena';
import { fieldOf, playMatch, simulate } from '../match/simulate';
import {
  ARENA_RULES,
  checkArena,
  exitWay,
  longestLine,
  mostPlayers,
  narrowGaps,
} from './checks';
import {
  addPiece,
  copyPiece,
  doorFor,
  doorUnder,
  emptyArena,
  evened,
  freePlace,
  indexOf,
  isFair,
  moveBase,
  overlap,
  pieceAt,
  pieceUnder,
  quarterTurn,
  removePiece,
  replacePiece,
  resized,
  samePlan,
  stepPiece,
  toggleDoor,
  turnedPlan,
} from './edit';
import { fillArena } from './fill';
import {
  ANCHORING_START,
  holdBay,
  postsOf,
  setUpMinutes,
  suppliesFor,
  supplyCost,
  weightsPerPost,
} from './kit';
import { COVER_OF, coverFor, lightInside, reachIn } from './light';
import {
  arenaOf,
  type ArenaPlan,
  ArenaPlanSchema,
  layoutFor,
  layoutOf,
  type Piece,
  planProblem,
  storedPlan,
} from './plan';
import { READY_MADE_ARENAS } from './ready-made';
import { playTrials, type TrialSetup, trialGame, verdictsOf } from './trials';

const wall = (x: number, y: number, turn: 'h' | 'v' = 'v'): Piece => ({
  kind: 'wall',
  x,
  y,
  turn,
});
const low = (x: number, y: number): Piece => ({ kind: 'low', x, y, turn: 'h' });
const SIZE = { widthM: 20, lengthM: 10 };
const empty = emptyArena('Mine', SIZE);
const ready = (id: string) => {
  const found = READY_MADE_ARENAS.find((a) => a.id === id);
  if (!found) throw new Error(id);
  return found;
};
const levels = (plan: ArenaPlan, players = 12) =>
  Object.fromEntries(checkArena(plan, players).map((c) => [c.id, c.level]));

describe('a drawing', () => {
  it('reads back what it wrote, and nothing else', () => {
    const { plan } = ready('zigzag');
    expect(v.parse(ArenaPlanSchema, JSON.parse(JSON.stringify(plan)))).toEqual(
      plan,
    );
    expect(storedPlan(JSON.stringify(plan))).toEqual(plan);
    expect(storedPlan(null)).toBeNull();
    expect(storedPlan('{')).toBeNull();
    expect(storedPlan('{"v":2}')).toBeNull();
    expect(
      storedPlan(JSON.stringify({ ...plan, pieces: [wall(20, 9, 'h')] })),
    ).toBeNull();
  });

  it('says what stands outside', () => {
    expect(planProblem(empty)).toBeNull();
    expect(planProblem({ ...empty, pieces: [low(20, 0)] })).toBe(
      'pieces-outside',
    );
    expect(planProblem({ ...empty, doors: [{ side: 'e', at: 9 }] })).toBe(
      'door-outside',
    );
    expect(planProblem({ ...empty, blue: { x: 19, y: 0 } })).toBe(
      'base-outside',
    );
  });

  it('stops a shot with walls and towers, not with low cover', () => {
    const plan = { ...empty, pieces: [wall(5, 1), low(9, 8)] };
    const layout = layoutOf(plan);
    expect(lineOfSight(layout, { x: 3, y: 2 }, { x: 8, y: 2 })).toBe(false);
    expect(lineOfSight(layout, { x: 3, y: 8.5 }, { x: 15, y: 8.5 })).toBe(true);
    // Nobody walks through either.
    const at = navGraph(layout, 1).nodes.map((n) => `${n.x},${n.y}`);
    expect(at).not.toContain('5,2');
    expect(at).not.toContain('9,8');
    expect(at).toContain('8,8');
  });

  it('gives a match its walls, and the warehouse without one', () => {
    const { plan } = ready('ring');
    expect(layoutFor({ ...SIZE, plan }).widthM).toBe(plan.widthM);
    expect(layoutFor(SIZE).low).toBeUndefined();
    const map = {
      id: 'm',
      venueId: 'v',
      name: 'Arena',
      indoor: false,
      size: null,
      plan,
    };
    expect(arenaOf(map)).toEqual({
      widthM: 20,
      lengthM: 16,
      measured: true,
      plan,
    });
    expect(arenaOf({ ...map, plan: null }).measured).toBe(false);
  });
});

describe('drawing', () => {
  it('adds a piece for each team, and refuses what does not fit', () => {
    const plan = addPiece(empty, wall(5, 1), true) as ArenaPlan;
    expect(plan.pieces).toEqual([wall(5, 1), wall(15, 7)]);
    expect(isFair(plan)).toBe(true);
    expect(addPiece(empty, wall(5, 1), false)?.pieces).toHaveLength(1);
    // On a wall, across a wall, in a base, outside.
    expect(addPiece(plan, wall(5, 1), true)).toBeNull();
    expect(addPiece(plan, wall(4, 2, 'h'), true)).toBeNull();
    expect(addPiece(plan, low(0, 4), true)).toBeNull();
    expect(addPiece(plan, wall(19, 0, 'h'), true)).toBeNull();
    // End to end, and in a corner, is how walls are built.
    expect(addPiece(plan, wall(5, 3), true)).not.toBeNull();
    expect(addPiece(plan, wall(5, 3, 'h'), true)).not.toBeNull();
    expect(addPiece(plan, low(5, 1), true)).not.toBeNull();
  });

  it('moves, turns and takes away both of a pair', () => {
    const plan = addPiece(empty, wall(5, 1), true) as ArenaPlan;
    const moved = replacePiece(plan, 0, wall(6, 2, 'h'), true) as ArenaPlan;
    expect(moved.pieces).toEqual([wall(6, 2, 'h'), wall(12, 8, 'h')]);
    expect(indexOf(moved, wall(12, 8, 'h'))).toBe(1);
    expect(removePiece(moved, 0, true).pieces).toEqual([]);
    expect(removePiece(moved, 0, false).pieces).toHaveLength(1);
    expect(replacePiece(plan, 0, wall(0, 5, 'h'), true)).toBeNull();
    expect(replacePiece(plan, 9, wall(1, 1), true)).toBeNull();
  });

  it('opens and closes ways out, and moves the bases', () => {
    const door = { side: 's', at: 4 } as const;
    const plan = toggleDoor(empty, door, true) as ArenaPlan;
    expect(plan.doors).toHaveLength(4);
    expect(toggleDoor(plan, door, true)?.doors).toHaveLength(2);
    expect(toggleDoor(empty, { side: 'n', at: 2 }, true)).toBeNull();
    const based = moveBase(empty, 'red', { x: 0, y: 0 }, true) as ArenaPlan;
    expect(based.blue).toEqual({ x: 18, y: 8 });
    expect(moveBase(empty, 'red', { x: 9, y: 4 }, true)).toBeNull();
  });

  it('finds what is under a finger', () => {
    const plan = addPiece(empty, wall(5, 1), true) as ArenaPlan;
    expect(pieceAt(plan, { x: 5.3, y: 2 })).toBe(0);
    expect(pieceAt(plan, { x: 8, y: 2 })).toBe(-1);
    expect(pieceUnder('wall', 'h', { x: 19.9, y: 0.2 }, SIZE)).toEqual(
      wall(18, 0, 'h'),
    );
    expect(pieceUnder('low', 'h', { x: 3.7, y: 9.9 }, SIZE)).toEqual(low(3, 9));
    expect(doorUnder({ x: 6, y: 0.4 }, SIZE)).toEqual({ side: 'n', at: 5 });
    expect(doorUnder({ x: 19.8, y: 9 }, SIZE)).toEqual({ side: 'e', at: 8 });
    expect(freePlace(plan, 'tower', 'h', true)?.pieces).toHaveLength(4);
  });

  it('keeps a layout when the arena grows or shrinks', () => {
    const { plan } = ready('zigzag');
    const larger = resized(plan, { widthM: 24, lengthM: 12 });
    expect(larger.pieces).toHaveLength(plan.pieces.length);
    expect(planProblem(larger)).toBeNull();
    const smaller = resized(plan, { widthM: 12, lengthM: 8 });
    expect(planProblem(smaller)).toBeNull();
    expect(smaller.pieces.length).toBeLessThan(plan.pieces.length);
    expect(isFair(smaller)).toBe(true);
    expect(resized(plan, plan)).toEqual({
      ...plan,
      pieces: expect.arrayContaining([...plan.pieces]),
    });
  });

  it('turns a wall on its middle, or on an end when there is no room', () => {
    const plan = addPiece(emptyArena('Turn', SIZE), wall(5, 4), false);
    const across = plan && quarterTurn(plan, 0, false);
    expect(across?.piece).toEqual(wall(4, 5, 'h'));
    // And back to where it was.
    expect(across && quarterTurn(across.plan, 0, false)?.piece).toEqual(
      wall(5, 4),
    );
    // Along the west fence its middle would stand outside.
    const edge = addPiece(emptyArena('Edge', SIZE), wall(0, 1), false);
    expect(edge && quarterTurn(edge, 0, false)?.piece).toEqual(wall(0, 1, 'h'));
    const drum = addPiece(emptyArena('Drum', SIZE), low(5, 5), false);
    expect(drum && quarterTurn(drum, 0, false)).toBeNull();
  });

  it('steps over what is in the way, and stops at the fence', () => {
    const two = addPiece(emptyArena('Step', SIZE), low(5, 5), false);
    const plan = two && addPiece(two, low(6, 5), false);
    if (!plan) throw new Error('no room');
    const east = stepPiece(plan, 0, { x: 1, y: 0 }, false);
    expect(east?.piece).toEqual(low(7, 5));
    const north = addPiece(emptyArena('Top', SIZE), low(5, 0), false);
    expect(north && stepPiece(north, 0, { x: 0, y: -1 }, false)).toBeNull();
  });

  it('copies a piece beside itself, for both teams', () => {
    const plan = addPiece(emptyArena('Copy', SIZE), low(5, 5), true);
    if (!plan) throw new Error('no room');
    const copied = copyPiece(plan, 0, true);
    expect(copied?.plan.pieces).toHaveLength(4);
    expect(copied && isFair(copied.plan)).toBe(true);
    expect(copied && Math.hypot(copied.piece.x - 5, copied.piece.y - 5)).toBe(
      1,
    );
  });

  it('makes both sides equal from the red one', () => {
    const plan: ArenaPlan = {
      ...emptyArena('Uneven', SIZE),
      pieces: [low(4, 2), wall(10, 4), low(15, 8), low(12, 1)],
      blue: { x: 18, y: 0 },
    };
    const next = evened(plan);
    expect(next && isFair(next)).toBe(true);
    // Red's drum and the middle wall stay, blue's own drums don't.
    expect(next && indexOf(next, low(4, 2))).toBeGreaterThanOrEqual(0);
    expect(next && indexOf(next, wall(10, 4))).toBeGreaterThanOrEqual(0);
    expect(next?.pieces).toHaveLength(3);
    expect(next?.doors).toEqual(plan.doors);
  });

  it('knows the same arena whatever order it was drawn in', () => {
    const [a, b] = [low(4, 2), wall(10, 4)];
    const base = emptyArena('Same', SIZE);
    const one: ArenaPlan = { ...base, pieces: [a, b] };
    const two: ArenaPlan = {
      ...base,
      name: ' Same ',
      pieces: [b, a],
      doors: [...base.doors].reverse(),
    };
    expect(samePlan(one, two)).toBe(true);
    expect(samePlan(one, { ...two, pieces: [a, a] })).toBe(false);
    expect(samePlan(one, { ...two, roof: 'net' })).toBe(false);
  });

  it('finds the way out someone pressed, wherever they press it', () => {
    const plan = emptyArena('Doors', SIZE);
    expect(doorFor(plan, { x: 1.2, y: 0.3 })).toEqual({ side: 'n', at: 1 });
    expect(doorFor(plan, { x: 2.9, y: 0 })).toEqual({ side: 'n', at: 1 });
    expect(doorFor(plan, { x: 8, y: 0.3 })).toEqual({ side: 'n', at: 7 });
  });

  it('turns round and back', () => {
    const { plan } = ready('starter');
    expect(turnedPlan(turnedPlan(plan))).toEqual(plan);
    expect(turnedPlan(plan).red).toEqual(plan.blue);
  });
});

describe('the ready-made arenas', () => {
  it.each(READY_MADE_ARENAS)('$id passes every check', ({ plan, players }) => {
    expect(v.safeParse(ArenaPlanSchema, plan).success).toBe(true);
    for (const check of checkArena(plan, players)) {
      expect(`${check.id} ${check.level}`).toBe(`${check.id} good`);
    }
    // Nothing on top of anything: put together piece by piece, it holds.
    let built: ArenaPlan | null = { ...plan, pieces: [] };
    for (const piece of plan.pieces) {
      built = built && addPiece(built, piece, false);
    }
    expect(built?.pieces).toHaveLength(plan.pieces.length);
  });

  it('gives Blender the plan it draws', async () => {
    // Update it with `vitest -u` when the Starter arena changes.
    await expect(
      `${JSON.stringify(ready('starter').plan)}\n`,
    ).toMatchFileSnapshot(
      '../../../../../../../apps/lasertag-gear/blender/prototypes/starter-arena.json',
    );
  });
});

describe('the checks', () => {
  it('count people, floor and ways out', () => {
    const { plan } = ready('zigzag');
    expect(levels(plan, 12)).toMatchObject({ people: 'good', space: 'good' });
    expect(levels(plan, 20).space).toBe('look');
    expect(levels(plan, 30).space).toBe('stop');
    expect(levels(plan, 49).people).toBe('stop');
    expect(mostPlayers(plan)).toBe(15);
    expect(mostPlayers({ widthM: 40, lengthM: 40 })).toBe(
      ARENA_RULES.people - ARENA_RULES.referees,
    );
    expect(levels({ ...plan, doors: plan.doors.slice(0, 1) }).exits).toBe(
      'stop',
    );
    expect(levels({ ...plan, doors: [] })['exit-near']).toBe('stop');
    const together: ArenaPlan = {
      ...plan,
      doors: [
        { side: 'n', at: 1 },
        { side: 'n', at: 4 },
      ],
    };
    expect(levels(together)['exits-apart']).toBe('look');
  });

  it('find a blocked exit, a closed room and a squeeze', () => {
    const door = exitWay(SIZE, { side: 'n', at: 1 });
    expect(door).toEqual({ x: 1, y: 0, w: 2, h: 2 });
    expect(overlap(door, { x: 1, y: 1, w: 1, h: 1 })).toBe(true);
    const blocked = { ...empty, pieces: [low(1, 1)] };
    expect(levels(blocked)['exit-way']).toBe('stop');
    const room = {
      ...empty,
      pieces: [wall(8, 4), wall(10, 4), wall(8, 4, 'h'), wall(8, 6, 'h')],
    };
    expect(levels(room).reach).toBe('stop');
    const squeeze = { ...empty, pieces: [wall(8, 1)] };
    expect(narrowGaps(squeeze)).toEqual([
      { a: { x: 8, y: 1 }, b: { x: 8, y: 0 }, wideM: 1 },
    ]);
    // Closed off by a wall in between: nobody would walk there.
    expect(
      narrowGaps({ ...empty, pieces: [low(4, 2), low(5, 2), low(6, 2)] }),
    ).toEqual([]);
  });

  it('see bases that see each other, and an uneven arena', () => {
    expect(levels(empty)).toMatchObject({
      bases: 'look',
      cover: 'look',
      fair: 'good',
    });
    const uneven = { ...empty, pieces: [wall(8, 1)] };
    expect(levels(uneven)).toMatchObject({ bases: 'look', fair: 'look' });
    expect(levels({ ...empty, wallM: 1.8 }).height).toBe('look');
    expect(longestLine(layoutOf(empty))?.m).toBe(20);
  });
});

describe('filling an arena', () => {
  it('follows the rules, evenly, and the same way for the same seed', () => {
    for (const size of [
      { widthM: 14, lengthM: 10 },
      { widthM: 24, lengthM: 14 },
    ]) {
      const players = mostPlayers(size);
      const start = emptyArena('New', size);
      const plan = fillArena(start, players, 3);
      expect(fillArena(start, players, 3)).toEqual(plan);
      expect(fillArena(start, players, 4)).not.toEqual(plan);
      expect(isFair(plan)).toBe(true);
      expect(levels(plan, players)).toMatchObject({
        gaps: 'good',
        reach: 'good',
        'exit-way': 'good',
        cover: 'good',
      });
    }
  });

  it('keeps what is already drawn', () => {
    const mine = addPiece(empty, wall(9, 0), true) as ArenaPlan;
    const plan = fillArena(mine, 12, 1);
    expect(plan.pieces.slice(0, 2)).toEqual(mine.pieces);
    expect(plan.pieces.length).toBeGreaterThan(8);
  });
});

describe('light', () => {
  it('shortens a shot as the data sheet says', () => {
    // 30 m in the dark: about 12 m in the shade, 6 m in the sun.
    expect(reachIn(1)).toBe(1);
    expect(reachIn(82)).toBeCloseTo(0.91, 2);
    expect(reachIn(820)).toBeCloseTo(0.71, 2);
    expect(reachIn(8200)).toBeCloseTo(0.41, 2);
    expect(reachIn(82_000)).toBeCloseTo(0.19, 2);
    let last = 1;
    for (let lux = 10; lux < 200_000; lux *= 2) {
      expect(reachIn(lux)).toBeLessThanOrEqual(last);
      last = reachIn(lux);
    }
  });

  it('says how much cover the sun asks for', () => {
    expect(lightInside(100_000, 'net-80')).toBe(20_000);
    expect(coverFor(50, 15, 30)).toBe('none');
    expect(coverFor(100_000, 12, 30)).toBe('net-95');
    expect(coverFor(100_000, 15, 30)).toBe('sheet');
    expect(coverFor(100_000, 22, 30)).toBe('sealed');
    expect(coverFor(100_000, 40, 30)).toBeNull();
    expect(COVER_OF.tent).toBe('sealed');
  });
});

describe('what it takes to build', () => {
  const { plan } = ready('zigzag');

  it('holds a bay of cloth in the wind', () => {
    // 2.5 m of cloth, 2.2 m high, in a 40 km/h gust.
    expect(holdBay(2.2, ANCHORING_START)).toEqual({ pushN: 499, weightKg: 56 });
    expect(holdBay(2.2, { windKmh: 60, braceM: 1.5 }).pushN).toBe(1124);
    expect(holdBay(2.2, { windKmh: 40, braceM: 1 }).weightKg).toBe(84);
    expect(weightsPerPost(plan, ANCHORING_START)).toBe(3);
  });

  it('puts a post on each side of a door', () => {
    const { plan: starter } = ready('starter');
    expect(postsOf(starter)).toBe(18);
    expect(postsOf({ ...starter, doors: [] })).toBe(16);
    // In a corner, or beside another door, it shares a post.
    expect(postsOf({ ...starter, doors: [{ side: 'n', at: 0 }] })).toBe(17);
    expect(
      postsOf({
        ...starter,
        doors: [
          { side: 'n', at: 4 },
          { side: 'n', at: 6 },
        ],
      }),
    ).toBe(17);
  });

  it('counts the pieces', () => {
    // Four corners, eight on each long side with its door, three on each short.
    expect(postsOf(plan)).toBe(26);
    const lines = Object.fromEntries(
      suppliesFor(plan, ANCHORING_START).map((l) => [l.id, l.qty]),
    );
    expect(lines).toMatchObject({
      post: 26,
      brace: 26,
      weight: 26 * 3 + 2 * 14,
      'fence-cloth': 146,
      'wall-frame': 12,
      'tower-frame': 2,
      drum: 4,
      lamp: 8,
      curtain: 2,
      'exit-sign': 2,
      extinguisher: 2,
    });
    expect(lines['roof-net']).toBeUndefined();
    const covered = suppliesFor({ ...plan, roof: 'sheet' }, ANCHORING_START);
    expect(covered.find((l) => l.id === 'roof-sheet')?.qty).toBe(220);
    expect(covered.find((l) => l.id === 'curtain')?.qty).toBe(4);
  });

  it('adds up the prices someone typed', () => {
    const lines = suppliesFor(plan, ANCHORING_START);
    expect(supplyCost(lines, { post: 2, brace: 1 })).toEqual({
      total: 78,
      missing: lines.length - 2,
    });
  });

  it('guesses how long it takes', () => {
    const alone = setUpMinutes(plan, ANCHORING_START, 1);
    expect(setUpMinutes(plan, ANCHORING_START, 4)).toBeLessThanOrEqual(
      alone / 4 + 5,
    );
    expect(
      setUpMinutes(ready('starter').plan, ANCHORING_START, 1),
    ).toBeLessThan(alone);
  });
});

describe('trying an arena', () => {
  const setup = (over: Partial<TrialSetup> = {}): TrialSetup => ({
    plan: ready('zigzag').plan,
    mode: 'team-deathmatch',
    red: { players: 6, weapon: 'rifle', tactic: 'mixed' },
    blue: { players: 6, weapon: 'rifle', tactic: 'mixed' },
    minutes: 3,
    reach: 1,
    ...over,
  });
  const report = (trial: TrialSetup, games: number) => {
    const run = playTrials(trial, games);
    let last = 0;
    let step = run.next();
    while (!step.done) {
      expect(step.value).toBeGreaterThanOrEqual(last);
      last = step.value;
      step = run.next();
    }
    expect(last).toBe(1);
    return step.value;
  };

  it('plays a game on the drawing, in slices or in one go', () => {
    const game = trialGame(setup(), 5);
    expect(game.slots).toHaveLength(12);
    expect(game.slots.filter((s) => s.team === 'red')).toHaveLength(6);
    const slices = playMatch(game, fieldOf(game.arena));
    let step = slices.next();
    while (!step.done) step = slices.next();
    expect(step.value).toEqual(simulate(game));
    expect(step.value.arena.plan).toEqual(setup().plan);
    // Nobody walks through a wall.
    const { walls } = layoutOf(setup().plan);
    const inside = step.value.events.filter(
      (e) =>
        e[0] === 'p' &&
        walls.some(
          (w) =>
            w.a.x === w.b.x &&
            Math.abs(e[3] / 10 - w.a.x) < 0.05 &&
            e[4] / 10 > w.a.y + 0.1 &&
            e[4] / 10 < w.b.y - 0.1,
        ),
    );
    expect(inside).toEqual([]);
  });

  it('finds an even arena even', () => {
    const even = report(setup(), 12);
    expect(even.games).toBe(12);
    expect(even.wins.red + even.wins.blue + even.wins.draw).toBe(12);
    expect(Math.abs(even.redShare - 0.5)).toBeLessThan(0.05);
    expect(even.maps.red.counts).toHaveLength(200);
    expect(verdictsOf(even).every((v) => v.level !== 'stop')).toBe(true);
  });

  it('notices when one team has more players', () => {
    const more = report(
      setup({ red: { players: 8, weapon: 'rifle', tactic: 'mixed' } }),
      8,
    );
    expect(more.wins.red).toBeGreaterThan(more.wins.blue);
    expect(more.redShare).toBeGreaterThan(0.53);
  });

  it('notices that daylight shortens the shots', () => {
    const plan = ready('big-top').plan;
    const night = report(setup({ plan }), 4);
    const day = report(setup({ plan, reach: 0.3 }), 4);
    expect(day.tagFromM).toBeLessThan(night.tagFromM);
  });

  it('plays the other games too, everyone for themselves or infected', () => {
    for (const mode of ['free-for-all', 'infection'] as const) {
      const log = simulate(trialGame(setup({ mode }), 2));
      expect(log.mode).toBe(mode);
      expect(log.events.at(-1)?.[0]).toBe('e');
    }
  });
});
