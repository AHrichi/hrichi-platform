import {
  palmCapacity,
  palmCapacityInputProblems,
  type PalmCapacityInputs,
  ringModulus,
} from './palm-capacity';

const base: PalmCapacityInputs = {
  circumferenceBaseCm: 100,
  circumferenceAttachCm: null,
  attachHeightM: 5,
  hollowCm: 0,
  leanDeg: 0,
  palmHeightM: null,
  strengthMpa: 10,
  safetyFactor: 2,
  pullKn: null,
  downKn: 0,
  crownKn: 0,
  windKn: 0,
};

describe('palm capacity', () => {
  it('is the section modulus times the allowed stress over the lever', () => {
    // D = 1000 / π = 318.3 mm; W = π D³ / 32 = 3 166 cm³;
    // M = 5 N/mm² × W = 15.83 kN·m; H = M / 5 m = 3.17 kN.
    const r = palmCapacity(base);
    expect(r).not.toBeNull();
    expect(r?.diameterMm).toBeCloseTo(318.3, 1);
    expect(r?.modulusCm3).toBeCloseTo(3166, 0);
    expect(r?.allowedMpa).toBe(5);
    expect(r?.capacityKn).toBeCloseTo(3.166, 2);
    expect(r?.criticalHeightM).toBe(0);
  });

  it('reports how much of it a pull uses', () => {
    const r = palmCapacity({ ...base, pullKn: 1.583 });
    expect(r?.utilisation).toBeCloseTo(0.5, 2);
    expect(r?.momentKnm).toBeCloseTo(7.915, 2);
    expect(r?.problems).toEqual([]);
    const over = palmCapacity({ ...base, pullKn: 4 });
    expect(over?.problems).toEqual(['over-capacity']);
  });

  it('loses strength to a hollow', () => {
    expect(ringModulus(100, 50) / ringModulus(100, 0)).toBeCloseTo(0.9375, 4);
    const r = palmCapacity({ ...base, hollowCm: 1000 / Math.PI / 20 });
    expect(r?.capacityKn).toBeCloseTo(3.166 * 0.9375, 2);
  });

  it('takes the downward pull through the lean', () => {
    // (H + V tan 10°) × 5 = 15.83 → H = 3.166 − 2 × 0.1763.
    const r = palmCapacity({ ...base, leanDeg: 10, downKn: 2 });
    expect(r?.capacityKn).toBeCloseTo(3.166 - 2 * Math.tan(Math.PI / 18), 2);
  });

  it('finds the weak section of a trunk that thins upwards', () => {
    const r = palmCapacity({
      ...base,
      circumferenceBaseCm: 120,
      circumferenceAttachCm: 40,
    });
    expect(r?.criticalHeightM).toBeGreaterThan(1);
    expect(r?.criticalHeightM).toBeLessThan(5);
    const uniform = palmCapacity({ ...base, circumferenceBaseCm: 120 });
    expect(r?.capacityKn).toBeLessThan(uniform?.capacityKn ?? 0);
  });

  it('counts the wind on the crown', () => {
    // Wind 1 kN at 8 m: at z = 0 it takes 8 kN·m of the 15.83.
    const r = palmCapacity({ ...base, palmHeightM: 8, windKn: 1 });
    expect(r?.capacityKn).toBeCloseTo((15.83 - 8) / 5, 1);
  });

  it('needs every strength and factor, and sane inputs', () => {
    expect(palmCapacity({ ...base, strengthMpa: Number.NaN })).toBeNull();
    expect(palmCapacity({ ...base, safetyFactor: 0 })).toBeNull();
    expect(palmCapacityInputProblems({ ...base, hollowCm: 40 })).toEqual([
      'hollow-too-big',
    ]);
    expect(palmCapacityInputProblems({ ...base, palmHeightM: 4 })).toEqual([
      'attach-above-palm',
    ]);
    expect(palmCapacity({ ...base, leanDeg: 40 })).toBeNull();
  });
});
