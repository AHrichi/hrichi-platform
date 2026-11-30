import type { Activity, CheckEvent, Duty, Staff, WindReading } from './models';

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
    wind: [{ at: ago(15), gustKmh: 27, by: 'demo-staff-1' }],
    windMaxAgeMinutes: 60,
  };
}
