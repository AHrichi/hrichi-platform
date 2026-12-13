import { describe, expect, it } from 'vitest';
import { ropeConstructionOf, ropeWeightKgPerM } from './rope';

describe('rope weight estimate', () => {
  it('uses EN 12385-4 mass factors: W · d² per 100 m', () => {
    // 10 mm 6×36 IWRC: 0.404 · 100 / 100 = 0.404 kg/m.
    expect(ropeWeightKgPerM('6x36-iwrc', 10)).toBeCloseTo(0.404, 9);
    expect(ropeWeightKgPerM('6x19-fc', 12)).toBeCloseTo(0.517, 3);
  });

  it('gives nothing outside the diameters it is meant for', () => {
    expect(ropeWeightKgPerM('6x19-fc', 1)).toBeNull();
    expect(ropeWeightKgPerM('6x19-fc', 80)).toBeNull();
  });

  it('reads a reel’s construction, and refuses to guess the core', () => {
    expect(ropeConstructionOf('6×36 IWRC')).toBe('6x36-iwrc');
    expect(ropeConstructionOf('6 x 19 FC')).toBe('6x19-fc');
    expect(ropeConstructionOf('7x19 galvanised')).toBe('7x19');
    expect(ropeConstructionOf('6×19')).toBeNull();
    expect(ropeConstructionOf('nylon')).toBeNull();
  });
});
