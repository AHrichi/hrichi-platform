import {
  cableState,
  fitLength,
  midSpanTension,
  preTension,
  speedUpperBound,
  sweep,
  type ZiplineLine,
} from './zipline';

// The worked example of the review (§4), and the numbers that
// docs/gabes-adventure/zipline_check.py prints for it.
const STIFF: ZiplineLine = {
  spanM: 80,
  highM: 8,
  dropM: 6,
  cableNPerM: 5.9,
  eaN: Infinity,
};
const ELASTIC: ZiplineLine = { ...STIFF, eaN: 6.5e6 };
const MASS = 120;
const SAG = 1.6;

const kN = (n: number) => n / 1000;

describe('the mid-span shortcut', () => {
  it('gives 17.66 kN for the worked example', () => {
    expect(kN(midSpanTension(STIFF, MASS, SAG))).toBeCloseTo(17.665, 2);
  });

  it('gives 10.85 m/s as the frictionless speed over 6 m', () => {
    expect(speedUpperBound(6)).toBeCloseTo(10.85, 2);
  });
});

describe('the two-segment model', () => {
  it('agrees with the shortcut at mid-span, and finds the tower tension', () => {
    const length = fitLength(STIFF, MASS, SAG);
    const mid = cableState(STIFF, length, { xM: 40, massKg: MASS });
    expect(mid.depthM).toBeCloseTo(SAG, 3);
    expect(kN(mid.horizontalN)).toBeCloseTo(17.66, 2);
    expect(kN(mid.atTowerN)).toBeCloseTo(17.8, 1);
  });

  it('puts the worst case at mid-span on this line', () => {
    const length = fitLength(STIFF, MASS, SAG);
    const states = sweep(STIFF, length, MASS);
    const worst = states.reduce((a, b) => (b.atTowerN > a.atTowerN ? b : a));
    expect(worst.xM).toBe(40);
  });

  it('shows that one loaded sag means very different pre-tensions', () => {
    const stiff = preTension(STIFF, fitLength(STIFF, MASS, SAG));
    const elastic = preTension(ELASTIC, fitLength(ELASTIC, MASS, SAG));
    expect(kN(stiff)).toBeCloseTo(3.39, 1);
    expect(kN(elastic)).toBeCloseTo(12.88, 1);
  });

  it('dips below the palm attachment near the end', () => {
    const length = fitLength(STIFF, MASS, SAG);
    const end = cableState(STIFF, length, { xM: 76, massKg: MASS });
    expect(end.riderHeightM).toBeLessThan(STIFF.highM - STIFF.dropM);
    expect(end.riderHeightM).toBeCloseTo(1.65, 1);
  });

  it('keeps an elastic line tighter with the rider near an end', () => {
    const length = fitLength(ELASTIC, MASS, SAG);
    const near = cableState(ELASTIC, length, { xM: 8, massKg: MASS });
    expect(kN(near.atTowerN)).toBeCloseTo(15.37, 1);
  });
});
