import { describe, expect, it } from 'vitest';
import { progress } from './elements';
import type { CourseElement, Palm } from './models';
import { GAME_KINDS, SITE_KINDS } from './models';
import {
  addCorner,
  blankPalm,
  dropLastCorner,
  elementPath,
  nextCode,
  placeByGps,
  planGeo,
  spotPlaces,
  toLatLon,
} from './site-plan';

function el(
  id: string,
  kind: CourseElement['kind'],
  extra: Partial<CourseElement> = {},
): CourseElement {
  return {
    id,
    code: id,
    name: '',
    kind,
    stage: 'planned',
    palmIds: [],
    plan: [],
    note: '',
    photoIds: [],
    at: null,
    ...extra,
  };
}

const HERE = { lat: 33.88, lon: 10.1 };

describe('site features', () => {
  it('are not games: not in the tray of games, not in the progress', () => {
    expect(GAME_KINDS.some((k) => SITE_KINDS.has(k))).toBe(false);
    const counts = progress([
      el('a', 'tower'),
      el('b', 'toilet'),
      el('c', 'fence'),
    ]);
    expect(counts.planned).toBe(1);
  });

  it('get their own codes', () => {
    expect(nextCode('toilet', [el('x', 'toilet', { code: 'WC-01' })])).toBe(
      'WC-02',
    );
    expect(nextCode('main-gate', [])).toBe('G-01');
    expect(nextCode('meeting-room', [])).toBe('M-01');
  });

  it('are not places a line can start or end at', () => {
    const spots = spotPlaces(
      [
        el('t', 'tower', { at: { x: 1, y: 1 } }),
        el('k', 'kitchen', { at: { x: 5, y: 5 } }),
      ],
      new Map(),
    );
    expect([...spots.keys()]).toEqual(['t']);
  });

  it('a fence runs from its start through its corners', () => {
    let fence = el('f', 'fence', { at: { x: 0, y: 0 } });
    expect(elementPath(fence, new Map()).complete).toBe(false);
    fence = addCorner(fence, { x: 10.04, y: 0 });
    fence = addCorner(fence, { x: 10, y: 8 });
    expect(elementPath(fence, new Map()).points).toEqual([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 8 },
    ]);
    expect(dropLastCorner(fence).corners).toEqual([{ x: 10, y: 0 }]);
  });
});

describe('placeByGps', () => {
  const palm: Palm = blankPalm('p', 'P-01', { at: { x: 0, y: 0 }, ...HERE });

  it('moves it to where the GPS says, when the plan is tied to the map', () => {
    const geo = planGeo([palm]);
    if (!geo) throw new Error('tied');
    const there = toLatLon(geo, { x: 40, y: -25 });
    const r = placeByGps(
      't',
      there,
      [palm],
      [el('t', 'toilet', { at: { x: 3, y: 3 } })],
      { x: 3, y: 3 },
    );
    expect(r.moved).toBe(true);
    expect(r.at).toEqual({ x: 40, y: -25 });
  });

  it('an element with a fix ties the plan too', () => {
    const gate = el('g', 'main-gate', { at: { x: 0, y: 0 }, ...HERE });
    expect(planGeo([], [gate])).not.toBeNull();
  });

  it('ignores its own old fix, so it can be corrected', () => {
    const gate = el('g', 'main-gate', { at: { x: 0, y: 0 }, ...HERE });
    const r = placeByGps(
      'g',
      { lat: 33.8801, lon: 10.1 },
      [],
      [gate],
      gate.at ?? null,
    );
    // Nothing else ties the plan: it stays, and its new fix ties it.
    expect(r).toEqual({ at: { x: 0, y: 0 }, moved: false });
  });

  it('starts the plan at the origin when nothing is placed, else waits', () => {
    expect(placeByGps('x', HERE, [], [], null)).toEqual({
      at: { x: 0, y: 0 },
      moved: false,
    });
    const placed = el('t', 'tower', { at: { x: 2, y: 2 } });
    expect(placeByGps('x', HERE, [], [placed], null).at).toBeNull();
  });
});
