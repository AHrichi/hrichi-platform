import { addDays } from './dates';
import type { EquipmentCheck, EquipmentItem } from './equipment';
import type { InspectionPlan, InspectionRecord } from './inspections';
import { SAMPLE_IDS } from './sample';
import { parkDay } from './status';

/**
 * The demo park's gear and inspections. Every interval, retirement date
 * and inspector here is a DEMO PLACEHOLDER, not advice: the venue enters
 * its own from the makers' manuals, EN 15567 and its inspector.
 */
export interface SampleRegister {
  readonly equipment: readonly EquipmentItem[];
  readonly equipmentChecks: readonly EquipmentCheck[];
  readonly plans: readonly InspectionPlan[];
  readonly inspections: readonly InspectionRecord[];
}

export function sampleRegister(now: Date): SampleRegister {
  const today = parkDay(now);
  const daysAgo = (n: number) => addDays(today, -n);
  const at = (n: number) => `${daysAgo(n)}T08:00:00.000Z`;
  const item = (
    id: string,
    kind: EquipmentItem['kind'],
    label: string,
    activityId: string | null,
    checkEveryDays: number,
    retireOn: string | null = null,
    checkEveryRides: number | null = null,
  ): EquipmentItem => ({
    id,
    kind,
    label,
    activityId,
    checkEveryDays,
    checkEveryRides,
    retireOn,
    retired: false,
  });
  const check = (
    id: string,
    equipmentId: string,
    ago: number,
    passed: boolean,
    note?: string,
  ): EquipmentCheck => ({
    id,
    equipmentId,
    at: at(ago),
    by: 'demo-staff-1',
    passed,
    ...(note ? { note } : {}),
  });
  const zip = SAMPLE_IDS.zipline;
  return {
    equipment: [
      item('demo-eq-h01', 'harness', 'H-01', zip, 30, addDays(today, 900)),
      item('demo-eq-h02', 'harness', 'H-02', zip, 30, addDays(today, 700)),
      // Demo placeholder: the maker's manual gives the real ride limit.
      item('demo-eq-t01', 'trolley', 'T-01', zip, 7, null, 500),
      item('demo-eq-t02', 'trolley', 'T-02', zip, 7),
      item('demo-eq-l01', 'lanyard', 'L-01', zip, 30, daysAgo(1)),
      item('demo-eq-k01', 'helmet', 'K-01', null, 30),
      item('demo-eq-r01', 'rope', 'R-01', SAMPLE_IDS.climbing, 14),
      item('demo-eq-b01', 'bow', 'B-01', SAMPLE_IDS.archery, 30),
    ],
    equipmentChecks: [
      check('demo-ec-1', 'demo-eq-h01', 10, true),
      check('demo-ec-2', 'demo-eq-h02', 35, true),
      check('demo-ec-3', 'demo-eq-t01', 5, true),
      check('demo-ec-4', 'demo-eq-t02', 8, true),
      check('demo-ec-5', 'demo-eq-t02', 1, false, 'Wheel wobbles'),
      check('demo-ec-6', 'demo-eq-l01', 20, true),
      check('demo-ec-7', 'demo-eq-r01', 3, true),
      check('demo-ec-8', 'demo-eq-b01', 12, true),
    ],
    plans: [
      {
        id: 'demo-plan-operational',
        activityId: zip,
        kind: 'operational',
        title: {
          ar: 'الفحص التشغيلي للزيبلاين',
          fr: 'Inspection opérationnelle de la tyrolienne',
          en: 'Zipline operational inspection',
        },
        everyDays: 30,
        external: false,
        blocksOpening: false,
      },
      {
        id: 'demo-plan-periodic',
        activityId: zip,
        kind: 'periodic',
        title: {
          ar: 'الفحص السنوي للزيبلاين',
          fr: 'Inspection annuelle de la tyrolienne',
          en: 'Zipline yearly inspection',
        },
        everyDays: 365,
        external: true,
        blocksOpening: true,
      },
      {
        id: 'demo-plan-palm',
        activityId: zip,
        kind: 'arboreal',
        title: {
          ar: 'تقييم النخلة الحاملة للكابل',
          fr: 'Évaluation du palmier d’ancrage',
          en: 'Anchor palm assessment',
        },
        everyDays: 365,
        external: true,
        blocksOpening: true,
      },
      {
        id: 'demo-plan-climbing',
        activityId: SAMPLE_IDS.climbing,
        kind: 'periodic',
        title: {
          ar: 'الفحص السنوي لجدار التسلّق',
          fr: 'Inspection annuelle du mur d’escalade',
          en: 'Climbing wall yearly inspection',
        },
        everyDays: 365,
        external: true,
        blocksOpening: true,
      },
      {
        id: 'demo-plan-extinguishers',
        activityId: null,
        kind: 'other',
        title: {
          ar: 'فحص طفايات الحريق',
          fr: 'Contrôle des extincteurs',
          en: 'Fire extinguisher check',
        },
        everyDays: 365,
        external: true,
        blocksOpening: false,
      },
    ],
    inspections: [
      {
        id: 'demo-ins-1',
        planId: 'demo-plan-operational',
        doneOn: daysAgo(20),
        by: 'demo-staff-1',
        inspector: null,
        passed: true,
      },
      {
        id: 'demo-ins-2',
        planId: 'demo-plan-periodic',
        doneOn: daysAgo(100),
        by: 'demo-staff-1',
        inspector: 'Inspection body (demo)',
        passed: true,
        reportRef: 'DEMO-2026-014',
      },
      {
        id: 'demo-ins-3',
        planId: 'demo-plan-palm',
        doneOn: daysAgo(200),
        by: 'demo-staff-1',
        inspector: 'Arborist (demo)',
        passed: true,
      },
      {
        id: 'demo-ins-4',
        planId: 'demo-plan-climbing',
        doneOn: daysAgo(100),
        by: 'demo-staff-1',
        inspector: 'Inspection body (demo)',
        passed: true,
      },
    ],
  };
}
