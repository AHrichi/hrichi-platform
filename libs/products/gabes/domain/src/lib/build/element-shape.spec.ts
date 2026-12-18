import { describe, expect, it } from 'vitest';
import {
  canTurn,
  facingDeg,
  frontOf,
  normalizeSize,
  resizeElement,
  SIZE_DEFAULTS,
  shapeOutline,
  sizeDims,
  sizeOf,
  turnElement,
  turnOf,
} from './element-shape';
import type { CourseElement } from './models';
import { flipDoor, normalizeField, newPiece } from './paintball';

const el = (over: Partial<CourseElement>): CourseElement =>
  ({
    id: 'e1',
    code: 'T-01',
    name: '',
    kind: 'toilet',
    stage: 'planned',
    palmIds: [],
    at: { x: 10, y: 20 },
    ...over,
  }) as CourseElement;

describe('building sizes and turns', () => {
  it('gives a building its kind’s size until the owner sets one', () => {
    expect(sizeOf(el({}))).toEqual(SIZE_DEFAULTS.toilet);
    expect(sizeOf(el({ kind: 'tower' }))).toEqual(SIZE_DEFAULTS.tower);
    expect(sizeOf(el({ kind: 'zipline' }))).toBeNull();
  });

  it('sets only the sides a kind has', () => {
    expect(sizeDims('pole')).toEqual(['heightM']);
    expect(sizeDims('platform')).toEqual(['widthM', 'depthM']);
    expect(sizeDims('bridge')).toEqual([]);
    const pole = resizeElement(el({ kind: 'pole' }), {
      widthM: 3,
      heightM: 11,
    });
    expect(pole.size).toEqual({ widthM: 0.35, depthM: 0.35, heightM: 11 });
    const tower = resizeElement(el({ kind: 'tower' }), { heightM: 40 });
    expect(tower.size?.heightM).toBe(15);
  });

  it('marks a front only where there is one', () => {
    const at = { x: 0, y: 0 };
    expect(frontOf(el({ kind: 'tower' }), at)).not.toBeNull();
    expect(frontOf(el({ kind: 'pole' }), at)).toBeNull();
    expect(frontOf(el({ kind: 'platform' }), at)).toBeNull();
  });

  it('keeps a size within its bounds, and a gate’s depth fixed', () => {
    const big = resizeElement(el({ kind: 'kitchen' }), {
      widthM: 99,
      depthM: 0.01,
    });
    expect(big.size).toEqual({ widthM: 30, depthM: 0.2, heightM: 2.8 });
    const gate = normalizeSize('main-gate', { widthM: 7, depthM: 9 });
    expect(gate).toEqual({ widthM: 7, depthM: 0.5, heightM: 3.2 });
  });

  it('turns anything standing on its own, not a line', () => {
    expect(canTurn(el({}))).toBe(true);
    expect(canTurn(el({ at: null }))).toBe(false);
    expect(canTurn(el({ kind: 'zipline' }))).toBe(false);
    const t = turnElement(turnElement(el({}), 270), 135);
    expect(turnOf(t)).toBe(45);
    expect(facingDeg(-15)).toBe(345);
  });

  it('draws a turned outline round its centre, door side to the south', () => {
    const e = el({ size: { widthM: 4, depthM: 2, heightM: 2.5 } });
    expect(shapeOutline(e, { x: 0, y: 0 })).toEqual([
      { x: -2, y: -1 },
      { x: 2, y: -1 },
      { x: 2, y: 1 },
      { x: -2, y: 1 },
    ]);
    expect(frontOf(e, { x: 0, y: 0 })).toEqual({ x: 0, y: -1 });
    // A quarter turn counter-clockwise puts the door to the east.
    expect(frontOf({ ...e, turnDeg: 90 }, { x: 0, y: 0 })).toEqual({
      x: 1,
      y: 0,
    });
  });
});

describe('door swing', () => {
  it('hangs a doorway’s door from its start, opening to the back, until flipped', () => {
    const wall = newPiece('w', 'door', { x: 0, y: 0 }, 0, null, 'house');
    const f = normalizeField({ use: 'house', pieces: [wall] });
    const door = f.pieces[0].openings[0];
    expect(door.hinge).toBe('start');
    expect(door.swing).toBe('back');
    expect(flipDoor(door, 'hinge').hinge).toBe('end');
    expect(flipDoor(door, 'swing').swing).toBe('front');
  });

  it('gives a window no hinge', () => {
    const wall = newPiece('w', 'window', { x: 0, y: 0 }, 0, null, 'house');
    const f = normalizeField({ use: 'house', pieces: [wall] });
    expect(f.pieces[0].openings[0].hinge).toBeUndefined();
  });
});
