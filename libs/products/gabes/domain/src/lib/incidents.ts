/**
 * Incident and fault reports (feature 9, EN 15567-2 §4.2 b: accident
 * report sheets). A report is an event, recorded once and never edited;
 * follow-ups are added as notes, and one of them closes it.
 */

export type IncidentKind = 'injury' | 'near-miss' | 'equipment' | 'other';

export const INCIDENT_KINDS: readonly IncidentKind[] = [
  'injury',
  'near-miss',
  'equipment',
  'other',
];

/** At most this many photos per report: enough to show, light to send. */
export const MAX_INCIDENT_PHOTOS = 4;

export interface Incident {
  /** Made on the phone: a resend is stored once. */
  readonly id: string;
  readonly kind: IncidentKind;
  /** Where it happened, if at an activity. */
  readonly activityId: string | null;
  /** When it happened (ISO), as the reporter says. */
  readonly occurredAt: string;
  readonly description: string;
  /**
   * Who was hurt or involved, if anyone. Personal data: only the reporter
   * and people with `incidents.manage` can read a report.
   */
  readonly personInvolved: string | null;
  readonly firstAid: string | null;
  readonly emergencyCalled: boolean;
  /** Paths of its photos in storage: `<incident id>/<photo id>.jpg`. */
  readonly photos: readonly string[];
  readonly by: string;
}

/** A follow-up by someone with `incidents.manage`; one may close it. */
export interface IncidentNote {
  readonly id: string;
  readonly incidentId: string;
  readonly note: string;
  readonly closes: boolean;
  readonly at: string;
  readonly by: string;
}

export interface IncidentDraft {
  readonly kind: IncidentKind | null;
  readonly activityId: string | null;
  /** `YYYY-MM-DDTHH:MM`, as a datetime-local field gives it, park time. */
  readonly occurredAt: string;
  readonly description: string;
  readonly personInvolved: string;
  readonly firstAid: string;
  readonly emergencyCalled: boolean;
  /** Also close the activity until someone clears it (a failed check). */
  readonly closeActivity: boolean;
  readonly photoCount: number;
}

export type IncidentProblem =
  | 'missing-kind'
  | 'missing-description'
  | 'bad-time'
  | 'future-time'
  | 'too-many-photos';

const LOCAL_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

/**
 * What a report needs: a kind, what happened, and a time that isn't in
 * the future. `now` is the park's local time in the same form.
 */
export function incidentProblems(
  draft: IncidentDraft,
  now: string,
): IncidentProblem[] {
  const problems: IncidentProblem[] = [];
  if (draft.kind === null) problems.push('missing-kind');
  if (!draft.description.trim()) problems.push('missing-description');
  if (!LOCAL_TIME.test(draft.occurredAt)) problems.push('bad-time');
  else if (draft.occurredAt > now) problems.push('future-time');
  if (draft.photoCount > MAX_INCIDENT_PHOTOS) problems.push('too-many-photos');
  return problems;
}

/** Park local time (Gabès, UTC+1 all year) to an ISO instant. */
export function parkTimeToIso(local: string): string {
  return new Date(`${local}:00+01:00`).toISOString();
}

/** An instant as park local time, for a datetime-local field. */
export function isoToParkTime(iso: string): string {
  const d = new Date(new Date(iso).getTime() + 60 * 60_000);
  return d.toISOString().slice(0, 16);
}

/** The path a report's photo is stored under. */
export function incidentPhotoPath(incidentId: string, photoId: string): string {
  return `${incidentId}/${photoId}.jpg`;
}

/** Open until a follow-up closes it. */
export function isIncidentClosed(
  incidentId: string,
  notes: readonly IncidentNote[],
): boolean {
  return notes.some((n) => n.incidentId === incidentId && n.closes);
}
