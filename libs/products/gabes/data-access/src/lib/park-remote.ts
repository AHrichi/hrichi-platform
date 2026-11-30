import type {
  Activity,
  ActivitySetting,
  Credentials,
  Me,
  Role,
  StaffMember,
  CheckEvent,
  ChecklistItem,
  ChecklistKind,
  Duty,
  Localized,
  Staff,
  WindReading,
} from '@ah/products/gabes/domain';

/** Everything the status board needs for today. */
export interface ParkDay {
  readonly activities: readonly Activity[];
  readonly staff: readonly Staff[];
  readonly duties: readonly Duty[];
  readonly checks: readonly CheckEvent[];
  readonly wind: readonly WindReading[];
  readonly windMaxAgeMinutes: number;
  readonly checklists: readonly ChecklistItem[];
}

/** An activity to save: no id yet when it's new. */
export type ActivityInput = Omit<Activity, 'id'> & {
  readonly id: string | null;
};

export interface NewStaff {
  readonly fullName: string;
  readonly signInName: string;
  readonly roleId: string;
}

/**
 * The app's one way to the server (the same port shape as Greenhouse's,
 * ADR-0026). A Supabase adapter and a demo adapter implement it, and the
 * screens never know which one they hold. Failures are `RemoteError`s.
 */
export interface ParkRemote {
  /** True for the demo: the screens say the data is made up. */
  readonly isDemo: boolean;
  today(): Promise<ParkDay>;
  /**
   * Stores a check once, however many times it is sent: its id is made on
   * the phone (review §3.2).
   */
  recordCheck(check: CheckEvent): Promise<void>;
  /** Stores a gust reading once, like a check: its id is made on the phone. */
  recordWind(reading: WindReading): Promise<void>;
  /** Replaces the whole rota of one park day (YYYY-MM-DD). */
  saveRota(day: string, duties: readonly Duty[]): Promise<void>;
  /** Who is signed in, and what they may do; null if not active staff. */
  /** Every activity, archived ones too, for the admin. */
  activitySettings(): Promise<readonly ActivitySetting[]>;
  /** Adds an activity (no id) or changes one. */
  saveActivity(activity: ActivityInput): Promise<ActivitySetting>;
  /** Archiving takes it off the board and keeps its history. */
  setActivityActive(id: string, active: boolean): Promise<void>;
  me(): Promise<Me | null>;
  /** Everyone on the team, active or not, for the admin. */
  staffList(): Promise<readonly StaffMember[]>;
  roles(): Promise<readonly Role[]>;
  /** Makes an account; the one-time password is shown once. */
  createStaff(input: NewStaff): Promise<Credentials>;
  /** A new one-time password for someone who forgot theirs. */
  resetPassword(staffId: string): Promise<Credentials>;
  /** Deactivating takes their rights away at their next request. */
  setStaffActive(staffId: string, active: boolean): Promise<void>;
  /** Replaces one activity's checklist of one kind, in this order. */
  saveChecklist(
    activityId: string,
    kind: ChecklistKind,
    lines: readonly Localized[],
  ): Promise<readonly ChecklistItem[]>;
}
