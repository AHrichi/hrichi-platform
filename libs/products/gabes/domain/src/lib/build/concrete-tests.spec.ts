import { describe, expect, it } from 'vitest';
import { GUIDES } from './guides';
import { STARTER_LIBRARY } from './starter-library';
import {
  CONCRETE_TESTS,
  STRENGTH_CLASSES,
  conformity,
  crushStrength,
  moisturePercent,
  slumpClass,
  waterInSand,
} from './concrete-tests';

describe('slump', () => {
  it('reads EN 206 classes', () => {
    expect(slumpClass(30)).toEqual({ kind: 'class', cls: 'S1' });
    expect(slumpClass(120)).toEqual({ kind: 'class', cls: 'S3' });
    expect(slumpClass(250)).toEqual({ kind: 'class', cls: 'S5' });
  });
  it('says when it falls between two classes, or is too stiff', () => {
    expect(slumpClass(45)).toEqual({ kind: 'between', below: 'S1' });
    expect(slumpClass(5)).toEqual({ kind: 'too-stiff' });
    expect(slumpClass(-1)).toBeNull();
  });
});

describe('crushing results', () => {
  it('has C25/30 third', () => expect(STRENGTH_CLASSES[2].name).toBe('C25/30'));
  it('turns a load into a strength', () => {
    // 675 kN on a 150 mm cube: 30 MPa.
    expect(crushStrength(675, 'cube-150')).toBe(30);
    expect(crushStrength(0, 'cube-150')).toBeNull();
  });
  it('reads 3 results against EN 206', () => {
    const c25 = STRENGTH_CLASSES[2];
    expect(conformity([35, 34, 36], c25, 'cube-150')).toMatchObject({
      fck: 30,
      mean: 35,
      meanOk: true,
      eachOk: true,
      enough: true,
    });
    expect(conformity([35, 25, 36], c25, 'cube-150')?.eachOk).toBe(false);
    expect(conformity([28], c25, 'cylinder-150')).toMatchObject({
      fck: 25,
      enough: false,
    });
  });
});

describe('moisture', () => {
  it('is water over the dry weight, pan taken off', () => {
    // 100 g pan, 600 g wet, 575 g dry: 25 / 475 = 5.3 %.
    expect(moisturePercent(600, 575, 100)).toBe(5.3);
    expect(moisturePercent(500, 520, 0)).toBeNull();
  });
  it('gives the water damp sand brings', () => {
    expect(waterInSand(0.5, 5)).toBe(40);
    expect(waterInSand(0.5, 0)).toBe(0);
  });
});

describe('the test library', () => {
  it('links only to things that exist', () => {
    const items = new Set(STARTER_LIBRARY.map((i) => i.id));
    const guides = new Set(GUIDES.map((g) => g.id));
    for (const t of CONCRETE_TESTS) {
      for (const l of t.links) {
        if (l.to === 'library') expect(items.has(l.id), l.id).toBe(true);
        if (l.to === 'safety') expect(guides.has(l.id), l.id).toBe(true);
      }
      expect(t.steps.length).toBeGreaterThan(0);
    }
  });
});
