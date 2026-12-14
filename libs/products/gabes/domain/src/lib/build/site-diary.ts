import type { BuildEvent, BuildEventKind } from './events';
import { localDay } from './site-records';

/**
 * The site diary: one page a day. Most of it is filled by the app from what
 * was recorded that day; the owner adds who worked, their hours, the
 * weather as seen on site, and a note.
 */
export interface CrewLine {
  readonly name: string;
  /** Hours on site; null when not noted. */
  readonly hours: number | null;
  readonly task: string;
}

export interface DiaryDay {
  /** The day, YYYY-MM-DD: one page per day, the latest save wins. */
  readonly id: string;
  readonly crew: readonly CrewLine[];
  readonly weather: string;
  readonly note: string;
  readonly photoIds: readonly string[];
}

export interface DiaryActivity {
  readonly kind: BuildEventKind;
  readonly count: number;
  /** Who recorded them: staff ids (null in the demo). */
  readonly by: readonly (string | null)[];
}

/** The kinds a diary shows, in this order; the rest are bookkeeping. */
export const DIARY_KINDS: readonly BuildEventKind[] = [
  'element.saved',
  'pour.saved',
  'inspection.saved',
  'upkeep.done',
  'reading.saved',
  'movement.recorded',
  'palm.saved',
  'load.saved',
  'pulltest.saved',
  'signoff.saved',
  'permit.saved',
  'talk.saved',
  'handover.done',
  'calc.saved',
];

/** What was recorded on this day (the phone's time zone), by kind. */
export function diaryActivity(
  events: readonly BuildEvent[],
  day: string,
): DiaryActivity[] {
  const byKind = new Map<BuildEventKind, (string | null)[]>();
  for (const e of events) {
    if (localDay(new Date(e.at)) !== day) continue;
    const list = byKind.get(e.kind) ?? [];
    list.push(e.by);
    byKind.set(e.kind, list);
  }
  return DIARY_KINDS.filter((k) => byKind.has(k)).map((kind) => {
    const by = byKind.get(kind) ?? [];
    return { kind, count: by.length, by: [...new Set(by)] };
  });
}

/** Total hours of the crew lines that have them. */
export function crewHours(crew: readonly CrewLine[]): number {
  return crew.reduce((sum, c) => sum + (c.hours ?? 0), 0);
}
