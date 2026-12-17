import { describe, expect, it } from 'vitest';
import {
  type ClimbWall,
  defaultWall,
  gridPoints,
  holdBox,
  holdPath,
  laneCount,
  normalizeWall,
  onGrid,
  routeHolds,
  SHAPE_BASES,
  shapePath,
  sheetSeams,
  snapToGrid,
  starterRoute,
  tnutCount,
  type WallHold,
  wallChecks,
  wallId,
  wallMaterials,
  WALL_MAX_HOLDS,
} from './climb-wall';
import {
  faceOffset,
  HOLD_KINDS,
  mountWall,
  newClimbWall,
  wallTower,
} from './climb-wall';
import type { CourseElement } from './models';
import { WALL_LIBRARY } from './climb-wall-library';

const hold = (over: Partial<WallHold> = {}): WallHold => ({
  id: over.id ?? 'h1',
  kind: 'jug',
  x: 0.5,
  y: 0.5,
  turn: 0,
  size: 'm',
  routeId: null,
  ...over,
});

const wall = (over: Partial<ClimbWall> = {}): ClimbWall => ({
  ...defaultWall(),
  ...over,
});

let n = 0;
const id = () => `id-${++n}`;

describe('the T-nut grid', () => {
  it('starts half a step in and counts the nuts', () => {
    const w = wall({ widthM: 1, heightM: 1, gridM: 0.2 });
    expect(tnutCount(w)).toBe(25);
    expect(gridPoints(w)[0]).toEqual({ x: 0.1, y: 0.1 });
  });

  it('shifts every other row when staggered, one nut fewer there', () => {
    const w = wall({
      widthM: 1,
      heightM: 0.4,
      gridM: 0.2,
      pattern: 'staggered',
    });
    expect(tnutCount(w)).toBe(9);
    expect(gridPoints(w).filter((p) => p.y > 0.2)[0].x).toBeCloseTo(0.2);
  });

  it('snaps a point to the nearest nut, inside the wall', () => {
    const w = wall();
    expect(snapToGrid(w, { x: 0.33, y: 0.18 })).toEqual({ x: 0.3, y: 0.1 });
    expect(snapToGrid(w, { x: -4, y: 99 })).toEqual({ x: 0.1, y: 5.9 });
    expect(onGrid(w, { x: 0.3, y: 0.1 })).toBe(true);
    expect(onGrid(w, { x: 0.35, y: 0.1 })).toBe(false);
  });

  it('draws no nuts for a huge fine grid', () => {
    expect(gridPoints(wall({ widthM: 20, heightM: 25, gridM: 0.1 }))).toEqual(
      [],
    );
  });

  it('puts the plywood seams every sheet', () => {
    expect(sheetSeams(wall({ widthM: 3, heightM: 6 }))).toEqual({
      xs: [1.22, 2.44],
      ys: [2.44, 4.88],
    });
  });
});

describe('holds', () => {
  it('draws every kind and every shape as a closed path', () => {
    for (const kind of HOLD_KINDS) {
      expect(holdPath({ kind, size: 'm' })).toMatch(/^M.*Z$/);
    }
    for (const base of SHAPE_BASES) {
      expect(
        shapePath({ base, widthCm: 20, heightCm: 12, sides: 6, round: 0.3 }),
      ).toMatch(/^M.*Z$/);
    }
  });

  it('sizes a crimp wide and a pinch tall', () => {
    const crimp = holdBox({ kind: 'crimp', size: 'm' });
    const pinch = holdBox({ kind: 'pinch', size: 'm' });
    expect(crimp.w).toBeGreaterThan(crimp.h);
    expect(pinch.h).toBeGreaterThan(pinch.w);
  });
});

describe('a saved wall', () => {
  it('keeps the numbers in range and drops what points nowhere', () => {
    const w = normalizeWall({
      widthM: 400,
      heightM: -2,
      gridM: 0.01,
      routes: [{ id: 'r', name: 'Red', colour: 'red', grade: '4a' }],
      holds: [
        hold({ id: 'a', routeId: 'r', turn: -30 }),
        hold({ id: 'b', routeId: 'gone' }),
        hold({ id: 'c', kind: 'custom', shapeId: 'missing' }),
      ],
    });
    expect(w.widthM).toBe(20);
    expect(w.heightM).toBe(1);
    expect(w.gridM).toBe(0.1);
    expect(w.holds.map((h) => h.id)).toEqual(['a', 'b']);
    expect(w.holds[0].turn).toBe(330);
    expect(w.holds[1].routeId).toBeNull();
  });

  it('starts from a default for a wall saved before the designer', () => {
    expect(normalizeWall(undefined)).toEqual(defaultWall());
  });
});

describe('checks', () => {
  it('says an empty wall is empty', () => {
    expect(wallChecks(wall()).map((c) => c.id)).toEqual(['empty']);
  });

  it('refuses a rope-less wall above 4.5 m', () => {
    const c = wallChecks(wall({ protection: 'boulder', heightM: 6 }));
    expect(c[0]).toMatchObject({ id: 'boulder-high', level: 'bad' });
    expect(
      wallChecks(wall({ protection: 'boulder', heightM: 4 })).some(
        (x) => x.id === 'boulder-high',
      ),
    ).toBe(false);
  });

  it('finds holds off the wall, on top of each other or off the grid', () => {
    const w = wall({
      holds: [
        hold({ id: 'out', x: 3.2, y: 1.1 }),
        hold({ id: 'a', x: 1.1, y: 1.1 }),
        hold({ id: 'b', x: 1.15, y: 1.1 }),
        hold({ id: 'screw', x: 2.05, y: 2.05, kind: 'foot', screwOn: true }),
      ],
    });
    const ids = Object.fromEntries(wallChecks(w).map((c) => [c.id, c.holdIds]));
    expect(ids['off-wall']).toEqual(['out']);
    expect(ids['overlap']).toEqual(['a', 'b']);
    expect(ids['off-grid']).toEqual(['b']);
  });

  it('lets holds sit on a volume', () => {
    const w = wall({
      holds: [
        hold({ id: 'v', kind: 'volume', size: 'xl', x: 1.5, y: 2.1 }),
        hold({ id: 'h', x: 1.5, y: 2.1 }),
      ],
    });
    expect(wallChecks(w).some((c) => c.id === 'overlap')).toBe(false);
  });

  it('checks each route: a start in reach, a top, and no big reach', () => {
    const r = { id: 'r', name: 'Blue', colour: 'blue' as const, grade: '5a' };
    const w = wall({
      routes: [r],
      holds: [
        hold({ id: 's', x: 1.5, y: 1.7, routeId: 'r', role: 'start' }),
        hold({ id: 'h', x: 1.5, y: 2.9, routeId: 'r' }),
      ],
    });
    const c = wallChecks(w);
    expect(c.find((x) => x.id === 'start-high')?.value).toBeCloseTo(1.7);
    expect(c.some((x) => x.id === 'no-top')).toBe(true);
    expect(c.find((x) => x.id === 'reach')?.holdIds).toEqual(['s', 'h']);
  });

  it('warns when rope routes cross or outnumber the lanes', () => {
    const routes = ['a', 'b', 'c'].map((x) => ({
      id: x,
      name: x,
      colour: 'red' as const,
      grade: '',
    }));
    const w = wall({
      routes,
      holds: [
        hold({ id: '1', x: 0.5, routeId: 'a' }),
        hold({ id: '2', x: 1.5, routeId: 'a' }),
        hold({ id: '3', x: 1.1, y: 1.1, routeId: 'b' }),
        hold({ id: '4', x: 2.5, y: 2.1, routeId: 'c' }),
      ],
    });
    const ids = wallChecks(w).map((c) => c.id);
    expect(laneCount(w)).toBe(2);
    expect(ids).toContain('lanes');
    expect(ids).toContain('shared-lane');
  });
});

describe('a starter route', () => {
  it('climbs the whole wall on the grid, with starts and a top', () => {
    const w = starterRoute(
      wall(),
      { id: 'r', name: 'Yellow', colour: 'yellow', grade: 'kids' },
      id,
    );
    const holds = routeHolds(w, 'r');
    expect(holds.length).toBeGreaterThan(10);
    expect(holds.every((h) => onGrid(w, h))).toBe(true);
    expect(holds.filter((h) => h.role === 'start').length).toBeGreaterThan(0);
    expect(holds.at(-1)?.role).toBe('top');
    const ids = wallChecks(w).map((c) => c.id);
    expect(ids).not.toContain('reach');
    expect(ids).not.toContain('no-start');
    expect(ids).not.toContain('off-wall');
  });
});

describe('materials', () => {
  it('counts sheets, nuts, bolts and screws', () => {
    const w = wall({
      widthM: 2.44,
      heightM: 4.88,
      holds: [
        hold({ id: 'a' }),
        hold({ id: 'b', kind: 'foot', size: 'xs', screwOn: true }),
        hold({ id: 'v', kind: 'volume', size: 'xl' }),
      ],
    });
    const m = wallMaterials(w);
    expect(m.sheets).toBe(4);
    expect(m.tnuts).toBe(tnutCount(w));
    expect(m.bolts).toBe(3);
    expect(m.screws).toBe(3);
    expect(m.volumes).toBe(1);
    expect(m.holds.m).toBe(1);
    expect(m.ropeLines).toBe(1);
  });
});

describe('a full wall', () => {
  it('fits in one saved record', () => {
    let w = wall({ widthM: 20, heightM: 25 });
    const holds: WallHold[] = [];
    for (let i = 0; i < WALL_MAX_HOLDS; i++) {
      const id = wallId({ ...w, holds }, 'h');
      holds.push(
        hold({
          id,
          kind: 'custom',
          shapeId: 'sabcdef',
          x: 12.35,
          y: 21.45,
          turn: 315,
          size: 'xl',
          routeId: 'rabcdef',
          role: 'start',
          screwOn: true,
        }),
      );
    }
    w = { ...w, holds };
    expect(new Set(holds.map((h) => h.id)).size).toBe(WALL_MAX_HOLDS);
    expect(JSON.stringify(w).length).toBeLessThan(60_000);
  });
});

describe('the wall library', () => {
  it('has an entry for every ready-made hold, ids unique', () => {
    const kinds = new Set(WALL_LIBRARY.map((e) => e.kind));
    for (const k of HOLD_KINDS) expect(kinds.has(k), k).toBe(true);
    const ids = WALL_LIBRARY.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  describe('on the site plan', () => {
    const tower: CourseElement = {
      id: 't1',
      code: 'T-01',
      name: '',
      kind: 'tower',
      stage: 'built',
      palmIds: [],
      fromId: null,
      toId: null,
      at: { x: 10, y: 4 },
      plan: [],
      note: '',
      photoIds: [],
    };

    it('goes on the first tower, and moves with it', () => {
      const wall = newClimbWall('w1', [tower], []);
      expect(wall.code).toBe('CW-01');
      expect(wall.fromId).toBe('t1');
      expect(wall.at).toBeNull();
      expect(wallTower(wall, new Map([['t1', tower]]))?.id).toBe('t1');
    });

    it('stands on its own, clear of the rest, with no tower yet', () => {
      const wall = newClimbWall('w1', [], [{ at: { x: 0, y: 0 } } as never]);
      expect(wall.fromId).toBeNull();
      expect(wall.at).not.toBeNull();
      expect(Math.hypot(wall.at?.x ?? 0, wall.at?.y ?? 0)).toBeGreaterThan(2);
    });

    it('can be taken off its tower and put back', () => {
      const wall = newClimbWall('w1', [tower], []);
      const free = mountWall(wall, { at: { x: 20, y: 20 } });
      expect(free.fromId).toBeNull();
      expect(free.at).toEqual({ x: 20, y: 20 });
      expect(wallTower(free, new Map([['t1', tower]]))).toBeNull();
      const back = mountWall(free, { towerId: 't1' });
      expect(back.fromId).toBe('t1');
      expect(back.at).toBeNull();
    });

    it('is drawn on the side of the tower it faces', () => {
      expect(faceOffset('n', 2)).toEqual({ x: 0, y: 2 });
      expect(faceOffset('e', 2)).toEqual({ x: 2, y: 0 });
      expect(faceOffset('s', 2)).toEqual({ x: 0, y: -2 });
      expect(faceOffset('w', 2)).toEqual({ x: -2, y: 0 });
    });
  });
});
