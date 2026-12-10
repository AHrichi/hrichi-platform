import type { Activity, ActivityKind, DutyRole, Localized } from './models';
import { MAX_GUST_KMH } from './status';

export const ACTIVITY_KINDS: readonly ActivityKind[] = [
  'zipline',
  'climbing',
  'archery',
  'mini-golf',
  'cinema',
];

export const DUTY_ROLES: readonly DutyRole[] = [
  'tower-operator',
  'landing-operator',
  'rescuer',
  'first-aider',
  'instructor',
  'host',
];

/** An activity as the admin sees it: archived ones too. */
export interface ActivitySetting extends Activity {
  /** Archived activities leave the board but keep their history. */
  readonly active: boolean;
}

/** What the admin edits; no id yet for a new activity. */
export interface ActivityDraft {
  readonly id: string | null;
  readonly kind: ActivityKind;
  readonly name: Localized;
  readonly requiredCrew: readonly DutyRole[];
  readonly windSensitive: boolean;
  /** Typed by the admin; empty means "not set yet". */
  readonly windLimit: string;
}

export type ActivityProblem = 'missing-name' | 'no-crew' | 'bad-wind-limit';

/**
 * What's wrong with a draft, if anything.
 *
 * - Every language needs a name.
 * - At least one post: an activity nobody has to staff would open with
 *   nobody there (fail-safe).
 * - A wind limit, when given, is a number above 0 and at most 200 km/h.
 *   Left empty on a wind-sensitive activity, it keeps the activity closed
 *   until the venue sets it with its inspector; the app never suggests a
 *   value.
 */
export function activityProblems(draft: ActivityDraft): ActivityProblem[] {
  const problems: ActivityProblem[] = [];
  if (!draft.name.ar.trim() || !draft.name.fr.trim() || !draft.name.en.trim()) {
    problems.push('missing-name');
  }
  if (draft.requiredCrew.length === 0) problems.push('no-crew');
  if (draft.windSensitive && draft.windLimit.trim() !== '') {
    const limit = windLimitOf(draft.windLimit);
    if (limit === null) problems.push('bad-wind-limit');
  }
  return problems;
}

/** A typed limit as km/h, or null if it isn't one; a comma works too. */
export function windLimitOf(typed: string): number | null {
  const text = typed.trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(text)) return null;
  const value = Number(text);
  return value > 0 && value <= MAX_GUST_KMH ? value : null;
}

/** The activity a valid draft describes (its id may still be null). */
export function activityFromDraft(
  draft: ActivityDraft,
): Omit<Activity, 'id'> & { readonly id: string | null } {
  return {
    id: draft.id,
    kind: draft.kind,
    name: {
      ar: draft.name.ar.trim(),
      fr: draft.name.fr.trim(),
      en: draft.name.en.trim(),
    },
    requiredCrew: [...draft.requiredCrew],
    windSensitive: draft.windSensitive,
    windLimitKmh: draft.windSensitive ? windLimitOf(draft.windLimit) : null,
  };
}

/** The draft for editing an existing activity, or a blank one. */
export function draftOf(activity: Activity | null): ActivityDraft {
  return activity
    ? {
        id: activity.id,
        kind: activity.kind,
        name: { ...activity.name },
        requiredCrew: [...activity.requiredCrew],
        windSensitive: activity.windSensitive,
        windLimit:
          activity.windLimitKmh === null ? '' : String(activity.windLimitKmh),
      }
    : {
        id: null,
        kind: 'zipline',
        name: { ar: '', fr: '', en: '' },
        requiredCrew: [],
        windSensitive: false,
        windLimit: '',
      };
}
