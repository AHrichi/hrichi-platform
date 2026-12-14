import { describe, expect, it } from 'vitest';
import { combineReadings } from './gps-fix';

const at = (dNorthM: number, acc: number) => ({
  lat: 33.88 + dNorthM / 111_320,
  lon: 10.1,
  acc,
});

describe('combineReadings', () => {
  it('drops the warming-up readings and a jump, and averages the rest', () => {
    const fix = combineReadings([
      at(60, 80), // warming up
      at(0, 4),
      at(1, 4),
      at(-1, 4),
      at(25, 5), // a jump off a wall
      at(0.5, 4),
    ]);
    expect(fix?.readings).toBe(4);
    expect(Math.abs(((fix?.lat ?? 0) - 33.88) * 111_320)).toBeLessThan(0.5);
    expect(fix?.accuracyM).toBe(4);
  });

  it('never claims better than its scatter', () => {
    const fix = combineReadings([at(0, 2), at(8, 2), at(-8, 2), at(0, 2)]);
    expect(fix?.accuracyM ?? 0).toBeGreaterThan(5);
  });

  it('gives nothing without readings', () => {
    expect(combineReadings([])).toBeNull();
  });
});
