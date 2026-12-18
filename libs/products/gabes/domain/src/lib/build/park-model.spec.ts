import { describe, expect, it } from 'vitest';
import { defaultWall } from './climb-wall';
import type { CourseElement, Palm } from './models';
import { defaultField } from './paintball';
import {
  elementForDrop,
  moveElementTo,
  parkModel,
  PALM_HEIGHT_M,
  TOWER_DECK_M,
  trunkAt,
  ZIP_END_M,
} from './park-model';
import { blankPalm } from './site-plan';

const element = (over: Partial<CourseElement>): CourseElement => ({
  id: 'e',
  code: 'X-01',
  name: '',
  kind: 'other',
  stage: 'planned',
  palmIds: [],
  at: null,
  plan: [],
  note: '',
  photoIds: [],
  ...over,
});

const palm = (id: string, x: number, y: number, more: Partial<Palm> = {}) => ({
  ...blankPalm(id, id.toUpperCase(), { at: { x, y } }),
  ...more,
});

describe('the park in 3D', () => {
  it('draws palms with their height, or a default', () => {
    const m = parkModel(
      [palm('p1', 0, 0, { heightM: 12 }), palm('p2', 5, 0)],
      [],
    );
    const palms = m.items.filter((i) => i.type === 'palm');
    expect(palms.map((p) => p.type === 'palm' && p.heightM)).toEqual([
      12,
      PALM_HEIGHT_M,
    ]);
  });

  it('runs a zip line from a tower deck down to a palm', () => {
    const tower = element({ id: 't', kind: 'tower', at: { x: 0, y: 0 } });
    const zip = element({
      id: 'z',
      kind: 'zipline',
      fromId: 't',
      palmIds: ['p1'],
    });
    const m = parkModel([palm('p1', 50, 0)], [tower, zip]);
    const line = m.items.find((i) => i.id === 'z');
    expect(line?.type).toBe('line');
    if (line?.type !== 'line') return;
    expect(line.complete).toBe(true);
    expect(line.points[0].z).toBeGreaterThan(TOWER_DECK_M);
    expect(line.points[1].z).toBeLessThan(line.points[0].z);
    expect(line.points[1].z).toBeGreaterThanOrEqual(ZIP_END_M);
  });

  it('uses the height a line is fixed at on a palm', () => {
    const bridge = element({
      id: 'b',
      kind: 'bridge',
      palmIds: ['p1', 'p2'],
      attachments: [
        {
          id: 'a1',
          palmId: 'p1',
          method: 'sling',
          heightM: 6,
          hardware: '',
          battens: false,
          note: '',
        },
      ],
    });
    const m = parkModel([palm('p1', 0, 0), palm('p2', 8, 0)], [bridge]);
    const line = m.items.find((i) => i.id === 'b');
    if (line?.type !== 'line') throw new Error('no line');
    expect(line.points.map((p) => p.z)).toEqual([6, 6]);
  });

  it('puts a climbing wall on its tower’s side and a field where it stands', () => {
    const tower = element({ id: 't', kind: 'tower', at: { x: 10, y: 10 } });
    const wall = element({
      id: 'w',
      kind: 'climbing-wall',
      fromId: 't',
      wall: { ...defaultWall(), face: 'e' },
    });
    const field = element({
      id: 'f',
      kind: 'paintball-field',
      at: { x: -40, y: 0 },
      field: defaultField(),
    });
    const m = parkModel([], [tower, wall, field]);
    const w = m.items.find((i) => i.id === 'w');
    if (w?.type !== 'wall') throw new Error('no wall');
    expect(w.onTower).toBe(true);
    expect(w.at.x).toBeGreaterThan(10);
    expect(w.faceDeg).toBe(0);
    expect(m.items.find((i) => i.id === 'f')?.type).toBe('field');
    expect(m.bounds.minX).toBeLessThan(-60);
  });

  it('builds a platform round its palm', () => {
    const pf = element({ id: 'pf', kind: 'platform', palmIds: ['p1'] });
    const m = parkModel([palm('p1', 3, 4)], [pf]);
    const s = m.items.find((i) => i.id === 'pf');
    if (s?.type !== 'spot') throw new Error('no spot');
    expect(s.roundPalm).toBe(true);
    expect(s.movable).toBe(false);
    expect(s.at).toEqual({ x: 3, y: 4 });
  });
});

describe('dropping into the 3D park', () => {
  it('starts a line at the palm it is dropped by', () => {
    const e = elementForDrop(
      'z',
      'zipline',
      { x: 0.5, y: 0.5 },
      [palm('p1', 0, 0)],
      [],
    );
    expect(e.palmIds).toEqual(['p1']);
    expect(e.at).toBeNull();
  });

  it('puts a climbing wall on the tower it is dropped by', () => {
    const tower = element({ id: 't', kind: 'tower', at: { x: 0, y: 0 } });
    const e = elementForDrop('w', 'climbing-wall', { x: 1, y: 0 }, [], [tower]);
    expect(e.fromId).toBe('t');
    expect(e.at).toBeNull();
  });

  it('keeps a free-standing drop clear of what is there', () => {
    const tower = element({ id: 't', kind: 'tower', at: { x: 0, y: 0 } });
    const e = elementForDrop('k', 'kitchen', { x: 0.2, y: 0 }, [], [tower]);
    expect(e.code).toBe('K-01');
    expect(Math.hypot(e.at!.x, e.at!.y)).toBeGreaterThanOrEqual(2.5);
  });

  it('moves a fence with its corners', () => {
    const f = element({
      kind: 'fence',
      at: { x: 0, y: 0 },
      corners: [
        { x: 4, y: 0 },
        { x: 4, y: 3 },
      ],
    });
    const moved = moveElementTo(f, { x: 10, y: 1 });
    expect(moved.corners).toEqual([
      { x: 14, y: 1 },
      { x: 14, y: 4 },
    ]);
  });
});

describe('the park in 3D, from what was recorded', () => {
  it('draws a palm with its lean, crown and girth at the fixing', () => {
    const m = parkModel(
      [
        palm('p1', 0, 0, {
          heightM: 10,
          circumferenceBaseCm: 157,
          circumferenceAttachCm: 126,
          attachHeightM: 5,
          leanDeg: 4,
          leanTowardDeg: 90,
          crown: 'thin',
        }),
      ],
      [],
    );
    const p = m.items[0];
    if (p.type !== 'palm') throw new Error('not a palm');
    expect(p.trunkM).toBeCloseTo(0.5, 2);
    expect(p.girthAt?.zM).toBe(5);
    expect(p.girthAt?.trunkM).toBeCloseTo(0.4, 2);
    expect(p.leanDeg).toBe(4);
    expect(p.crown).toBe('thin');
    // Leaning east: 5 m up, the trunk is tan(4°) × 5 m east of its foot.
    const at5 = trunkAt(
      { at: { x: 0, y: 0 }, leanDeg: 4, leanTowardDeg: 90 },
      5,
    );
    expect(at5.x).toBeCloseTo(0.35, 2);
    expect(at5.y).toBeCloseTo(0, 2);
  });

  it('keeps a lean to what a palm can do', () => {
    const m = parkModel([palm('p1', 0, 0, { leanDeg: 80 })], []);
    expect(m.items[0].type === 'palm' && m.items[0].leanDeg).toBe(30);
  });

  it('fixes a line at the palm’s measured fixing height, on its leaning trunk', () => {
    const bridge = element({ id: 'b', kind: 'bridge', palmIds: ['p1', 'p2'] });
    const m = parkModel(
      [
        palm('p1', 0, 0, { attachHeightM: 6, leanDeg: 5, leanTowardDeg: 0 }),
        palm('p2', 10, 0, { attachHeightM: 5 }),
      ],
      [bridge],
    );
    const line = m.items.find((i) => i.id === 'b');
    if (line?.type !== 'line') throw new Error('not a line');
    expect(line.points[0].z).toBe(6);
    expect(line.points[1].z).toBe(5);
    // Leaning north: the fixing is north of the foot.
    expect(line.points[0].y).toBeCloseTo(6 * Math.tan((5 * Math.PI) / 180), 2);
    expect(line.points[1]).toMatchObject({ x: 10, y: 0 });
  });

  it('puts a platform at its palm’s fixing height, round the leaning trunk', () => {
    const deck = element({ id: 'd', kind: 'platform', palmIds: ['p1'] });
    const m = parkModel(
      [palm('p1', 0, 0, { attachHeightM: 7, leanDeg: 3, leanTowardDeg: 180 })],
      [deck],
    );
    const s = m.items.find((i) => i.id === 'd');
    if (s?.type !== 'spot') throw new Error('not a spot');
    expect(s.deckM).toBe(7);
    expect(s.roundPalm).toBe(true);
    expect(s.palmTrunkM).toBeGreaterThan(0);
    expect(s.at.y).toBeLessThan(0);
    expect(s.size).toMatchObject({ widthM: 3, depthM: 3 });
  });

  it('gives a tower the deck height it was given, and its lines start there', () => {
    const tower = element({
      id: 't',
      kind: 'tower',
      at: { x: 0, y: 0 },
      size: { widthM: 3, depthM: 3, heightM: 7 },
    });
    const bridge = element({
      id: 'b',
      kind: 'bridge',
      fromId: 't',
      palmIds: ['p1'],
    });
    const m = parkModel([palm('p1', 10, 0)], [tower, bridge]);
    const t = m.items.find((i) => i.id === 't');
    const b = m.items.find((i) => i.id === 'b');
    expect(t?.type === 'spot' && t.deckM).toBe(7);
    expect(b?.type === 'line' && b.points[0].z).toBe(7);
  });

  it('marks what is still only planned', () => {
    const m = parkModel(
      [],
      [
        element({ id: 'a', kind: 'toilet', at: { x: 0, y: 0 } }),
        element({
          id: 'b',
          kind: 'toilet',
          at: { x: 9, y: 0 },
          stage: 'built',
        }),
      ],
    );
    const planned = m.items.map((i) => i.type !== 'palm' && i.planned);
    expect(planned).toEqual([true, false]);
  });
});
