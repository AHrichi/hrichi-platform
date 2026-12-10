import { addDays, isDate } from './dates';
import type { Localized } from './models';

/** The inspection types EN 15567-2 §10 names. */
export type InspectionKind =
  'routine' | 'operational' | 'periodic' | 'arboreal' | 'other';

export const INSPECTION_KINDS: readonly InspectionKind[] = [
  'routine',
  'operational',
  'periodic',
  'arboreal',
  'other',
];

/**
 * An inspection the park must repeat. The interval comes from the
 * standard's text and the inspector; the app never suggests one.
 */
export interface InspectionPlan {
  readonly id: string;
  /** The activity it covers; null for the whole park. */
  readonly activityId: string | null;
  readonly kind: InspectionKind;
  readonly title: Localized;
  readonly everyDays: number;
  /** Done by an inspection body, not the park's staff. */
  readonly external: boolean;
  /** When it isn't up to date, its activity stays closed. */
  readonly blocksOpening: boolean;
}

/** One inspection done: an event, never edited. */
export interface InspectionRecord {
  readonly id: string;
  readonly planId: string;
  readonly doneOn: string;
  /** Who entered it in the app. */
  readonly by: string;
  /** The inspection body or person, when external. */
  readonly inspector: string | null;
  readonly passed: boolean;
  readonly note?: string;
  /** The report's number or reference, kept with the record. */
  readonly reportRef?: string;
}

/** How long before its date an inspection shows as due soon, in days. */
export const DUE_SOON_DAYS = 14;

/**
 * - `ok`, `due-soon`: done and passed, next date ahead;
 * - `overdue`: its date has passed;
 * - `failed`: the last one failed; a new one must pass;
 * - `never-done`: no record yet.
 */
export type InspectionState =
  'ok' | 'due-soon' | 'overdue' | 'failed' | 'never-done';

export interface InspectionStatus {
  readonly state: InspectionState;
  readonly last: InspectionRecord | null;
  /** The last day it's still valid; null when never done. */
  readonly nextDueOn: string | null;
}

export function inspectionStatus(
  plan: InspectionPlan,
  records: readonly InspectionRecord[],
  today: string,
): InspectionStatus {
  const own = records
    .filter((r) => r.planId === plan.id)
    // Oldest first; on the same day a failure counts as the later one.
    .sort(
      (a, b) =>
        a.doneOn.localeCompare(b.doneOn) || Number(b.passed) - Number(a.passed),
    );
  const last = own.at(-1) ?? null;
  if (!last) return { state: 'never-done', last, nextDueOn: null };
  const nextDueOn = addDays(last.doneOn, plan.everyDays);
  const state: InspectionState = !last.passed
    ? 'failed'
    : today > nextDueOn
      ? 'overdue'
      : today >= addDays(nextDueOn, -DUE_SOON_DAYS)
        ? 'due-soon'
        : 'ok';
  return { state, last, nextDueOn };
}

/** Whether this plan's state keeps its activity closed. */
export function blocks(plan: InspectionPlan, state: InspectionState): boolean {
  return (
    plan.blocksOpening &&
    (state === 'overdue' || state === 'failed' || state === 'never-done')
  );
}

export interface InspectionPlanDraft {
  readonly id: string | null;
  readonly activityId: string | null;
  readonly kind: InspectionKind;
  readonly title: Localized;
  readonly everyDays: string;
  readonly external: boolean;
  readonly blocksOpening: boolean;
}

export type PlanProblem = 'missing-title' | 'bad-interval';

/** A title in every language and an interval of 1 day to 3 years. */
export function planProblems(draft: InspectionPlanDraft): PlanProblem[] {
  const problems: PlanProblem[] = [];
  if (
    !draft.title.ar.trim() ||
    !draft.title.fr.trim() ||
    !draft.title.en.trim()
  ) {
    problems.push('missing-title');
  }
  const text = draft.everyDays.trim();
  const every = Number(text);
  if (!/^\d+$/.test(text) || every < 1 || every > 1096) {
    problems.push('bad-interval');
  }
  return problems;
}

export function planFromDraft(
  draft: InspectionPlanDraft,
): Omit<InspectionPlan, 'id'> & { readonly id: string | null } {
  return {
    id: draft.id,
    activityId: draft.activityId,
    kind: draft.kind,
    title: {
      ar: draft.title.ar.trim(),
      fr: draft.title.fr.trim(),
      en: draft.title.en.trim(),
    },
    everyDays: Number(draft.everyDays.trim()),
    external: draft.external,
    blocksOpening: draft.blocksOpening,
  };
}

export function planDraftOf(plan: InspectionPlan | null): InspectionPlanDraft {
  return plan
    ? {
        id: plan.id,
        activityId: plan.activityId,
        kind: plan.kind,
        title: { ...plan.title },
        everyDays: String(plan.everyDays),
        external: plan.external,
        blocksOpening: plan.blocksOpening,
      }
    : {
        id: null,
        activityId: null,
        kind: 'periodic',
        title: { ar: '', fr: '', en: '' },
        everyDays: '',
        external: true,
        blocksOpening: true,
      };
}

/** A record's date, typed by staff: a real day, not in the future. */
export function isRecordDate(date: string, today: string): boolean {
  return isDate(date) && date <= today;
}
