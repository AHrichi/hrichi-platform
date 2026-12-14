import { describe, expect, it } from 'vitest';
import {
  dominantFrequency,
  stringTension,
  tapFrequency,
} from './cable-tension';

describe('cable tension', () => {
  it('is 4 μ L² f²', () => {
    // 12 mm 6×19 IWRC ≈ 0.576 kg/m, 40 m, 1.2 Hz: 5.31 kN.
    expect(stringTension(0.576, 40, 1.2)).toBeCloseTo(5.31, 2);
    expect(stringTension(0, 40, 1)).toBeNull();
  });

  it('counts full swings between taps', () => {
    expect(tapFrequency([0, 800, 1600, 2400, 3200])).toBeCloseTo(1.25);
    expect(tapFrequency([0, 800])).toBeNull();
  });

  it('finds the swing in noisy samples', () => {
    const rate = 60;
    const f = 2.3;
    let seed = 1;
    const noise = () =>
      ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 0.6;
    const s = Array.from(
      { length: rate * 10 },
      (_, i) => Math.sin((2 * Math.PI * f * i) / rate) + noise(),
    );
    expect(dominantFrequency(s, rate)).toBeCloseTo(f, 1);
  });

  it('gives nothing for still samples', () => {
    expect(dominantFrequency(new Array(600).fill(9.81), 60)).toBeNull();
  });
});
