import * as v from 'valibot';
import { type AgePolicy, OLDEST_BIRTH_YEAR_SPAN, youngestAge } from '../age';

/**
 * The guardian flow (ADR-0033, P6): an adult creates and manages a child's
 * account, giving consent that is recorded with the version of the words
 * they agreed to. Below the policy's `guardianUnder` age this is the only
 * way in; a teenager may sign up alone or be added by a guardian.
 *
 * A launch blocker stays open: Tunisian law 2004-63, art. 28, also asks for
 * the family judge's authorisation for anyone under 18. A lawyer confirms
 * what the venue must do before real children sign up.
 */
export const CONSENT_VERSION = 'tn-2026-11';
export const CHILDREN_MAX = 6;
/** The youngest age the arena takes: the venue's rule, a placeholder. */
export const CHILD_MIN_AGE = 7;

export type GuardianProblem =
  | 'not-adult'
  | 'not-a-minor'
  | 'too-young'
  | 'invalid-year'
  | 'too-many'
  | 'no-consent';

export interface ChildRequest {
  readonly guardianBirthYear: number;
  readonly childBirthYear: number;
  readonly children: number;
  readonly consent: boolean;
}

export function guardianProblem(
  r: ChildRequest,
  policy: AgePolicy,
  now: Date,
): GuardianProblem | null {
  const year = now.getUTCFullYear();
  if (youngestAge(r.guardianBirthYear, now) < policy.minorUnder)
    return 'not-adult';
  if (
    !Number.isInteger(r.childBirthYear) ||
    r.childBirthYear > year ||
    r.childBirthYear < year - OLDEST_BIRTH_YEAR_SPAN
  ) {
    return 'invalid-year';
  }
  // The oldest a child born that year can be: born in January.
  const oldest = year - r.childBirthYear;
  if (youngestAge(r.childBirthYear, now) >= policy.minorUnder)
    return 'not-a-minor';
  if (oldest < CHILD_MIN_AGE) return 'too-young';
  if (r.children >= CHILDREN_MAX) return 'too-many';
  return r.consent ? null : 'no-consent';
}

export const ChildCreateSchema = v.object({
  handle: v.pipe(v.string(), v.maxLength(80)),
  displayName: v.pipe(v.string(), v.maxLength(120)),
  birthYear: v.pipe(v.number(), v.integer()),
  language: v.picklist(['ar', 'fr', 'en']),
  /** The guardian ticked the consent box, for this version of its words. */
  consent: v.boolean(),
  consentVersion: v.literal(CONSENT_VERSION),
});
export type ChildCreate = v.InferOutput<typeof ChildCreateSchema>;

export interface ChildView {
  readonly id: string;
  readonly handle: string;
  readonly displayName: string;
  readonly birthYear: number;
  readonly createdAt: string;
  readonly consentedAt: string;
  /** The child's badge key: the guardian's phone can show the child's QR. */
  readonly badgeKey: string;
  readonly games: number;
}
