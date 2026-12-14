import { describe, expect, it } from 'vitest';
import { fromScreenAxes, normTurn, toScreenAxes } from './site-plan';

describe('the plan turned on screen', () => {
  it('north up: east is right and north is up (screen y down)', () => {
    expect(toScreenAxes({ x: 3, y: 4 }, 0)).toEqual({ x: 3, y: -4 });
  });

  it('turned 90° clockwise: north points right', () => {
    const p = toScreenAxes({ x: 0, y: 10 }, 90);
    expect(p.x).toBeCloseTo(10);
    expect(p.y).toBeCloseTo(0);
  });

  it('goes back exactly', () => {
    for (const deg of [0, 30, -75, 180, 271]) {
      const back = fromScreenAxes(toScreenAxes({ x: 12.5, y: -7 }, deg), deg);
      expect(back.x).toBeCloseTo(12.5);
      expect(back.y).toBeCloseTo(-7);
    }
  });

  it('keeps turns between -180 and 180', () => {
    expect(normTurn(370)).toBe(10);
    expect(normTurn(-190)).toBe(170);
    expect(normTurn(180)).toBe(180);
  });
});
