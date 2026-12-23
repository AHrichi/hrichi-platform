import type {
  Activity,
  ActivitySetting,
  AuditEntry,
  AuditFilter,
  StaffSignIn,
  EquipmentCheck,
  EquipmentItem,
  Incident,
  IncidentNote,
  InspectionPlan,
  InspectionRecord,
  Qualification,
  Credentials,
  DoorCount,
  Screening,
  ScreeningInput,
  ServerHealth,
  Ride,
  RideTotal,
  Forecast,
  Drill,
  EmergencyPlan,
  OpeningException,
  OpeningPeriod,
  ParkInfo,
  ParkTexts,
  Price,
  ErrorReport,
  Me,
  AppPermission,
  Role,
  RoleAccess,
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
  /** Inspection plans and their records: a blocking one can close an activity. */
  readonly plans: readonly InspectionPlan[];
  readonly inspections: readonly InspectionRecord[];
  /**
   * Every certificate on record, lapsed and withdrawn ones too: a post
   * counts as filled only by someone holding the one it needs.
   */
  readonly qualifications: readonly Qualification[];
  /** Today's ride taps, for the board's counters. */
  readonly rides: readonly Ride[];
}

/** The equipment register and the inspection planner. */
export interface ParkRegister {
  readonly equipment: readonly EquipmentItem[];
  readonly equipmentChecks: readonly EquipmentCheck[];
  readonly plans: readonly InspectionPlan[];
  readonly inspections: readonly InspectionRecord[];
  /** Rides since each item's last passed check, for items with a ride limit. */
  readonly wear: readonly {
    readonly equipmentId: string;
    readonly ridesSinceCheck: number;
  }[];
}

/** Movie nights and their door counts. */
export interface ScreeningLog {
  readonly screenings: readonly Screening[];
  readonly counts: readonly DoorCount[];
}

/** A photo of a report, ready to send: its path and its JPEG bytes. */
export interface IncidentPhoto {
  readonly path: string;
  readonly bytes: ArrayBuffer;
}

/** A report with its photos: what the phone keeps until it's sent. */
export interface IncidentReport {
  /** The incident's id. */
  readonly id: string;
  readonly incident: Incident;
  readonly photos: readonly IncidentPhoto[];
}

export interface IncidentLog {
  readonly incidents: readonly Incident[];
  readonly notes: readonly IncidentNote[];
}

export type EquipmentInput = Omit<EquipmentItem, 'id' | 'retired'> & {
  readonly id: string | null;
};

export type PlanInput = Omit<InspectionPlan, 'id'> & {
  readonly id: string | null;
};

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
  register(): Promise<ParkRegister>;
  /** Adds an item (no id) or changes one. */
  saveEquipment(item: EquipmentInput): Promise<EquipmentItem>;
  /** Retired gear stays in the register with its history. */
  setEquipmentRetired(id: string, retired: boolean): Promise<void>;
  /** Stored once, however often it's sent: its id is made on the phone. */
  recordEquipmentCheck(check: EquipmentCheck): Promise<void>;
  savePlan(plan: PlanInput): Promise<InspectionPlan>;
  recordInspection(record: InspectionRecord): Promise<void>;
  /** The reports this person may read (their own, or all with incidents.manage). */
  incidents(): Promise<IncidentLog>;
  /** The report first, then its photos; each stored once. */
  reportIncident(report: IncidentReport): Promise<void>;
  /** A link to show a photo; it may expire. */
  incidentPhotoUrl(path: string): Promise<string>;
  addIncidentNote(note: IncidentNote): Promise<void>;
  /** Stored once, however often it's sent: its id is made in the app. */
  recordQualification(qualification: Qualification): Promise<void>;
  /** Withdrawn for good; the record stays. */
  withdrawQualification(id: string): Promise<void>;
  /** Prices, opening hours (all exceptions, past ones too) and texts. */
  parkInfo(): Promise<ParkInfo>;
  /** The whole price list, in order; prices left out are retired. */
  savePrices(prices: readonly Price[]): Promise<void>;
  /**
   * The usual week, whole, and the exceptions from today on; past ones
   * stay as they were. Needs `activities.manage`.
   */
  saveOpeningHours(
    week: readonly OpeningPeriod[],
    exceptions: readonly OpeningException[],
  ): Promise<void>;
  /** Every text; one left out is removed. Needs `activities.manage`. */
  saveParkTexts(texts: ParkTexts): Promise<void>;
  /** The safety and emergency plan, as the owner last saved it. */
  emergencyPlan(): Promise<EmergencyPlan>;
  /** Replaces the whole plan; needs `activities.manage`. */
  saveEmergencyPlan(
    plan: Pick<EmergencyPlan, 'sections' | 'contacts'>,
  ): Promise<void>;
  /** Every drill on record, newest first. */
  drills(): Promise<readonly Drill[]>;
  /** Stored once, however often it's sent: its id is made in the app. */
  recordDrill(drill: Drill): Promise<void>;
  /** Every screening, with its door counts. */
  screenings(): Promise<ScreeningLog>;
  /** Adds a screening (no id) or changes one; needs `screenings.manage`. */
  saveScreening(input: ScreeningInput): Promise<Screening>;
  setScreeningCancelled(id: string, cancelled: boolean): Promise<void>;
  /** Stored once, however often it's sent; refused past capacity. */
  recordDoorCount(count: DoorCount): Promise<void>;
  /** A ride tap, stored once (its id is made on the phone); no undo below 0. */
  recordRide(ride: Ride): Promise<void>;
  /** Rides per activity and park day, from one day to another. */
  rideTotals(fromDay: string, toDay: string): Promise<readonly RideTotal[]>;
  /** Database and storage size, the last backup; needs `staff.manage`. */
  systemHealth(): Promise<ServerHealth>;
  /**
   * MET Norway's forecast for the park, as the server keeps it (asked
   * for again at most every 3 hours). Planning only.
   */
  forecast(): Promise<Forecast>;
  /** An error on this phone, cleaned; stored once (its id is made here). */
  reportError(report: ErrorReport): Promise<void>;
  /** Error reports received since then, newest first; needs `staff.manage`. */
  errorReports(since: string): Promise<ErrorReport[]>;
  /**
   * The audit log, newest first: up to `limit` entries older than
   * `beforeId` (null for the newest), of one table or all. Needs
   * `staff.manage`.
   */
  auditLog(
    beforeId: number | null,
    limit: number,
    filter?: string | AuditFilter | null,
  ): Promise<AuditEntry[]>;
  /** Each person's signed-in devices and when last seen; needs `staff.manage`. */
  signIns(): Promise<readonly StaffSignIn[]>;
  /** The open app says its person is there; never throws. */
  iAmHere(device: string): Promise<void>;
  /**
   * Ends one device's sign-in, or every one (for oneself: all but this
   * device). Says how many ended.
   */
  signOut(staffId: string, sessionId?: string | null): Promise<number>;
  /** A password chosen or reset goes in the action log (never the password). */
  notePassword(staffId: string, how: 'chosen' | 'reset'): Promise<void>;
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
  /** What each role may do. Needs an active member of staff. */
  rolePermissions(): Promise<readonly RoleAccess[]>;
  /** Moves someone to another role; their rights change at their next request. */
  setStaffRole(staffId: string, roleId: string): Promise<void>;
  /** Gives a role a permission, or takes it away. Never the locked role. */
  setRolePermission(
    roleId: string,
    permission: AppPermission,
    granted: boolean,
  ): Promise<void>;
  /** A new role, with no permissions yet. */
  createRole(id: string, name: Localized): Promise<void>;
  /** A role's name in each language. */
  renameRole(id: string, name: Localized): Promise<void>;
  /** Deletes a role nobody holds (`role-in-use` otherwise). Never the locked role. */
  deleteRole(id: string): Promise<void>;
  /** Replaces one activity's checklist of one kind, in this order. */
  saveChecklist(
    activityId: string,
    kind: ChecklistKind,
    lines: readonly Localized[],
  ): Promise<readonly ChecklistItem[]>;
}
