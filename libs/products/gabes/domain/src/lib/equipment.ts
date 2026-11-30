import { addDays, daysBetween, isDate } from './dates';
import { parkDay } from './status';

/** Gear the park keeps a record of (EN 15567-2 §4.2 c: the PPE register). */
export type EquipmentKind =
  | 'harness'
  | 'helmet'
  | 'trolley'
  | 'lanyard'
  | 'connector'
  | 'rope'
  | 'belay-device'
  | 'bow'
  | 'arrows'
  | 'other';

export const EQUIPMENT_KINDS: readonly EquipmentKind[] = [
  'harness',
  'helmet',
  'trolley',
  'lanyard',
  'connector',
  'rope',
  'belay-device',
  'bow',
  'arrows',
  'other',
];

export interface EquipmentItem {
  readonly id: string;
  readonly kind: EquipmentKind;
  /** The tag on the item, like H-07: what staff read and write. */
  readonly label: string;
  /** Where it's used, if one activity. */
  readonly activityId: string | null;
  /** Days between checks, from the maker's manual. */
  readonly checkEveryDays: number;
  /** The last day it may be used (the maker's lifetime), if any. */
  readonly retireOn: string | null;
  /** Taken out of use for good; its history stays. */
  readonly retired: boolean;
}

/** A check of one item: an event, never edited, like an activity check. */
export interface EquipmentCheck {
  readonly id: string;
  readonly equipmentId: string;
  readonly at: string;
  readonly by: string;
  readonly passed: boolean;
  readonly note?: string;
}

/**
 * - `ok`: may be used until `nextCheckOn`;
 * - `check-due`: never checked, or its check date has come;
 * - `failed`: the last check failed; out of use until a check passes;
 * - `expired`: past its retirement date;
 * - `retired`: taken out of use.
 */
export type EquipmentState =
  'ok' | 'check-due' | 'failed' | 'expired' | 'retired';

export interface EquipmentStatus {
  readonly state: EquipmentState;
  readonly lastCheck: EquipmentCheck | null;
  /** The day the next check is due; null if it has never passed one. */
  readonly nextCheckOn: string | null;
}

/** Only `ok` gear may be handed out. Everything else is fail-safe. */
export function equipmentStatus(
  item: EquipmentItem,
  checks: readonly EquipmentCheck[],
  today: string,
): EquipmentStatus {
  const own = checks
    .filter((c) => c.equipmentId === item.id)
    // Oldest first; at the same time a failure counts as the later one.
    .sort(
      (a, b) =>
        Date.parse(a.at) - Date.parse(b.at) ||
        Number(b.passed) - Number(a.passed),
    );
  const lastCheck = own.at(-1) ?? null;
  const lastPass = [...own].reverse().find((c) => c.passed) ?? null;
  const nextCheckOn = lastPass
    ? addDays(parkDay(new Date(lastPass.at)), item.checkEveryDays)
    : null;
  const state: EquipmentState = item.retired
    ? 'retired'
    : item.retireOn !== null && today > item.retireOn
      ? 'expired'
      : lastCheck && !lastCheck.passed
        ? 'failed'
        : nextCheckOn === null || today >= nextCheckOn
          ? 'check-due'
          : 'ok';
  return { state, lastCheck, nextCheckOn };
}

/** What the admin types when adding or changing an item. */
export interface EquipmentDraft {
  readonly id: string | null;
  readonly kind: EquipmentKind;
  readonly label: string;
  readonly activityId: string | null;
  readonly checkEveryDays: string;
  readonly retireOn: string;
}

export type EquipmentProblem =
  'missing-label' | 'bad-interval' | 'bad-retire-date';

const LABEL = /^[\p{L}\p{N}][\p{L}\p{N} ._/-]{0,23}$/u;

/** A tag, a check interval of 1 to 366 days, a real date or none. */
export function equipmentProblems(draft: EquipmentDraft): EquipmentProblem[] {
  const problems: EquipmentProblem[] = [];
  if (!LABEL.test(draft.label.trim())) problems.push('missing-label');
  const every = Number(draft.checkEveryDays.trim());
  if (!/^\d+$/.test(draft.checkEveryDays.trim()) || every < 1 || every > 366) {
    problems.push('bad-interval');
  }
  if (draft.retireOn.trim() !== '' && !isDate(draft.retireOn.trim())) {
    problems.push('bad-retire-date');
  }
  return problems;
}

export function equipmentFromDraft(
  draft: EquipmentDraft,
): Omit<EquipmentItem, 'id' | 'retired'> & { readonly id: string | null } {
  return {
    id: draft.id,
    kind: draft.kind,
    label: draft.label.trim(),
    activityId: draft.activityId,
    checkEveryDays: Number(draft.checkEveryDays.trim()),
    retireOn: draft.retireOn.trim() || null,
  };
}

export function equipmentDraftOf(item: EquipmentItem | null): EquipmentDraft {
  return item
    ? {
        id: item.id,
        kind: item.kind,
        label: item.label,
        activityId: item.activityId,
        checkEveryDays: String(item.checkEveryDays),
        retireOn: item.retireOn ?? '',
      }
    : {
        id: null,
        kind: 'harness',
        label: '',
        activityId: null,
        checkEveryDays: '',
        retireOn: '',
      };
}

/** Days until a date (negative once it's past): for "due in 3 days". */
export function daysUntil(today: string, date: string): number {
  return daysBetween(today, date);
}
