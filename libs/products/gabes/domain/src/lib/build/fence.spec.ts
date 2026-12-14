import { describe, expect, it } from 'vitest';
import type { CourseElement } from './models';
import {
  fenceCorners,
  insertCorner,
  mergeFix,
  moveCorner,
  polygonArea,
  removeCornerAt,
  withoutPalm,
} from './fence';
import { blankPalm, elementPath, offFromGps } from './site-plan';
import { foldBuild, buildEvent } from './events';

const fence = (over: Partial<CourseElement> = {}): CourseElement => ({
  id: 'f',
  code: 'F-01',
  name: '',
  kind: 'fence',
  stage: 'planned',
  palmIds: [],
  at: { x: 0, y: 0 },
  corners: [
    { x: 10, y: 0 },
    { x: 10, y: 5 },
    { x: 0, y: 5 },
  ],
  plan: [],
  note: '',
  photoIds: [],
  ...over,
});

describe('fences', () => {
  it('measures the area inside, either way round, closed or not', () => {
    const square = fenceCorners(fence());
    expect(polygonArea(square)).toBe(50);
    expect(polygonArea([...square].reverse())).toBe(50);
    expect(polygonArea([...square, square[0]])).toBe(50);
    expect(polygonArea(square.slice(0, 2))).toBe(0);
  });

  it('comes back to its start when closed', () => {
    const open = elementPath(fence(), new Map());
    const closed = elementPath(fence({ closed: true }), new Map());
    expect(open.points).toHaveLength(4);
    expect(closed.points).toHaveLength(5);
    expect(closed.points.at(-1)).toEqual({ x: 0, y: 0 });
  });

  it('moves, removes and adds single corners', () => {
    expect(moveCorner(fence(), 2, { x: 12, y: 6 }).corners?.[1]).toEqual({
      x: 12,
      y: 6,
    });
    const moved = moveCorner(fence({ fromId: 'tower' }), 0, { x: 1, y: 1 });
    expect(moved.at).toEqual({ x: 1, y: 1 });
    expect(moved.fromId).toBeNull();
    const noStart = removeCornerAt(fence({ closed: true }), 0);
    expect(noStart.at).toEqual({ x: 10, y: 0 });
    expect(noStart.corners).toHaveLength(2);
    expect(noStart.closed).toBe(true);
    expect(removeCornerAt(noStart, 1).closed).toBe(false);
    expect(insertCorner(fence(), 1, { x: 12, y: 2 }).corners?.[1]).toEqual({
      x: 12,
      y: 2,
    });
  });
});

describe('palms', () => {
  it('drop out when deleted, and come back when saved again', () => {
    const p = blankPalm('p1', 'P-01');
    const saved = buildEvent(
      'e1',
      'palm.saved',
      '2026-12-01T10:00:00Z',
      null,
      p,
    );
    const gone = buildEvent('e2', 'palm.saved', '2026-12-02T10:00:00Z', null, {
      ...p,
      deletedAt: '2026-12-02T10:00:00Z',
    });
    expect(foldBuild([saved, gone]).palms.has('p1')).toBe(false);
    const back = buildEvent(
      'e3',
      'palm.saved',
      '2026-12-03T10:00:00Z',
      null,
      p,
    );
    expect(foldBuild([saved, gone, back]).palms.has('p1')).toBe(true);
  });

  it('can be taken off an element', () => {
    const line = fence({ kind: 'zipline', palmIds: ['a', 'b'] });
    expect(withoutPalm(line, 'a').palmIds).toEqual(['b']);
    expect(withoutPalm(line, 'z')).toBe(line);
  });
});

describe('GPS fixes', () => {
  it('averages a second fix that agrees, weighted by accuracy', () => {
    const a = { lat: 33.88, lon: 10.1, accuracyM: 6 };
    const b = { lat: 33.88003, lon: 10.1, accuracyM: 6 }; // ~3.3 m north
    const m = mergeFix(a, b);
    expect(m.replaced).toBe(false);
    expect(m.fixes).toBe(2);
    expect(m.lat).toBeCloseTo(33.880015, 6);
    expect(m.accuracyM).toBeCloseTo(6 / Math.SQRT2, 3);
  });

  it('replaces a fix the new one disagrees with', () => {
    const a = { lat: 33.88, lon: 10.1, accuracyM: 3 };
    const far = { lat: 33.8804, lon: 10.1, accuracyM: 3 }; // ~44 m
    const m = mergeFix(a, far);
    expect(m.replaced).toBe(true);
    expect(m.lat).toBe(far.lat);
    expect(m.apartM ?? 0).toBeGreaterThan(40);
  });

  it('finds the palm whose fix disagrees with its place', () => {
    const near = (
      id: string,
      x: number,
      y: number,
      dLat: number,
      dLon: number,
    ) =>
      blankPalm(id, id, {
        at: { x, y },
        lat: 33.88 + dLat,
        lon: 10.1 + dLon,
      });
    // Three palms placed by GPS; the fourth placed 30 m away from its fix.
    const palms = [
      near('a', 0, 0, 0, 0),
      near('b', 0, 11.1, 0.0001, 0),
      near('c', 9.2, 0, 0, 0.0001),
      near('d', 30, 30, 0, 0),
    ];
    const off = offFromGps(palms, []);
    expect(off.map((o) => o.id)).toEqual(['d']);
  });
});
