import { daysBetween, isDate } from './dates';
import type { Activity, ActivityKind, Duty, DutyRole } from './models';

/**
 * Staff qualifications (feature 3, EN 15567-2 §4.3: the operator keeps
 * records proving its staff's competence). A certificate is held from the
 * day it was issued to its last valid day; one entered by mistake or
 * revoked is withdrawn, never deleted.
 */
export type QualificationKind =
  | 'zipline-operator'
  | 'rescue'
  | 'first-aid'
  | 'archery-instructor'
  | 'climbing-instructor';

export const QUALIFICATION_KINDS: readonly QualificationKind[] = [
  'zipline-operator',
  'rescue',
  'first-aid',
  'archery-instructor',
  'climbing-instructor',
];

export interface Qualification {
  readonly id: string;
  readonly staffId: string;
  readonly kind: QualificationKind;
  /** The first day it's valid (YYYY-MM-DD). */
  readonly issuedOn: string;
  /** The last day it's valid; null if it doesn't expire. */
  readonly validUntil: string | null;
  /** Who issued it: a training body, a federation. */
  readonly issuer: string | null;
  /** The certificate's number. */
  readonly reference: string | null;
  readonly withdrawn: boolean;
}

/**
 * The certificate a post needs, or null if it needs none. The same table
 * is in the database (`private.required_qualification`), and a schema test
 * keeps the two equal.
 */
export function requiredQualification(
  activity: ActivityKind,
  role: DutyRole,
): QualificationKind | null {
  switch (role) {
    case 'tower-operator':
    case 'landing-operator':
      return 'zipline-operator';
    case 'rescuer':
      return 'rescue';
    case 'first-aider':
      return 'first-aid';
    case 'instructor':
      return activity === 'archery'
        ? 'archery-instructor'
        : activity === 'climbing'
          ? 'climbing-instructor'
          : activity === 'zipline'
            ? 'zipline-operator'
            : null;
    case 'host':
      return null;
  }
}

/** Days before expiry when a certificate shows as "expiring". */
export const EXPIRING_WITHIN_DAYS = 30;

/**
 * - `valid`: held today, and not ending within 30 days;
 * - `expiring`: held today, ending within 30 days;
 * - `expired`: its last day has passed;
 * - `not-yet`: issued for a later day;
 * - `withdrawn`: taken back or entered by mistake.
 */
export type QualificationState =
  'valid' | 'expiring' | 'expired' | 'not-yet' | 'withdrawn';

export function qualificationState(
  q: Qualification,
  today: string,
): QualificationState {
  if (q.withdrawn) return 'withdrawn';
  if (today < q.issuedOn) return 'not-yet';
  if (q.validUntil === null) return 'valid';
  if (today > q.validUntil) return 'expired';
  return daysBetween(today, q.validUntil) < EXPIRING_WITHIN_DAYS
    ? 'expiring'
    : 'valid';
}

/** Whether someone holds a certificate of this kind on this day. */
export function holds(
  staffId: string,
  kind: QualificationKind,
  qualifications: readonly Qualification[],
  day: string,
): boolean {
  return qualifications.some(
    (q) =>
      q.staffId === staffId &&
      q.kind === kind &&
      !q.withdrawn &&
      q.issuedOn <= day &&
      (q.validUntil === null || day <= q.validUntil),
  );
}

/** Whether this person may hold this post on this activity today. */
export function mayHold(
  staffId: string,
  activity: Pick<Activity, 'kind'>,
  role: DutyRole,
  qualifications: readonly Qualification[],
  day: string,
): boolean {
  const needed = requiredQualification(activity.kind, role);
  return needed === null || holds(staffId, needed, qualifications, day);
}

/** The duties held by someone without the certificate their post needs. */
export function unqualifiedDuties(
  activities: readonly Pick<Activity, 'id' | 'kind'>[],
  duties: readonly Duty[],
  qualifications: readonly Qualification[],
  day: string,
): Duty[] {
  const kinds = new Map(activities.map((a) => [a.id, a.kind]));
  return duties.filter((d) => {
    const kind = kinds.get(d.activityId);
    return (
      kind === undefined ||
      !mayHold(d.staffId, { kind }, d.role, qualifications, day)
    );
  });
}

/** What the admin types when recording a certificate. */
export interface QualificationDraft {
  readonly staffId: string;
  readonly kind: QualificationKind;
  readonly issuedOn: string;
  readonly validUntil: string;
  readonly issuer: string;
  readonly reference: string;
}

export type QualificationProblem =
  | 'missing-person'
  | 'bad-issued'
  | 'future-issued'
  | 'bad-until'
  | 'until-before-issued'
  | 'too-long';

/** Text fields are bounded the same way in the database. */
export const MAX_ISSUER = 120;
export const MAX_REFERENCE = 60;

export function qualificationProblems(
  draft: QualificationDraft,
  today: string,
): QualificationProblem[] {
  const problems: QualificationProblem[] = [];
  if (!draft.staffId) problems.push('missing-person');
  const issued = draft.issuedOn.trim();
  const until = draft.validUntil.trim();
  if (!isDate(issued)) problems.push('bad-issued');
  else if (issued > today) problems.push('future-issued');
  if (until !== '' && !isDate(until)) problems.push('bad-until');
  else if (until !== '' && isDate(issued) && until < issued) {
    problems.push('until-before-issued');
  }
  if (
    draft.issuer.trim().length > MAX_ISSUER ||
    draft.reference.trim().length > MAX_REFERENCE
  ) {
    problems.push('too-long');
  }
  return problems;
}

export function qualificationFromDraft(
  draft: QualificationDraft,
  id: string,
): Qualification {
  return {
    id,
    staffId: draft.staffId,
    kind: draft.kind,
    issuedOn: draft.issuedOn.trim(),
    validUntil: draft.validUntil.trim() || null,
    issuer: draft.issuer.trim() || null,
    reference: draft.reference.trim() || null,
    withdrawn: false,
  };
}
