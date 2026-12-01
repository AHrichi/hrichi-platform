import { addDays, daysBetween, isDate } from './dates';
import {
  equipmentProblems,
  equipmentStatus,
  type EquipmentCheck,
  type EquipmentItem,
} from './equipment';
import {
  blocks,
  inspectionStatus,
  type InspectionPlan,
  type InspectionRecord,
  planProblems,
  planDraftOf,
} from './inspections';
import type { Activity } from './models';
import { sampleRegister } from './sample-register';
import { activityStatus } from './status';

const TODAY = '2026-12-01';

describe('dates', () => {
  it('know real days and count between them', () => {
    expect(isDate('2026-02-28')).toBe(true);
    expect(isDate('2026-02-30')).toBe(false);
    expect(isDate('1/12/2026')).toBe(false);
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(daysBetween('2026-12-01', '2026-12-15')).toBe(14);
  });
});

describe('equipmentStatus', () => {
  const harness: EquipmentItem = {
    id: 'h1',
    kind: 'harness',
    label: 'H-01',
    activityId: null,
    checkEveryDays: 30,
    checkEveryRides: null,
    retireOn: null,
    retired: false,
  };
  const check = (day: string, passed: boolean, id = day): EquipmentCheck => ({
    id,
    equipmentId: 'h1',
    at: `${day}T08:00:00.000Z`,
    by: 's1',
    passed,
  });

  it('is due when never checked (fail-safe)', () => {
    expect(equipmentStatus(harness, [], TODAY)).toMatchObject({
      state: 'check-due',
      nextCheckOn: null,
    });
  });

  it('is ok until the day its next check falls due', () => {
    const checks = [check('2026-11-10', true)];
    expect(equipmentStatus(harness, checks, TODAY)).toMatchObject({
      state: 'ok',
      nextCheckOn: '2026-12-10',
    });
    expect(equipmentStatus(harness, checks, '2026-12-10').state).toBe(
      'check-due',
    );
  });

  it('stays out of use after a failed check, until one passes', () => {
    const failed = [check('2026-11-10', true), check('2026-11-30', false)];
    expect(equipmentStatus(harness, failed, TODAY).state).toBe('failed');
    expect(
      equipmentStatus(harness, [...failed, check('2026-12-01', true)], TODAY)
        .state,
    ).toBe('ok');
  });

  it('keeps the failure when two checks share a time', () => {
    const same = [
      check('2026-11-30', true, 'a'),
      check('2026-11-30', false, 'b'),
    ];
    expect(equipmentStatus(harness, same, TODAY).state).toBe('failed');
  });

  it('is out of use after its retirement day, or once retired', () => {
    const checks = [check('2026-11-30', true)];
    expect(
      equipmentStatus({ ...harness, retireOn: '2026-12-01' }, checks, TODAY)
        .state,
    ).toBe('ok');
    expect(
      equipmentStatus({ ...harness, retireOn: '2026-11-30' }, checks, TODAY)
        .state,
    ).toBe('expired');
    expect(
      equipmentStatus({ ...harness, retired: true }, checks, TODAY).state,
    ).toBe('retired');
  });
});

describe('equipmentProblems', () => {
  const draft = {
    id: null,
    kind: 'harness' as const,
    label: 'H-07',
    activityId: null,
    checkEveryDays: '30',
    checkEveryRides: '',
    retireOn: '',
  };
  it('needs a tag, a sane interval and a real date', () => {
    expect(equipmentProblems(draft)).toEqual([]);
    expect(equipmentProblems({ ...draft, label: ' ' })).toEqual([
      'missing-label',
    ]);
    expect(equipmentProblems({ ...draft, checkEveryDays: '0' })).toEqual([
      'bad-interval',
    ]);
    expect(equipmentProblems({ ...draft, checkEveryDays: 'abc' })).toEqual([
      'bad-interval',
    ]);
    expect(equipmentProblems({ ...draft, retireOn: '2026-13-01' })).toEqual([
      'bad-retire-date',
    ]);
  });
});

describe('inspectionStatus', () => {
  const plan: InspectionPlan = {
    id: 'p1',
    activityId: 'zip',
    kind: 'periodic',
    title: { ar: 'سنوي', fr: 'Annuelle', en: 'Yearly' },
    everyDays: 365,
    external: true,
    blocksOpening: true,
  };
  const rec = (
    doneOn: string,
    passed: boolean,
    id = doneOn,
  ): InspectionRecord => ({
    id,
    planId: 'p1',
    doneOn,
    by: 's1',
    inspector: 'Body',
    passed,
  });

  it('is never done, then ok, then due soon, then overdue', () => {
    expect(inspectionStatus(plan, [], TODAY).state).toBe('never-done');
    expect(
      inspectionStatus(plan, [rec('2026-06-01', true)], TODAY),
    ).toMatchObject({
      state: 'ok',
      nextDueOn: '2027-06-01',
    });
    expect(inspectionStatus(plan, [rec('2025-12-14', true)], TODAY).state).toBe(
      'due-soon',
    );
    expect(inspectionStatus(plan, [rec('2025-11-30', true)], TODAY).state).toBe(
      'overdue',
    );
  });

  it('is failed until a later one passes; same day, the failure wins', () => {
    expect(
      inspectionStatus(plan, [rec('2026-11-01', false)], TODAY).state,
    ).toBe('failed');
    expect(
      inspectionStatus(
        plan,
        [rec('2026-11-01', false), rec('2026-11-20', true)],
        TODAY,
      ).state,
    ).toBe('ok');
    expect(
      inspectionStatus(
        plan,
        [rec('2026-11-20', true, 'a'), rec('2026-11-20', false, 'b')],
        TODAY,
      ).state,
    ).toBe('failed');
  });

  it('blocks opening only when set to, and only when not up to date', () => {
    expect(blocks(plan, 'overdue')).toBe(true);
    expect(blocks(plan, 'never-done')).toBe(true);
    expect(blocks(plan, 'due-soon')).toBe(false);
    expect(blocks({ ...plan, blocksOpening: false }, 'overdue')).toBe(false);
  });

  it('closes its activity on the board', () => {
    const zipline: Activity = {
      id: 'zip',
      kind: 'zipline',
      name: { ar: 'زيبلاين', fr: 'Tyrolienne', en: 'Zipline' },
      requiredCrew: [],
      windSensitive: false,
      windLimitKmh: null,
    };
    const base = {
      activity: zipline,
      checks: [
        {
          id: 'c',
          activityId: 'zip',
          kind: 'opening' as const,
          passed: true,
          at: '2026-12-01T07:00:00Z',
          by: 's1',
        },
      ],
      duties: [],
      qualifications: [],
      wind: [],
      now: new Date('2026-12-01T09:00:00Z'),
      windMaxAgeMinutes: 60,
    };
    expect(activityStatus(base).state).toBe('open');
    expect(
      activityStatus({ ...base, inspections: [{ plan, state: 'overdue' }] }),
    ).toMatchObject({
      state: 'closed',
      reasons: [{ code: 'inspection-due', planId: 'p1', state: 'overdue' }],
    });
    expect(
      activityStatus({
        ...base,
        inspections: [
          { plan: { ...plan, activityId: 'other' }, state: 'overdue' },
        ],
      }).state,
    ).toBe('open');
  });
});

describe('planProblems', () => {
  it('needs a title in every language and 1 day to 3 years', () => {
    const draft = {
      ...planDraftOf(null),
      title: { ar: 'أ', fr: 'A', en: 'A' },
      everyDays: '365',
    };
    expect(planProblems(draft)).toEqual([]);
    expect(planProblems({ ...draft, everyDays: '0' })).toEqual([
      'bad-interval',
    ]);
    expect(planProblems({ ...draft, everyDays: '2000' })).toEqual([
      'bad-interval',
    ]);
    expect(
      planProblems({ ...draft, title: { ar: '', fr: 'A', en: 'A' } }),
    ).toEqual(['missing-title']);
  });
});

describe('the sample register', () => {
  const now = new Date('2026-12-01T10:00:00Z');
  const r = sampleRegister(now);
  const state = (id: string) => {
    const item = r.equipment.find((e) => e.id === id) as EquipmentItem;
    return equipmentStatus(item, r.equipmentChecks, TODAY).state;
  };

  it('shows each equipment state', () => {
    expect(state('demo-eq-h01')).toBe('ok');
    expect(state('demo-eq-h02')).toBe('check-due');
    expect(state('demo-eq-t02')).toBe('failed');
    expect(state('demo-eq-l01')).toBe('expired');
    expect(state('demo-eq-k01')).toBe('check-due');
  });

  it('keeps every blocking inspection up to date, so the demo board opens', () => {
    for (const plan of r.plans) {
      const s = inspectionStatus(plan, r.inspections, TODAY).state;
      expect(blocks(plan, s), plan.id).toBe(false);
    }
    const op = r.plans.find(
      (p) => p.id === 'demo-plan-operational',
    ) as InspectionPlan;
    expect(inspectionStatus(op, r.inspections, TODAY).state).toBe('due-soon');
  });
});
