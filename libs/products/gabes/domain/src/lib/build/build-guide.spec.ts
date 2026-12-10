import { blankPalm } from './site-plan';
import { buildEvent, foldBuild, type BuildEvent } from './events';
import { buildGuide, nextGuideStep, palmChecks } from './build-guide';
import type { CourseElement } from './models';

const at = '2026-12-10T10:00:00Z';
let n = 0;
const ev = (kind: BuildEvent['kind'], data: unknown): BuildEvent =>
  buildEvent(`e${++n}`, kind, at, null, data as never);

const zip = (extra: Partial<CourseElement> = {}): CourseElement => ({
  id: 'z1',
  code: 'Z-01',
  name: '',
  kind: 'zipline',
  stage: 'planned',
  palmIds: ['p1', 'p2'],
  at: null,
  plan: [],
  note: '',
  photoIds: [],
  ...extra,
});

const phone = { eyeSet: true, offline: true, located: false };

describe('build guide', () => {
  it('starts at the phone, then the walk', () => {
    const steps = buildGuide({
      state: foldBuild([]),
      palmStates: new Map(),
      shortItems: 0,
      draftGuides: 0,
      phone,
    });
    expect(steps.map((s) => s.id)).toEqual([
      'phone',
      'walk',
      'plan',
      'cables',
      'palms',
      'stock',
      'safety',
      'build',
    ]);
    expect(steps[0]).toMatchObject({ done: 2, total: 3, complete: false });
    expect(nextGuideStep(steps)).toBe('phone');
  });

  it('counts the walk, the plan, the cables and the palms to check', () => {
    const p1 = {
      ...blankPalm('p1', 'P-01', { at: { x: 0, y: 0 } }),
      circumferenceBaseCm: 150,
    };
    const p2 = blankPalm('p2', 'P-02', { at: { x: 30, y: 0 } });
    const state = foldBuild([
      ev('palm.saved', p1),
      ev('palm.saved', p2),
      ev('element.saved', zip()),
      ev('load.saved', {
        id: 'l1',
        palmId: 'p1',
        elementId: 'z1',
        forceKn: 5,
        towardDeg: 90,
        belowHorizontalDeg: 5,
        heightM: 8,
        calcId: null,
        at,
      }),
      ev('calc.saved', {
        id: 'c1',
        calculator: 'palm',
        elementId: null,
        title: 'Palm trunk',
        inputs: { palmId: 'p1' },
        results: { capacityKn: 9 },
        at,
      }),
    ]);
    const steps = buildGuide({
      state,
      palmStates: new Map([
        ['p1', 'not-verified'],
        ['p2', 'not-verified'],
      ]),
      shortItems: 0,
      draftGuides: 0,
      phone: { ...phone, located: true },
    });
    const by = Object.fromEntries(steps.map((s) => [s.id, s]));
    expect(by['walk']).toMatchObject({ done: 1, total: 2 });
    expect(by['plan']).toMatchObject({ done: 1, total: 1, complete: true });
    expect(by['cables']).toMatchObject({ done: 1, total: 1, complete: true });
    expect(by['palms']).toMatchObject({ done: 0, total: 2 });
    expect(by['stock'].complete).toBe(true);
    expect(nextGuideStep(steps)).toBe('walk');
    expect(palmChecks(state, 'p1', 'not-verified')).toEqual({
      estimate: true,
      pullTest: false,
      signed: false,
    });
  });
});
