import { addDays } from './dates';
import type { Qualification } from './qualifications';
import { parkDay } from './status';
import type {
  Activity,
  CheckEvent,
  ChecklistItem,
  ChecklistKind,
  Duty,
  Localized,
  Staff,
  WindReading,
} from './models';

/**
 * A made-up day at a made-up park, for the demo build (ADR-0034: the demo
 * comes first). No real person, venue or reading.
 *
 * Only the zipline's crew is the owner's rule (features.md §7). The other
 * crews and EVERY wind limit are demo placeholders, not advice: the venue
 * sets the real ones in the admin panel with its inspector.
 */
export interface SampleDay {
  readonly activities: readonly Activity[];
  readonly staff: readonly Staff[];
  readonly duties: readonly Duty[];
  readonly checks: readonly CheckEvent[];
  readonly wind: readonly WindReading[];
  /** How old a wind reading may be before it counts as missing. */
  readonly windMaxAgeMinutes: number;
  readonly checklists: readonly ChecklistItem[];
  /** Every certificate on record, expired and withdrawn ones too. */
  readonly qualifications: readonly Qualification[];
}

export const SAMPLE_IDS = {
  zipline: 'demo-zipline',
  climbing: 'demo-climbing',
  archery: 'demo-archery',
  miniGolf: 'demo-mini-golf',
  cinema: 'demo-cinema',
} as const;

export const SAMPLE_ACTIVITIES: readonly Activity[] = [
  {
    id: SAMPLE_IDS.zipline,
    kind: 'zipline',
    name: { ar: 'زيبلاين', fr: 'Tyrolienne', en: 'Zipline' },
    requiredCrew: [
      'tower-operator',
      'landing-operator',
      'rescuer',
      'first-aider',
    ],
    windSensitive: true,
    windLimitKmh: 30, // demo placeholder
  },
  {
    id: SAMPLE_IDS.climbing,
    kind: 'climbing',
    name: { ar: 'جدار التسلّق', fr: 'Mur d’escalade', en: 'Climbing wall' },
    requiredCrew: ['instructor'],
    windSensitive: false,
    windLimitKmh: null,
  },
  {
    id: SAMPLE_IDS.archery,
    kind: 'archery',
    name: { ar: 'الرماية بالقوس', fr: 'Tir à l’arc', en: 'Archery' },
    requiredCrew: ['instructor'],
    windSensitive: true,
    windLimitKmh: 25, // demo placeholder
  },
  {
    id: SAMPLE_IDS.miniGolf,
    kind: 'mini-golf',
    name: { ar: 'الغولف المصغّر', fr: 'Mini-golf', en: 'Mini golf' },
    requiredCrew: ['host'],
    windSensitive: false,
    windLimitKmh: null,
  },
  {
    id: SAMPLE_IDS.cinema,
    kind: 'cinema',
    name: { ar: 'سهرة سينما', fr: 'Soirée cinéma', en: 'Movie night' },
    requiredCrew: ['host'],
    windSensitive: false,
    windLimitKmh: null,
  },
];

export const SAMPLE_STAFF: readonly Staff[] = [
  { id: 'demo-staff-1', fullName: 'Yassine B.' },
  { id: 'demo-staff-2', fullName: 'Ines K.' },
  { id: 'demo-staff-3', fullName: 'Hamza T.' },
  { id: 'demo-staff-4', fullName: 'Salma R.' },
  { id: 'demo-staff-5', fullName: 'Mehdi A.' },
  { id: 'demo-staff-6', fullName: 'Rim D.' },
];

/**
 * The day as of `now`: the zipline and mini golf are open, the climbing
 * wall waits for its instructor, archery is paused for wind, and the movie
 * night hasn't opened yet.
 */
export function sampleDay(now: Date): SampleDay {
  const ago = (minutes: number) =>
    new Date(now.getTime() - minutes * 60_000).toISOString();
  const opening = (activityId: string, by: string): CheckEvent => ({
    id: `demo-opening-${activityId}`,
    activityId,
    kind: 'opening',
    passed: true,
    at: ago(90),
    by,
  });
  return {
    activities: SAMPLE_ACTIVITIES,
    staff: SAMPLE_STAFF,
    duties: [
      {
        staffId: 'demo-staff-1',
        activityId: SAMPLE_IDS.zipline,
        role: 'tower-operator',
      },
      {
        staffId: 'demo-staff-2',
        activityId: SAMPLE_IDS.zipline,
        role: 'landing-operator',
      },
      {
        staffId: 'demo-staff-3',
        activityId: SAMPLE_IDS.zipline,
        role: 'rescuer',
      },
      {
        staffId: 'demo-staff-4',
        activityId: SAMPLE_IDS.zipline,
        role: 'first-aider',
      },
      {
        staffId: 'demo-staff-5',
        activityId: SAMPLE_IDS.archery,
        role: 'instructor',
      },
      {
        staffId: 'demo-staff-6',
        activityId: SAMPLE_IDS.miniGolf,
        role: 'host',
      },
      // Tonight's host is already on the rota; the screening isn't open yet.
      {
        staffId: 'demo-staff-2',
        activityId: SAMPLE_IDS.cinema,
        role: 'host',
      },
    ],
    checks: [
      opening(SAMPLE_IDS.zipline, 'demo-staff-1'),
      opening(SAMPLE_IDS.climbing, 'demo-staff-5'),
      opening(SAMPLE_IDS.archery, 'demo-staff-5'),
      opening(SAMPLE_IDS.miniGolf, 'demo-staff-6'),
    ],
    // One reading at the tower serves the whole park in the demo.
    wind: [{ id: 'demo-wind-1', at: ago(15), gustKmh: 27, by: 'demo-staff-1' }],
    windMaxAgeMinutes: 60,
    checklists: SAMPLE_CHECKLISTS,
    qualifications: sampleQualifications(parkDay(now)),
  };
}

/**
 * Made-up certificates: the zipline crew and the instructor hold theirs
 * (the rescuer's runs out soon); one lapsed and was renewed, one lapsed
 * and wasn't.
 */
function sampleQualifications(today: string): Qualification[] {
  const cert = (
    n: number,
    staffId: string,
    kind: Qualification['kind'],
    issuedDaysAgo: number,
    validForDays: number | null,
  ): Qualification => {
    const issuedOn = addDays(today, -issuedDaysAgo);
    return {
      id: `demo-qualification-${n}`,
      staffId,
      kind,
      issuedOn,
      validUntil:
        validForDays === null ? null : addDays(issuedOn, validForDays),
      issuer: 'Demo Training Centre',
      reference: `DEMO-${100 + n}`,
      withdrawn: false,
    };
  };
  return [
    cert(1, 'demo-staff-1', 'zipline-operator', 200, 1095),
    cert(2, 'demo-staff-2', 'zipline-operator', 120, 1095),
    cert(3, 'demo-staff-3', 'rescue', 715, 730),
    cert(4, 'demo-staff-3', 'zipline-operator', 300, 1095),
    cert(5, 'demo-staff-4', 'first-aid', 90, 730),
    cert(6, 'demo-staff-5', 'archery-instructor', 400, null),
    cert(7, 'demo-staff-5', 'climbing-instructor', 800, 730),
    cert(8, 'demo-staff-6', 'first-aid', 760, 730),
    // Renewed: the lapsed one above stays on record.
    cert(9, 'demo-staff-5', 'climbing-instructor', 60, 730),
  ];
}

type Lines = readonly Localized[];

/**
 * DEMO PLACEHOLDERS, not a safety checklist: the venue writes its real
 * lists in the admin panel, from the makers' manuals and its inspector.
 */
const SAMPLE_LISTS: Record<
  keyof typeof SAMPLE_IDS,
  Record<ChecklistKind, Lines>
> = {
  zipline: {
    opening: [
      {
        ar: 'الكابل والمشابك والمثبّتات: لا ضرر ولا حركة ظاهرة',
        fr: 'Câble, serre-câbles et ancrages : aucun dommage ni jeu visible',
        en: 'Cable, clamps and anchors: no visible damage or movement',
      },
      {
        ar: 'تمّ فحص البكرات والحبال الواصلة وأحزمة الأمان',
        fr: 'Poulies, longes et baudriers contrôlés',
        en: 'Trolleys, lanyards and harnesses inspected',
      },
      {
        ar: 'تمّ اختبار المكبح بحمولة تجريبية',
        fr: 'Frein testé avec une charge d’essai',
        en: 'Brake tested with a test load',
      },
      {
        ar: 'المنصّة ومنطقة الوصول خالية',
        fr: 'Plateforme et zone d’arrivée dégagées',
        en: 'Platform and landing area clear',
      },
    ],
    closing: [
      {
        ar: 'أُعيدت البكرات وأحزمة الأمان إلى المخزن',
        fr: 'Poulies et baudriers rangés',
        en: 'Trolleys and harnesses back in the store',
      },
      {
        ar: 'سُجّلت أعطال اليوم في السجلّ',
        fr: 'Pannes du jour notées au registre',
        en: 'Faults seen today written in the log',
      },
    ],
  },
  climbing: {
    opening: [
      {
        ar: 'المقابض مشدودة ولا شقوق فيها',
        fr: 'Prises serrées, aucune fissurée',
        en: 'Holds tight, none cracked',
      },
      {
        ar: 'تمّ فحص الحبال وأجهزة التأمين',
        fr: 'Cordes et systèmes d’assurage contrôlés',
        en: 'Ropes and belay devices inspected',
      },
    ],
    closing: [
      {
        ar: 'لُفّت الحبال وخُزّنت',
        fr: 'Cordes lovées et rangées',
        en: 'Ropes coiled and stored',
      },
    ],
  },
  archery: {
    opening: [
      {
        ar: 'ساحة الرماية والمنطقة خلف الأهداف خالية',
        fr: 'Pas de tir et zone derrière les cibles dégagés',
        en: 'Range and the zone behind the targets clear',
      },
      {
        ar: 'تمّ فحص الأقواس والسهام',
        fr: 'Arcs et flèches contrôlés',
        en: 'Bows and arrows inspected',
      },
    ],
    closing: [
      {
        ar: 'عُدّت السهام وخُزّنت',
        fr: 'Flèches comptées et rangées',
        en: 'Arrows counted and stored',
      },
    ],
  },
  miniGolf: {
    opening: [
      {
        ar: 'المسار خالٍ والحفر سليمة',
        fr: 'Parcours dégagé, trous en bon état',
        en: 'Course clear and holes undamaged',
      },
    ],
    closing: [
      {
        ar: 'عُدّت المضارب والكرات',
        fr: 'Clubs et balles comptés',
        en: 'Clubs and balls counted',
      },
    ],
  },
  cinema: {
    opening: [
      {
        ar: 'المقاعد مرتّبة والمخارج خالية ومضاءة',
        fr: 'Sièges installés, sorties dégagées et éclairées',
        en: 'Seating set out, exits clear and lit',
      },
      {
        ar: 'رخصة عرض فيلم الليلة محفوظة',
        fr: 'Licence de projection du film du soir enregistrée',
        en: 'Screening licence on file for tonight’s film',
      },
    ],
    closing: [
      {
        ar: 'الموقع خالٍ والمعدّات مطفأة',
        fr: 'Site vide, matériel éteint',
        en: 'Site empty, equipment switched off',
      },
    ],
  },
};

export const SAMPLE_CHECKLISTS: readonly ChecklistItem[] = (
  Object.keys(SAMPLE_LISTS) as (keyof typeof SAMPLE_IDS)[]
).flatMap((key) =>
  (['opening', 'closing'] as const).flatMap((kind) =>
    SAMPLE_LISTS[key][kind].map((text, position) => ({
      id: `${SAMPLE_IDS[key]}-${kind}-${position + 1}`,
      activityId: SAMPLE_IDS[key],
      kind,
      position,
      text,
    })),
  ),
);
