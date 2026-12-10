/**
 * The park's vocabulary (ADR-0035). Pure data: no Angular, no Supabase.
 * Every limit and rule here is set by the venue in the admin panel; the
 * app never invents a safety value.
 */

/** The app's three languages; Arabic is the staff default. */
export type Lang = 'ar' | 'fr' | 'en';

/** Text the owner edits, in each language. */
export type Localized = Readonly<Record<Lang, string>>;

export type ActivityKind =
  'zipline' | 'climbing' | 'archery' | 'mini-golf' | 'cinema';

/** A post someone holds while on duty. */
export type DutyRole =
  | 'tower-operator'
  | 'landing-operator'
  | 'rescuer'
  | 'first-aider'
  | 'instructor'
  | 'host';

export interface Activity {
  readonly id: string;
  readonly kind: ActivityKind;
  readonly name: Localized;
  /** Every post that must be filled before it opens. */
  readonly requiredCrew: readonly DutyRole[];
  /** Wind decides whether it runs (the zipline, archery). */
  readonly windSensitive: boolean;
  /**
   * The highest gust it runs in, set by the venue with its inspector.
   * `null` on a wind-sensitive activity keeps it closed: fail-safe.
   */
  readonly windLimitKmh: number | null;
}

export interface Staff {
  readonly id: string;
  readonly fullName: string;
}

/** Someone holding a post on an activity today. */
export interface Duty {
  readonly staffId: string;
  readonly activityId: string;
  readonly role: DutyRole;
}

/**
 * - `opening`: the daily opening checklist (EN 15567-2's daily sheet).
 * - `during-day`: a check or fault report while running.
 * - `clearance`: someone allowed to clears an earlier failure.
 * - `closing`: the closing checklist; the activity is done for the day.
 */
export type CheckKind = 'opening' | 'during-day' | 'clearance' | 'closing';

/**
 * A check is an event, never edited (review §3.2). Its id is made on the
 * phone, so sending it twice stores it once.
 */
export interface CheckEvent {
  readonly id: string;
  readonly activityId: string;
  readonly kind: CheckKind;
  readonly passed: boolean;
  /** Device time, ISO 8601. The server also stamps when it arrives. */
  readonly at: string;
  readonly by: string;
  readonly note?: string;
  /** A checklist's answers, when the check came from one. */
  readonly answers?: readonly ChecklistAnswer[];
}

/** The two checklists every activity has (EN 15567-2's daily sheet). */
export type ChecklistKind = 'opening' | 'closing';

/** One line of a checklist, written by the venue in the admin panel. */
export interface ChecklistItem {
  readonly id: string;
  readonly activityId: string;
  readonly kind: ChecklistKind;
  /** Its place in the list, from 0. */
  readonly position: number;
  readonly text: Localized;
}

/**
 * An answer keeps the item's words as they were, so a day's sheet still
 * reads right after the venue edits the list.
 */
export interface ChecklistAnswer {
  readonly itemId: string;
  readonly text: Localized;
  readonly ok: boolean;
  /** What was found; required when not OK. */
  readonly note?: string;
}

/** A gust reading staff take on site; the forecast is for planning only. */
export interface WindReading {
  /** Made on the phone, like a check's: a resend is stored once. */
  readonly id: string;
  readonly at: string;
  readonly gustKmh: number;
  readonly by: string;
}
