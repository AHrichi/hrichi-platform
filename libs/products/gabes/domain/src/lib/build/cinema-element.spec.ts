import { describe, expect, it } from 'vitest';
import {
  chairCount,
  cinemaLayout,
  cinemaToPlan,
  DEFAULT_SEATING,
  fitCinemaSize,
  normalizeSeating,
  reseatElement,
  seatingOf,
} from './cinema-element';
import { SITE_KINDS, type CourseElement } from './models';
import { nextCode } from './site-plan';
import { parkModel } from './park-model';

const cinema = (over: Partial<CourseElement> = {}): CourseElement => ({
  id: 'c1',
  code: 'CI-01',
  name: 'Cinéma',
  kind: 'cinema',
  stage: 'planned',
  palmIds: [],
  at: { x: 20, y: 10 },
  plan: [],
  note: '',
  photoIds: [],
  ...over,
});

describe('the open-air cinema on the plan', () => {
  it('starts as the park’s 50 chairs, two blocks of 5, and fits its ground', () => {
    const l = cinemaLayout(cinema());
    expect(chairCount(DEFAULT_SEATING)).toBe(50);
    expect(l?.chairs).toHaveLength(50);
    expect(l?.fits).toBe(true);
    expect(l?.size).toEqual({ widthM: 10, depthM: 12, heightM: 4.5 });
    expect(SITE_KINDS.has('cinema')).toBe(true);
    expect(nextCode('cinema', [])).toBe('CI-01');
  });

  it('numbers seats across the row, left to right facing the screen, an aisle between', () => {
    const l = cinemaLayout(cinema());
    const rowA = l?.chairs.filter((c) => c.label.startsWith('A')) ?? [];
    expect(rowA.map((c) => c.label)).toEqual([
      'A1',
      'A2',
      'A3',
      'A4',
      'A5',
      'A6',
      'A7',
      'A8',
      'A9',
      'A10',
    ]);
    const xs = rowA.map((c) => c.x);
    // Left of centre to right of centre, symmetric.
    expect(xs[0]).toBeCloseTo(-(xs[9] ?? 0));
    // The aisle: 1.5 chair widths more between seats 5 and 6.
    const step = (xs[1] ?? 0) - (xs[0] ?? 0);
    expect((xs[5] ?? 0) - (xs[4] ?? 0)).toBeCloseTo(step * 2.5);
    // Row A nearest the screen, at the back: further rows towards the way in.
    const a1 = rowA[0];
    const b1 = l?.chairs.find((c) => c.label === 'B1');
    expect(a1 && b1 && a1.y > b1.y).toBe(true);
    expect((l?.screen.y ?? 0) - (a1?.y ?? 0)).toBeCloseTo(
      DEFAULT_SEATING.firstRowM,
    );
  });

  it('keeps settings in bounds and rows no wider than the website allows', () => {
    const s = normalizeSeating({
      rows: 99,
      blocks: [20, 20],
      aisle: -3,
      seatM: 'x',
    });
    expect(s.rows).toBe(12);
    expect(s.blocks.reduce((a, b) => a + b, 0)).toBe(24);
    expect(s.aisle).toBe(0);
    expect(s.seatM).toBe(DEFAULT_SEATING.seatM);
    expect(normalizeSeating(null)).toEqual(DEFAULT_SEATING);
    expect(seatingOf({ kind: 'kitchen' })).toBeNull();
  });

  it('flags chairs spilling out, and grows the ground to hold them', () => {
    const big = reseatElement(cinema(), { rows: 12, blocks: [8, 8] });
    expect(cinemaLayout(big)?.fits).toBe(false);
    const size = fitCinemaSize(big);
    expect(size && size.widthM > 10 && size.depthM > 12).toBe(true);
    expect(cinemaLayout({ ...big, size })?.fits).toBe(true);
    // Never shrinks.
    expect(fitCinemaSize(cinema())).toEqual({
      widthM: 10,
      depthM: 12,
      heightM: 4.5,
    });
  });

  it('turns its chairs with it on the plan', () => {
    const at = { x: 0, y: 0 };
    expect(cinemaToPlan({ turnDeg: 90 }, at, { x: 1, y: 0 })).toEqual({
      x: 0,
      y: 1,
    });
    expect(cinemaToPlan({}, { x: 5, y: 5 }, { x: 1, y: 2 })).toEqual({
      x: 6,
      y: 7,
    });
  });

  it('gives the 3D park its seating', () => {
    const model = parkModel([], [cinema()]);
    const spot = model.items.find((i) => i.type === 'spot');
    expect(spot && spot.type === 'spot' && spot.seating?.blocks).toEqual([
      5, 5,
    ]);
  });
});
