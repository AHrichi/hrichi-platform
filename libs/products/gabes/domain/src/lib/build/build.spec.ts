import { readSuggestions } from './advice';
import { calculateCable, cableInputProblems, type CableInputs } from './cable';
import {
  beam,
  clipPositions,
  concrete,
  convert,
  cutList,
  filletWeld,
  groundAnchor,
  type GroundAnchorInputs,
} from './calculators';
import {
  equipmentDraftForHandover,
  handoverBlockers,
  nextStage,
} from './elements';
import { buildEvent, foldBuild, isBuildEvent } from './events';
import { GUIDES, PERMIT_CHECKS, permitReady } from './guides';
import { finderMatches, fold, NO_ANSWERS, searchLibrary } from './library';
import {
  bearingDeg,
  compassPoint,
  distanceM,
  flipCalibration,
  headingOf,
  heightFromAngles,
  distanceFromEyeHeight,
  leanFromVertical,
  levelAngles,
  upVector,
} from './measure';
import type {
  CourseElement,
  Movement,
  Palm,
  PalmLoad,
  SignOff,
} from './models';
import {
  angleBetween,
  currentSignOff,
  fitPullTest,
  palmFlags,
  palmPull,
  palmStatus,
  parsePullSteps,
} from './palms';
import { STARTER_LIBRARY } from './starter-library';
import {
  billOfMaterials,
  movementProblems,
  reelLeft,
  shoppingList,
  stockLevels,
  totalOf,
} from './stock';
import { stepVerdict, taskDays, limitsFromDraft } from './build-weather';

const move = (
  m: Partial<Movement> & Pick<Movement, 'id' | 'kind' | 'quantity'>,
): Movement => ({
  itemId: 'lib-plank',
  storeId: 's1',
  toStoreId: null,
  elementId: null,
  batchId: null,
  at: `2026-12-01T08:00:0${m.id.length % 10}Z`,
  note: '',
  photoIds: [],
  ...m,
});

describe('the event log', () => {
  it('starts with the starter library and keeps the latest save', () => {
    const empty = foldBuild([]);
    expect(empty.items.size).toBe(STARTER_LIBRARY.length);
    const store = { id: 's1', name: 'Container', archived: false };
    const state = foldBuild([
      buildEvent('e2', 'store.saved', '2026-12-02T00:00:00Z', null, {
        ...store,
        name: 'Shed',
      }),
      buildEvent('e1', 'store.saved', '2026-12-01T00:00:00Z', null, store),
      buildEvent('e1', 'store.saved', '2026-12-01T00:00:00Z', null, store),
    ]);
    expect(state.stores.get('s1')?.name).toBe('Shed');
  });

  it('rejects what is not an event', () => {
    expect(
      isBuildEvent({
        id: 'x',
        kind: 'nope',
        at: '2026-12-01',
        by: null,
        data: {},
      }),
    ).toBe(false);
    expect(isBuildEvent(null)).toBe(false);
  });
});

describe('the library', () => {
  it('folds accents and Arabic vowels', () => {
    expect(fold('  Câble ')).toBe('cable');
    expect(fold('أَ')).toBe(fold('ا'));
  });

  it('finds items by any language and by answers', () => {
    expect(
      searchLibrary(STARTER_LIBRARY, 'shackle').map((i) => i.id),
    ).toContain('lib-bow-shackle');
    expect(searchLibrary(STARTER_LIBRARY, '').length).toBe(
      STARTER_LIBRARY.length,
    );
    const shackles = finderMatches(STARTER_LIBRARY, {
      ...NO_ANSWERS,
      shape: 'shackle',
    });
    expect(shackles.every((i) => i.shape === 'shackle')).toBe(true);
  });

  it('gives every guide an item points to', () => {
    const ids = new Set(GUIDES.map((g) => g.id));
    for (const item of STARTER_LIBRARY) {
      for (const g of item.guideIds) expect(ids.has(g)).toBe(true);
    }
  });
});

describe('stock', () => {
  const ms = [
    move({ id: 'a', kind: 'received', quantity: 10 }),
    move({ id: 'b', kind: 'issued', quantity: 3, elementId: 'el1' }),
    move({ id: 'c', kind: 'moved', quantity: 2, toStoreId: 's2' }),
    move({ id: 'dd', kind: 'returned', quantity: 1, elementId: 'el1' }),
  ];

  it('adds up movements per store', () => {
    const levels = stockLevels(ms);
    expect(levels.get('lib-plank')?.get('s1')).toBe(6);
    expect(levels.get('lib-plank')?.get('s2')).toBe(2);
    expect(totalOf(levels, 'lib-plank')).toBe(8);
  });

  it('sets the level on a count', () => {
    const levels = stockLevels([
      ...ms,
      move({ id: 'eeeeeeeee', kind: 'counted', quantity: 4 }),
    ]);
    expect(levels.get('lib-plank')?.get('s1')).toBe(4);
  });

  it('lists what is under the minimum', () => {
    const found = STARTER_LIBRARY.find((i) => i.id === 'lib-plank');
    if (!found) throw new Error('no plank in the starter library');
    const plank = { ...found, minStock: 20 };
    const list = shoppingList([plank], stockLevels(ms));
    expect(list[0]?.short).toBe(12);
  });

  it('compares the plan with what went in', () => {
    const el: CourseElement = {
      id: 'el1',
      code: 'P1',
      name: '',
      kind: 'platform',
      stage: 'built',
      palmIds: [],
      plan: [{ itemId: 'lib-plank', quantity: 5 }],
      note: '',
      photoIds: [],
    };
    expect(billOfMaterials(el, ms)).toEqual([
      { itemId: 'lib-plank', planned: 5, used: 2, toGo: 3 },
    ]);
  });

  it('follows what is left on a reel', () => {
    const batch = {
      id: 'b1',
      itemId: 'lib-wire-rope-6x19',
      code: 'R1',
      supplier: '',
      receivedOn: '2026-12-01',
      certificate: '',
      certificatePhotoIds: [],
      startLengthM: 200,
      note: '',
    };
    expect(
      reelLeft(batch, [
        move({ id: 'x', kind: 'issued', quantity: 35.5, batchId: 'b1' }),
      ]),
    ).toBe(164.5);
  });

  it('asks for the reel when cutting cable', () => {
    const reel = STARTER_LIBRARY.find((i) => i.id === 'lib-wire-rope-6x19');
    const d = {
      itemId: 'lib-wire-rope-6x19',
      kind: 'issued' as const,
      quantity: '12',
      storeId: 's1',
      toStoreId: '',
      elementId: 'el1',
      batchId: '',
      note: '',
    };
    expect(movementProblems(d, reel)).toEqual(['missing-batch']);
    expect(movementProblems({ ...d, quantity: '0' }, reel)).toContain(
      'bad-quantity',
    );
  });
});

describe('palms', () => {
  const load = (towardDeg: number, forceKn = 10): PalmLoad => ({
    id: `l${towardDeg}`,
    palmId: 'p1',
    elementId: `e${towardDeg}`,
    forceKn,
    towardDeg,
    belowHorizontalDeg: 0,
    heightM: 5,
    calcId: null,
    at: '2026-12-01T00:00:00Z',
  });

  it('adds pulls as vectors', () => {
    const opposite = palmPull([load(0), load(180)]);
    expect(opposite.horizontalKn).toBeCloseTo(0, 6);
    expect(opposite.towardDeg).toBeNull();
    const square = palmPull([load(0), load(90)]);
    expect(square.horizontalKn).toBeCloseTo(Math.SQRT2 * 10, 6);
    expect(square.towardDeg).toBeCloseTo(45, 6);
    expect(square.baseMomentKnm).toBeCloseTo(Math.SQRT2 * 50, 6);
  });

  it('flags a pull the way the trunk leans', () => {
    const palm: Palm = {
      id: 'p1',
      code: 'N1',
      species: '',
      heightM: 12,
      circumferenceBaseCm: 150,
      circumferenceAttachCm: 120,
      attachHeightM: 5,
      leanDeg: 4,
      leanTowardDeg: 10,
      crown: 'healthy',
      defects: [],
      irrigationNear: false,
      diggingNear: false,
      soil: '',
      lat: null,
      lon: null,
      note: '',
      photoIds: ['ph'],
    };
    const flags = palmFlags({
      palm,
      pull: palmPull([load(20)]),
      elements: 1,
      pullTests: 1,
    });
    expect(flags).toEqual(['pull-with-lean']);
    expect(angleBetween(350, 10)).toBe(20);
  });

  it('keeps a palm closed until a standing sign-off covers the pull', () => {
    const pull = palmPull([load(0, 12)]);
    expect(palmStatus(null, pull, '2026-12-10').state).toBe('not-verified');
    const s: SignOff = {
      id: 's',
      palmId: 'p1',
      name: 'A',
      qualification: 'Arborist',
      on: '2026-12-01',
      acceptedLoadKn: 15,
      nextAssessmentOn: '2027-06-01',
      note: '',
      withdrawn: false,
    };
    expect(palmStatus(s, pull, '2026-12-10').state).toBe('signed');
    expect(palmStatus(s, palmPull([load(0, 20)]), '2026-12-10').state).toBe(
      'over-accepted',
    );
    expect(palmStatus(s, pull, '2027-07-01').state).toBe('assessment-due');
    const withdrawn = { ...s, id: 't', on: '2026-12-05', withdrawn: true };
    expect(currentSignOff([s, withdrawn], 'p1')).toBeNull();
  });

  it('fits a pull test', () => {
    const steps = parsePullSteps('0 0\n2 0,1\n4 0.2\n');
    expect(steps).toHaveLength(3);
    const fit = fitPullTest(steps ?? []);
    expect(fit?.slope).toBeCloseTo(0.05, 9);
    expect(fit?.r2).toBeCloseTo(1, 9);
    expect(parsePullSteps('2 x')).toBeNull();
  });
});

describe('the cable calculator', () => {
  const inputs: CableInputs = {
    spanM: 80,
    highM: 8,
    dropM: 6,
    groundDropM: 0,
    cableKgPerM: 5.9 / 9.80665,
    eaKn: 0,
    riderKg: 120,
    dynamicFactor: 1,
    sagM: 1.6,
    hangM: 1,
    mblKn: 100,
    requiredFactor: 3,
    bearingDeg: 90,
  };

  it('accepts sound inputs and finds the worked example’s order of tension', () => {
    expect(cableInputProblems(inputs)).toEqual([]);
    const r = calculateCable(inputs);
    expect(r.largestKn).toBeGreaterThan(15);
    expect(r.largestKn).toBeLessThan(25);
    expect(r.high.towardDeg).toBe(90);
    expect(r.low.towardDeg).toBe(270);
    expect(r.factorAchieved).toBeCloseTo(100 / r.largestKn, 9);
  });

  it('reports a factor below the required one', () => {
    expect(calculateCable({ ...inputs, mblKn: 30 }).problems).toContain(
      'below-required-factor',
    );
    expect(cableInputProblems({ ...inputs, sagM: 50 })).toContain('bad-sag');
  });
});

describe('calculators', () => {
  it('lays out clips evenly', () => {
    // Centres: half a saddle in at the thimble; 1.5 saddles from the tail.
    expect(clipPositions({ turnBackMm: 400, clips: 3, saddleMm: 40 })).toEqual([
      20, 180, 340,
    ]);
    expect(
      clipPositions({ turnBackMm: 400, clips: 1, saddleMm: 40 }),
    ).toBeNull();
  });

  it('checks a simple beam', () => {
    const r = beam({
      spanM: 2,
      widthMm: 50,
      depthMm: 150,
      spacingM: 0.5,
      areaLoadKnM2: 4,
      pointKn: 0,
      allowableMpa: 10,
      eMpa: 10000,
      deflectionRatio: 300,
    });
    // M = qL²/8 = 2·4/8 = 1 kN·m; W = 50·150²/6 = 187 500 mm³.
    expect(r?.momentKnm).toBeCloseTo(1, 9);
    expect(r?.stressMpa).toBeCloseTo(5.333, 3);
    // V = qL/2 = 2 kN; τ = 1.5·2000/(50·150) = 0.4 N/mm².
    expect(r?.shearMpa).toBeCloseTo(0.4, 9);
    expect(r?.shearShare).toBeNull();
  });

  it('fails a beam on shear when an allowable shear is given', () => {
    const r = beam({
      spanM: 0.5,
      widthMm: 45,
      depthMm: 95,
      spacingM: 1,
      areaLoadKnM2: 0,
      pointKn: 12,
      allowableMpa: 100,
      eMpa: 11000,
      deflectionRatio: 300,
      allowableShearMpa: 1.5,
    });
    // V = 6 kN; τ = 1.5·6000/(45·95) = 2.105 N/mm².
    expect(r?.shearMpa).toBeCloseTo(2.105, 3);
    expect(r?.shearShare).toBeGreaterThan(1);
    expect(r?.ok).toBe(false);
  });

  it('gives a fillet weld’s resistance', () => {
    const r = filletWeld({
      legMm: 6,
      lengthMm: 100,
      fuMpa: 360,
      betaW: 0.8,
      gammaM2: 1.25,
    });
    expect(r?.throatMm).toBeCloseTo(4.243, 3);
    expect(r?.resistanceKn).toBeCloseTo((4.2426 * 100 * 207.85) / 1000, 1);
    expect(r?.problems).toEqual([]);
  });

  it('flags a weld too thin or too short to count (EN 1993-1-8 §4.5)', () => {
    const base = { fuMpa: 360, betaW: 0.8, gammaM2: 1.25 };
    expect(filletWeld({ ...base, legMm: 4, lengthMm: 100 })?.problems).toEqual([
      'thin-throat',
    ]);
    // a = 7.07 mm: at least 6a = 42.4 mm.
    const short = filletWeld({ ...base, legMm: 10, lengthMm: 40 });
    expect(short?.minLengthMm).toBeCloseTo(42.43, 2);
    expect(short?.problems).toEqual(['too-short']);
  });

  it('sizes concrete', () => {
    const r = concrete({
      shape: 'square',
      count: 1,
      sizeM: 1,
      depthM: 1,
      cement: 1,
      sand: 2,
      gravel: 3,
      waterCementRatio: 0.5,
      bagKg: 50,
      extraPercent: 0,
    });
    expect(r?.cementKg).toBeCloseTo((1.54 / 6) * 1440, 6);
    expect(r?.bags).toBe(8);
  });

  it('plans cuts', () => {
    const plan = cutList(4000, 3, [
      { lengthMm: 1900, count: 4, label: 'a' },
      { lengthMm: 5000, count: 1, label: 'b' },
    ]);
    expect(plan?.bars).toHaveLength(2);
    expect(plan?.tooLong).toHaveLength(1);
    // 4000 − 1900 − 3 − 1900 = 197 left; freeing it takes one more cut.
    expect(plan?.bars[0]?.offcutMm).toBe(194);
  });

  it('converts units of one kind only', () => {
    expect(convert(1, 'kN', 'kgf')).toBeCloseTo(101.97, 2);
    expect(convert(1, 'kN', 'm')).toBeNull();
  });
});

describe('measuring', () => {
  it('reads a flat phone as level and an upright one as plumb', () => {
    expect(levelAngles(upVector(0, 0)).along).toBeCloseTo(0, 9);
    expect(leanFromVertical(upVector(90, 0))).toBeCloseTo(0, 6);
    expect(leanFromVertical(upVector(85, 0))).toBeCloseTo(5, 6);
  });

  it('cancels the sensor error with a flip', () => {
    expect(flipCalibration(1.5, -0.5)).toEqual({ offset: 0.5, angle: 1 });
  });

  it('finds a height from two angles', () => {
    const r = heightFromAngles({
      distanceM: 10,
      topDeg: 45,
      footDeg: -10,
      angleErrorDeg: 0,
      distanceErrorM: 0,
    });
    expect(r?.heightM).toBeCloseTo(
      10 * (1 + Math.tan((10 * Math.PI) / 180)),
      9,
    );
  });

  it('finds the distance from the eye height, without a tape', () => {
    const r = distanceFromEyeHeight(1.6, -45, 0);
    expect(r?.distanceM).toBeCloseTo(1.6, 9);
    expect(r?.errorM).toBe(0);
    // Too near the horizon to trust, and looking up gives nothing.
    expect(distanceFromEyeHeight(1.6, -2, 1)).toBeNull();
    expect(distanceFromEyeHeight(1.6, 10, 1)).toBeNull();
    // The error grows as the angle gets shallower.
    const steep = distanceFromEyeHeight(1.6, -30, 1);
    const shallow = distanceFromEyeHeight(1.6, -6, 1);
    expect((shallow?.errorM ?? 0) > (steep?.errorM ?? 0)).toBe(true);
  });

  it('reads compass headings', () => {
    expect(
      headingOf({ webkitCompassHeading: 370, alpha: null, absolute: false }),
    ).toBe(10);
    expect(headingOf({ alpha: 90, absolute: true })).toBe(270);
    expect(headingOf({ alpha: 90, absolute: false })).toBeNull();
    expect(compassPoint(350)).toBe('N');
    expect(compassPoint(134)).toBe('SE');
  });

  it('measures on the ground', () => {
    const a = { lat: 33.88, lon: 10.1 };
    const b = { lat: 33.881, lon: 10.1 };
    expect(distanceM(a, b)).toBeCloseTo(111.2, 0);
    expect(bearingDeg(a, b)).toBeCloseTo(0, 6);
  });
});

describe('build weather', () => {
  const limits = {
    task: 'welding' as const,
    maxWindKmh: 30,
    maxRainMm: 0.5,
    minTempC: null,
    maxTempC: 40,
    source: 'owner',
  };
  const point = {
    at: '2026-12-10T10:00:00Z',
    hours: 1 as const,
    temperatureC: 20,
    windKmh: 10,
    gustKmh: null,
    fromDegrees: 0,
    rainMm: 0,
    symbol: null,
  };

  it('says ok, near or off against the owner’s limits', () => {
    expect(stepVerdict(point, limits).state).toBe('ok');
    expect(stepVerdict({ ...point, windKmh: 25 }, limits)).toEqual({
      state: 'near',
      reasons: ['wind'],
    });
    expect(stepVerdict({ ...point, rainMm: 2 }, limits).reasons).toEqual([
      'rain',
    ]);
    expect(stepVerdict(point, undefined).state).toBe('no-limits');
  });

  it('groups by park day', () => {
    const days = taskDays(
      [point, { ...point, at: '2026-12-11T10:00:00Z', windKmh: 50 }],
      limits,
      new Date('2026-12-10T09:00:00Z'),
    );
    expect(days.map((d) => d.worst)).toEqual(['ok', 'off']);
  });

  it('needs a source for any limit', () => {
    const r = limitsFromDraft({
      task: 'height',
      maxWindKmh: '30',
      maxRainMm: '',
      minTempC: '',
      maxTempC: '',
      source: ' ',
    });
    expect(r.problems).toEqual(['missing-source']);
  });
});

describe('advice and handover', () => {
  it('keeps only known options and always asks for an assessment', () => {
    const s = readSuggestions(
      'add-backstay: spreads the pull\nmagic: no\n- steel-post: avoids the palm',
      {
        subject: 'palm',
        heightM: 10,
        attachHeightM: 5,
        leanDeg: 2,
        horizontalKn: 10,
        baseMomentKnm: 50,
        elements: 1,
        state: 'not-verified',
        flags: [],
      },
    );
    expect(s.map((x) => x.option)).toEqual([
      'add-backstay',
      'steel-post',
      'arborist-assessment',
    ]);
  });

  it('hands over only a checked element on signed palms', () => {
    const el: CourseElement = {
      id: 'el1',
      code: 'P1',
      name: '',
      kind: 'platform',
      stage: 'built',
      palmIds: ['p1'],
      plan: [],
      note: '',
      photoIds: [],
    };
    expect(handoverBlockers(el, new Map(), [])).toEqual([
      'not-checked',
      'palms-not-signed',
    ]);
    expect(
      handoverBlockers(
        { ...el, stage: 'checked' },
        new Map([['p1', 'signed']]),
        [],
      ),
    ).toEqual([]);
    expect(nextStage('checked')).toBeNull();
    expect(equipmentDraftForHandover(el).label).toBe('P1');
  });

  it('issues a permit only with every check ticked', () => {
    const all = PERMIT_CHECKS.height.map((c) => c.id);
    expect(permitReady('height', all)).toBe(true);
    expect(permitReady('height', all.slice(1))).toBe(false);
  });
});

describe('ground anchor', () => {
  const base = {
    forceKn: 20,
    angleDeg: 30,
    lengthM: 1.5,
    widthM: 1,
    heightM: 1,
    coverM: 0,
    concreteKnM3: 24,
    soilKnM3: 0,
    friction: 0.5,
    factor: 1.5,
  };

  /** The result, failing the test if there is none. */
  const anchor = (i: GroundAnchorInputs) => {
    const r = groundAnchor(i);
    if (!r) throw new Error('no result');
    return r;
  };

  it('splits the pull into lift and drag, and weighs the block', () => {
    const r = anchor(base);
    expect(r.upliftKn).toBeCloseTo(10, 6);
    expect(r.slideKn).toBeCloseTo(17.32, 2);
    expect(r.blockKn).toBeCloseTo(36, 6);
    expect(r.upliftFactor).toBeCloseTo(3.6, 6);
    // μ (W − Fv) / Fh = 0.5 × 26 / 17.32
    expect(r.slideFactor).toBeCloseTo(0.75, 2);
    expect(r.ok).toBe(false);
    // Sliding decides: Fv + 1.5 Fh / μ = 10 + 51.96
    expect(r.neededKn).toBeCloseTo(61.96, 1);
    expect(r.neededM3).toBeCloseTo(2.58, 2);
  });

  it('counts the soil over a buried block, and needs its weight', () => {
    const r = anchor({ ...base, coverM: 0.5, soilKnM3: 18 });
    expect(r.soilKn).toBeCloseTo(13.5, 6);
    expect(r.weightKn).toBeCloseTo(49.5, 6);
    expect(groundAnchor({ ...base, coverM: 0.5 })).toBeNull();
  });

  it('has no drag on a straight pull up, and refuses what can’t be', () => {
    const up = anchor({ ...base, angleDeg: 90 });
    expect(up.slideFactor).toBeNull();
    expect(up.upliftFactor).toBeCloseTo(1.8, 6);
    expect(up.ok).toBe(true);
    expect(groundAnchor({ ...base, angleDeg: 95 })).toBeNull();
    expect(groundAnchor({ ...base, factor: 0.9 })).toBeNull();
    expect(groundAnchor({ ...base, friction: 0 })).toBeNull();
  });
});
