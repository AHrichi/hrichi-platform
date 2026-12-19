import {
  type Activity,
  type AuditEntry,
  type DoorCount,
  doorProblem,
  headcount,
  sampleScreenings,
  type Screening,
  type ScreeningInput,
  type ServerHealth,
  type Ride,
  type RideTotal,
  ridesOn,
  sampleRideTotals,
  type Forecast,
  sampleForecast,
  addDays,
  type Drill,
  type EmergencyPlan,
  exceptionProblems,
  type OpeningException,
  type OpeningPeriod,
  type ParkInfo,
  type ParkTexts,
  type Price,
  sampleParkInfo,
  SAMPLE_IDS,
  weekProblems,
  type ErrorReport,
  SAMPLE_PLAN,
  type EquipmentCheck,
  type EquipmentItem,
  type Incident,
  type IncidentNote,
  type InspectionPlan,
  type InspectionRecord,
  mayHold,
  parkDay,
  type Qualification,
  sampleRegister,
  type ActivitySetting,
  ALL_PERMISSIONS,
  type CheckEvent,
  type Credentials,
  type Me,
  normalizeSignInName,
  type AppPermission,
  type Role,
  type RoleAccess,
  type StaffMember,
  type ChecklistItem,
  type ChecklistKind,
  type Duty,
  type Localized,
  sampleDay,
  type WindReading,
} from '@ah/products/gabes/domain';
import type {
  ActivityInput,
  EquipmentInput,
  IncidentLog,
  IncidentReport,
  NewStaff,
  ParkDay,
  ParkRegister,
  ParkRemote,
  PlanInput,
  ScreeningLog,
} from './park-remote';
import { RemoteError } from './remote-error';

/**
 * The made-up park, kept in memory: the build with no server (ADR-0035,
 * demo first). Checks behave as the server's will: one per id, never
 * edited. A "no signal" switch shows what the phone does offline.
 */
export class DemoParkRemote implements ParkRemote {
  readonly isDemo = true;
  private day: ParkDay;
  private online = true;
  private nextItem = 0;
  private members: StaffMember[];
  private demoRoles: Role[] = DEMO_ROLES.map((r) => ({ ...r }));
  private access: RoleAccess[] = DEMO_ACCESS.map((a) => ({
    ...a,
    permissions: [...a.permissions],
  }));
  private settings: ActivitySetting[];
  private kept: ParkRegister;
  private nextId = 0;
  private log: { incidents: Incident[]; notes: IncidentNote[] } = {
    incidents: [],
    notes: [],
  };
  private photoBytes = new Map<string, ArrayBuffer>();
  private nextActivity = 0;
  private plan: EmergencyPlan = SAMPLE_PLAN;
  private drillLog: Drill[];
  private cinema: { screenings: Screening[]; counts: DoorCount[] };
  private nextScreening = 0;
  private errors: ErrorReport[] = [];
  private info: ParkInfo;
  private rideLog: Ride[] = [];
  private pastRides: RideTotal[];

  constructor(
    private readonly now: () => Date = () => new Date(),
    private readonly delayMs = 0,
  ) {
    const register = sampleRegister(now());
    this.kept = { ...register, wear: [] };
    this.day = {
      ...sampleDay(now()),
      plans: register.plans,
      rides: [],
      inspections: register.inspections,
    };
    this.settings = this.day.activities.map((a) => ({ ...a, active: true }));
    this.cinema = sampleScreenings(now());
    this.info = sampleParkInfo(now(), SAMPLE_IDS);
    this.pastRides = sampleRideTotals(parkDay(now()), this.day.activities);
    // A morning's taps at the zipline so far.
    const morning = Date.parse(`${parkDay(now())}T08:00:00Z`);
    this.rideLog = Array.from({ length: 12 }, (_, i) => ({
      id: `demo-ride-${i + 1}`,
      activityId: SAMPLE_IDS.zipline,
      delta: 1 as const,
      at: new Date(
        Math.min(morning + i * 600_000, now().getTime()),
      ).toISOString(),
      by: 'demo-staff-1',
    }));
    // One made-up drill, five weeks ago, at the zip line.
    this.drillLog = [
      {
        id: 'demo-drill-1',
        doneOn: addDays(parkDay(now()), -35),
        activityId: this.day.activities[0]?.id ?? null,
        scenario: 'Demo: rider stopped mid-line, brought back to the tower',
        participants: ['demo-staff-1', 'demo-staff-3'],
        minutes: 14,
        notes: null,
        by: 'demo-staff-1',
      },
    ];
    this.members = this.day.staff.map((s, i) => ({
      id: s.id,
      fullName: s.fullName,
      roleId: i === 0 ? 'owner' : 'operator',
      active: true,
      signInName: normalizeSignInName(s.fullName.split(' ')[0] ?? s.id),
    }));
  }

  /** The demo's "no signal" switch. */
  setOnline(online: boolean): void {
    this.online = online;
  }

  /** Today as last loaded: a phone with no signal still shows it. */
  async today(): Promise<ParkDay> {
    await this.wait();
    const today = parkDay(this.now());
    return {
      ...this.day,
      rides: this.rideLog.filter((r) => parkDay(new Date(r.at)) === today),
    };
  }

  async recordCheck(check: CheckEvent): Promise<void> {
    await this.wait();
    this.ensureOnline();
    if (this.day.checks.some((c) => c.id === check.id)) return;
    this.day = { ...this.day, checks: [...this.day.checks, check] };
  }

  async recordWind(reading: WindReading): Promise<void> {
    await this.wait();
    this.ensureOnline();
    if (this.day.wind.some((w) => w.id === reading.id)) return;
    this.day = { ...this.day, wind: [...this.day.wind, reading] };
  }

  /** The demo keeps one day: the rota saved is today's. */
  async saveRota(day: string, duties: readonly Duty[]): Promise<void> {
    await this.wait();
    this.ensureOnline();
    const posts = new Set<string>();
    for (const d of duties) {
      const activity = this.day.activities.find((a) => a.id === d.activityId);
      if (
        !activity ||
        !mayHold(d.staffId, activity, d.role, this.day.qualifications, day)
      ) {
        // As the database's trigger does.
        throw new RemoteError('rejected', `not-qualified: ${d.role}`);
      }
      const key = `${d.activityId}|${d.staffId}`;
      if (posts.has(key)) {
        // As the database's unique key does (one person, one post).
        throw new RemoteError('rejected', 'One person holds two posts');
      }
      posts.add(key);
    }
    this.day = { ...this.day, duties: [...duties] };
  }

  async saveChecklist(
    activityId: string,
    kind: ChecklistKind,
    lines: readonly Localized[],
  ): Promise<readonly ChecklistItem[]> {
    await this.wait();
    this.ensureOnline();
    const items: ChecklistItem[] = lines.map((text, position) => ({
      id: `demo-item-${++this.nextItem}`,
      activityId,
      kind,
      position,
      text,
    }));
    this.day = {
      ...this.day,
      checklists: [
        ...this.day.checklists.filter(
          (i) => !(i.activityId === activityId && i.kind === kind),
        ),
        ...items,
      ],
    };
    return items;
  }

  async register(): Promise<ParkRegister> {
    return { ...this.kept, wear: this.wear() };
  }

  /** Rides since each limited item's last pass: past days, then today's. */
  private wear(): ParkRegister['wear'] {
    return this.kept.equipment
      .filter((e) => e.checkEveryRides !== null && e.activityId !== null)
      .map((e) => {
        const lastPass = this.kept.equipmentChecks
          .filter((c) => c.equipmentId === e.id && c.passed)
          .map((c) => c.at)
          .sort()
          .at(-1);
        const since = lastPass ? parkDay(new Date(lastPass)) : '';
        const past = this.pastRides
          .filter((t) => t.activityId === e.activityId && t.day > since)
          .reduce((sum, t) => sum + t.rides, 0);
        const today = this.rideLog
          .filter(
            (r) =>
              r.activityId === e.activityId && (!lastPass || r.at > lastPass),
          )
          .reduce((sum, r) => sum + r.delta, 0);
        return { equipmentId: e.id, ridesSinceCheck: past + today };
      });
  }

  /** Refused as the database would: an undo needs a ride that day. */
  async recordRide(ride: Ride): Promise<void> {
    await this.wait();
    this.ensureOnline();
    if (this.rideLog.some((r) => r.id === ride.id)) return;
    const day = parkDay(new Date(ride.at));
    if (ride.delta < 0 && ridesOn(ride.activityId, day, this.rideLog) <= 0) {
      throw new RemoteError('rejected', 'no-ride-to-undo');
    }
    this.rideLog = [...this.rideLog, ride];
  }

  async rideTotals(fromDay: string, toDay: string): Promise<RideTotal[]> {
    await this.wait();
    this.ensureOnline();
    const today = parkDay(this.now());
    const taps = this.day.activities
      .map((a) => ({
        day: today,
        activityId: a.id,
        rides: ridesOn(a.id, today, this.rideLog),
      }))
      .filter((t) => t.rides !== 0);
    return [...this.pastRides, ...taps].filter(
      (t) => t.day >= fromDay && t.day <= toDay,
    );
  }

  async saveEquipment(input: EquipmentInput): Promise<EquipmentItem> {
    await this.wait();
    this.ensureOnline();
    const others = this.kept.equipment.filter((e) => e.id !== input.id);
    if (others.some((e) => e.label === input.label)) {
      // As the database's unique key does.
      throw new RemoteError('rejected', 'duplicate key value: label');
    }
    const existing = this.kept.equipment.find((e) => e.id === input.id);
    const saved: EquipmentItem = {
      ...input,
      id: input.id ?? `demo-eq-new-${++this.nextId}`,
      retired: existing?.retired ?? false,
    };
    this.kept = {
      ...this.kept,
      equipment: existing
        ? this.kept.equipment.map((e) => (e.id === saved.id ? saved : e))
        : [...this.kept.equipment, saved],
    };
    return saved;
  }

  async setEquipmentRetired(id: string, retired: boolean): Promise<void> {
    await this.wait();
    this.ensureOnline();
    this.kept = {
      ...this.kept,
      equipment: this.kept.equipment.map((e) =>
        e.id === id ? { ...e, retired } : e,
      ),
    };
  }

  async recordEquipmentCheck(check: EquipmentCheck): Promise<void> {
    await this.wait();
    this.ensureOnline();
    if (this.kept.equipmentChecks.some((c) => c.id === check.id)) return;
    this.kept = {
      ...this.kept,
      equipmentChecks: [...this.kept.equipmentChecks, check],
    };
  }

  async savePlan(input: PlanInput): Promise<InspectionPlan> {
    await this.wait();
    this.ensureOnline();
    const existing = this.kept.plans.find((p) => p.id === input.id);
    const saved: InspectionPlan = {
      ...input,
      id: input.id ?? `demo-plan-new-${++this.nextId}`,
    };
    this.kept = {
      ...this.kept,
      plans: existing
        ? this.kept.plans.map((p) => (p.id === saved.id ? saved : p))
        : [...this.kept.plans, saved],
    };
    this.day = { ...this.day, plans: this.kept.plans };
    return saved;
  }

  async recordInspection(record: InspectionRecord): Promise<void> {
    await this.wait();
    this.ensureOnline();
    if (this.kept.inspections.some((r) => r.id === record.id)) return;
    this.kept = {
      ...this.kept,
      inspections: [...this.kept.inspections, record],
    };
    this.day = { ...this.day, inspections: this.kept.inspections };
  }

  async incidents(): Promise<IncidentLog> {
    return this.log;
  }

  async reportIncident(report: IncidentReport): Promise<void> {
    await this.wait();
    this.ensureOnline();
    if (!this.log.incidents.some((i) => i.id === report.id)) {
      this.log = {
        ...this.log,
        incidents: [...this.log.incidents, report.incident],
      };
    }
    for (const photo of report.photos) {
      this.photoBytes.set(photo.path, photo.bytes);
    }
  }

  /** A data URL: the demo has no storage to sign links for. */
  async incidentPhotoUrl(path: string): Promise<string> {
    const bytes = this.photoBytes.get(path);
    if (!bytes) throw new RemoteError('rejected', 'not-found');
    let text = '';
    for (const b of new Uint8Array(bytes)) text += String.fromCharCode(b);
    return `data:image/jpeg;base64,${btoa(text)}`;
  }

  async addIncidentNote(note: IncidentNote): Promise<void> {
    await this.wait();
    this.ensureOnline();
    if (this.log.notes.some((n) => n.id === note.id)) return;
    this.log = { ...this.log, notes: [...this.log.notes, note] };
  }

  async recordQualification(q: Qualification): Promise<void> {
    await this.wait();
    this.ensureOnline();
    if (q.issuedOn > parkDay(new Date())) {
      throw new RemoteError('rejected', 'row-level security: future');
    }
    if (this.day.qualifications.some((x) => x.id === q.id)) return;
    this.day = {
      ...this.day,
      qualifications: [...this.day.qualifications, { ...q, withdrawn: false }],
    };
  }

  async withdrawQualification(id: string): Promise<void> {
    await this.wait();
    this.ensureOnline();
    const q = this.day.qualifications.find((x) => x.id === id);
    if (!q || q.withdrawn) throw new RemoteError('rejected', 'not-allowed');
    this.day = {
      ...this.day,
      qualifications: this.day.qualifications.map((x) =>
        x.id === id ? { ...x, withdrawn: true } : x,
      ),
    };
  }

  async parkInfo(): Promise<ParkInfo> {
    await this.wait();
    this.ensureOnline();
    return this.info;
  }

  async savePrices(prices: readonly Price[]): Promise<void> {
    await this.wait();
    this.ensureOnline();
    this.info = { ...this.info, prices: [...prices] };
  }

  /** Refused as the database would: overlaps, past days, bad times. */
  async saveOpeningHours(
    week: readonly OpeningPeriod[],
    exceptions: readonly OpeningException[],
  ): Promise<void> {
    await this.wait();
    this.ensureOnline();
    const today = parkDay(this.now());
    if (
      weekProblems(week).length > 0 ||
      exceptionProblems(exceptions, today).length > 0
    ) {
      throw new RemoteError('rejected', 'Hours refused (demo)');
    }
    this.info = {
      ...this.info,
      week: [...week],
      exceptions: [
        ...this.info.exceptions.filter((x) => x.day < today),
        ...exceptions,
      ],
    };
  }

  async saveParkTexts(texts: ParkTexts): Promise<void> {
    await this.wait();
    this.ensureOnline();
    this.info = { ...this.info, texts: { ...texts } };
  }

  async emergencyPlan(): Promise<EmergencyPlan> {
    await this.wait();
    this.ensureOnline();
    return this.plan;
  }

  async saveEmergencyPlan(
    plan: Pick<EmergencyPlan, 'sections' | 'contacts'>,
  ): Promise<void> {
    await this.wait();
    this.ensureOnline();
    this.plan = { ...plan, updatedAt: new Date().toISOString() };
  }

  async drills(): Promise<readonly Drill[]> {
    await this.wait();
    this.ensureOnline();
    // Newest day first; on the same day, the one saved last first.
    return [...this.drillLog]
      .reverse()
      .sort((a, b) => b.doneOn.localeCompare(a.doneOn));
  }

  async recordDrill(drill: Drill): Promise<void> {
    await this.wait();
    this.ensureOnline();
    if (drill.doneOn > parkDay(new Date())) {
      throw new RemoteError('rejected', 'row-level security: future');
    }
    if (this.drillLog.some((d) => d.id === drill.id)) return;
    this.drillLog = [...this.drillLog, drill];
  }

  async screenings(): Promise<ScreeningLog> {
    await this.wait();
    this.ensureOnline();
    return { ...this.cinema };
  }

  async saveScreening(input: ScreeningInput): Promise<Screening> {
    await this.wait();
    this.ensureOnline();
    const existing = this.cinema.screenings.find((s) => s.id === input.id);
    const saved: Screening = {
      ...input,
      id: existing?.id ?? `demo-screening-new-${++this.nextScreening}`,
      cancelled: existing?.cancelled ?? false,
    };
    this.cinema = {
      ...this.cinema,
      screenings: existing
        ? this.cinema.screenings.map((s) => (s.id === saved.id ? saved : s))
        : [...this.cinema.screenings, saved],
    };
    return saved;
  }

  async setScreeningCancelled(id: string, cancelled: boolean): Promise<void> {
    await this.wait();
    this.ensureOnline();
    this.cinema = {
      ...this.cinema,
      screenings: this.cinema.screenings.map((s) =>
        s.id === id ? { ...s, cancelled } : s,
      ),
    };
  }

  /** As the database's trigger does: licence, the day, the capacity. */
  async recordDoorCount(count: DoorCount): Promise<void> {
    await this.wait();
    this.ensureOnline();
    if (this.cinema.counts.some((c) => c.id === count.id)) return;
    const show = this.cinema.screenings.find((s) => s.id === count.screeningId);
    if (!show) throw new RemoteError('rejected', 'not-found');
    const problem = doorProblem(
      show,
      headcount(show.id, this.cinema.counts),
      count.delta,
      parkDay(new Date()),
    );
    if (problem) throw new RemoteError('rejected', `door-closed: ${problem}`);
    this.cinema = { ...this.cinema, counts: [...this.cinema.counts, count] };
  }

  async reportError(report: ErrorReport): Promise<void> {
    await this.wait();
    this.ensureOnline();
    if (!this.errors.some((e) => e.id === report.id)) {
      this.errors = [...this.errors, report];
    }
  }

  async errorReports(since: string): Promise<ErrorReport[]> {
    await this.wait();
    this.ensureOnline();
    return this.errors
      .filter((e) => e.at >= since)
      .sort((a, b) => b.at.localeCompare(a.at));
  }

  /** A few made-up changes, newest first. */
  async auditLog(
    beforeId: number | null,
    limit: number,
    table: string | null = null,
  ): Promise<AuditEntry[]> {
    await this.wait();
    this.ensureOnline();
    const hour = 3_600_000;
    const ago = (h: number) => new Date(Date.now() - h * hour).toISOString();
    const zip = this.day.activities[0];
    const all: AuditEntry[] = [
      {
        id: 3,
        at: ago(1),
        actorId: 'demo-staff-1',
        actorName: 'Yassine B.',
        table: 'activity',
        action: 'update',
        rowKey: zip?.id ?? null,
        subject: zip?.name ?? null,
        before: { wind_limit_kmh: 35 },
        after: { wind_limit_kmh: 30 },
      },
      {
        id: 2,
        at: ago(5),
        actorId: 'demo-staff-1',
        actorName: 'Yassine B.',
        table: 'qualification',
        action: 'insert',
        rowKey: 'demo-qualification-9',
        subject: 'demo-staff-5',
        before: null,
        after: {
          staff_id: 'demo-staff-5',
          kind: 'climbing-instructor',
          issued_on: '2026-10-02',
          valid_until: '2028-10-01',
        },
      },
      {
        id: 1,
        at: ago(26),
        actorId: null,
        actorName: null,
        table: 'staff',
        action: 'insert',
        rowKey: 'demo-staff-6',
        subject: 'Rim D.',
        before: null,
        after: { full_name: 'Rim D.', role_id: 'operator', active: true },
      },
    ];
    return all
      .filter((e) => beforeId === null || e.id < beforeId)
      .filter((e) => table === null || e.table === table)
      .slice(0, limit);
  }

  /** A made-up sea breeze, windy enough tomorrow to stop the zipline. */
  async forecast(): Promise<Forecast> {
    await this.wait();
    this.ensureOnline();
    return sampleForecast(this.now());
  }

  /** Made-up sizes; a backup from early this morning. */
  async systemHealth(): Promise<ServerHealth> {
    await this.wait();
    this.ensureOnline();
    let photos = 0;
    for (const bytes of this.photoBytes.values()) photos += bytes.byteLength;
    const morning = new Date();
    morning.setUTCHours(1, 30, 0, 0);
    if (morning > new Date()) morning.setUTCDate(morning.getUTCDate() - 1);
    return {
      databaseBytes: 38_400_000,
      storageBytes: 212_000_000 + photos,
      lastBackup: { finishedAt: morning.toISOString(), sizeBytes: 2_400_000 },
    };
  }

  async activitySettings(): Promise<readonly ActivitySetting[]> {
    return this.settings;
  }

  async saveActivity(input: ActivityInput): Promise<ActivitySetting> {
    await this.wait();
    this.ensureOnline();
    const existing = this.settings.find((a) => a.id === input.id);
    const saved: ActivitySetting = {
      ...input,
      id: input.id ?? `demo-activity-${++this.nextActivity}`,
      active: existing?.active ?? true,
    };
    this.settings = existing
      ? this.settings.map((a) => (a.id === saved.id ? saved : a))
      : [...this.settings, saved];
    this.syncActivities();
    return saved;
  }

  async setActivityActive(id: string, active: boolean): Promise<void> {
    await this.wait();
    this.ensureOnline();
    this.settings = this.settings.map((a) =>
      a.id === id ? { ...a, active } : a,
    );
    this.syncActivities();
  }

  /** Today's activities are the active ones, as the server's are. */
  private syncActivities(): void {
    this.day = {
      ...this.day,
      activities: this.settings
        .filter((a) => a.active)
        .map(({ active: _active, ...a }): Activity => a),
    };
  }

  /** The demo's person is its first made-up owner, allowed everything. */
  async me(): Promise<Me | null> {
    const first = this.members[0];
    return first
      ? {
          staffId: first.id,
          fullName: first.fullName,
          roleId: first.roleId,
          permissions: ALL_PERMISSIONS,
        }
      : null;
  }

  async staffList(): Promise<readonly StaffMember[]> {
    return this.members;
  }

  async roles(): Promise<readonly Role[]> {
    return this.demoRoles;
  }

  async rolePermissions(): Promise<readonly RoleAccess[]> {
    return this.access;
  }

  async setStaffRole(staffId: string, roleId: string): Promise<void> {
    await this.wait();
    this.ensureOnline();
    if (!this.demoRoles.some((r) => r.id === roleId)) {
      throw new RemoteError('rejected', 'not-found');
    }
    const target = this.members.find((m) => m.id === staffId);
    const locked = this.demoRoles.find((r) => r.id === target?.roleId)?.locked;
    const others = this.members.some(
      (m) => m.id !== staffId && m.active && m.roleId === target?.roleId,
    );
    if (target?.active && locked && roleId !== target.roleId && !others) {
      // As the database's guard does: one active owner always remains.
      throw new RemoteError('rejected', 'last-owner');
    }
    this.members = this.members.map((m) =>
      m.id === staffId ? { ...m, roleId } : m,
    );
  }

  async setRolePermission(
    roleId: string,
    permission: AppPermission,
    granted: boolean,
  ): Promise<void> {
    await this.wait();
    this.ensureOnline();
    this.refuseLocked(roleId);
    this.access = this.access.map((a) =>
      a.roleId !== roleId
        ? a
        : {
            ...a,
            permissions: granted
              ? [...new Set([...a.permissions, permission])]
              : a.permissions.filter((p) => p !== permission),
          },
    );
  }

  async createRole(id: string, name: Localized): Promise<void> {
    await this.wait();
    this.ensureOnline();
    if (this.demoRoles.some((r) => r.id === id)) {
      throw new RemoteError('rejected', 'role-taken');
    }
    this.demoRoles = [...this.demoRoles, { id, name, locked: false }];
    this.access = [...this.access, { roleId: id, permissions: [] }];
  }

  async renameRole(id: string, name: Localized): Promise<void> {
    await this.wait();
    this.ensureOnline();
    this.demoRoles = this.demoRoles.map((r) =>
      r.id === id ? { ...r, name } : r,
    );
  }

  async deleteRole(id: string): Promise<void> {
    await this.wait();
    this.ensureOnline();
    this.refuseLocked(id);
    if (this.members.some((m) => m.roleId === id)) {
      throw new RemoteError('rejected', 'role-in-use');
    }
    this.demoRoles = this.demoRoles.filter((r) => r.id !== id);
    this.access = this.access.filter((a) => a.roleId !== id);
  }

  /** As the database's guard: the locked role keeps every permission. */
  private refuseLocked(roleId: string): void {
    if (this.demoRoles.find((r) => r.id === roleId)?.locked) {
      throw new RemoteError('rejected', 'locked');
    }
  }

  async createStaff(input: NewStaff): Promise<Credentials> {
    await this.wait();
    this.ensureOnline();
    const signInName = normalizeSignInName(input.signInName);
    if (this.members.some((m) => m.signInName === signInName)) {
      throw new RemoteError('rejected', 'name-taken');
    }
    const id = `demo-staff-${this.members.length + 1}`;
    this.members = [
      ...this.members,
      {
        id,
        fullName: input.fullName,
        roleId: input.roleId,
        active: true,
        signInName,
      },
    ];
    this.day = {
      ...this.day,
      staff: [...this.day.staff, { id, fullName: input.fullName }],
    };
    return { staffId: id, signInName, temporaryPassword: DEMO_PASSWORD };
  }

  async resetPassword(staffId: string): Promise<Credentials> {
    await this.wait();
    this.ensureOnline();
    const member = this.members.find((m) => m.id === staffId);
    if (!member) throw new RemoteError('rejected', 'not-found');
    return {
      staffId,
      signInName: member.signInName,
      temporaryPassword: DEMO_PASSWORD,
    };
  }

  async setStaffActive(staffId: string, active: boolean): Promise<void> {
    await this.wait();
    this.ensureOnline();
    const owners = this.members.filter(
      (m) => m.roleId === 'owner' && m.active && m.id !== staffId,
    );
    const target = this.members.find((m) => m.id === staffId);
    if (target?.roleId === 'owner' && !active && owners.length === 0) {
      // As the database's guard does: one active owner always remains.
      throw new RemoteError('rejected', 'last-owner');
    }
    this.members = this.members.map((m) =>
      m.id === staffId ? { ...m, active } : m,
    );
    // Today's staff are the active ones, as the server's are.
    this.day = {
      ...this.day,
      staff: this.members
        .filter((m) => m.active)
        .map((m) => ({ id: m.id, fullName: m.fullName })),
    };
  }

  private ensureOnline(): void {
    if (!this.online) throw new RemoteError('offline', 'No signal (demo)');
  }

  private wait(): Promise<void> {
    return this.delayMs > 0
      ? new Promise((resolve) => setTimeout(resolve, this.delayMs))
      : Promise.resolve();
  }
}

/** The demo never makes real passwords. */
const DEMO_PASSWORD = 'demo-only-not-a-password';

const DEMO_ROLES: readonly Role[] = [
  {
    id: 'owner',
    name: { ar: 'المالك', fr: 'Propriétaire', en: 'Owner' },
    locked: true,
  },
  {
    id: 'supervisor',
    name: { ar: 'المشرف', fr: 'Superviseur', en: 'Supervisor' },
    locked: false,
  },
  {
    id: 'operator',
    name: { ar: 'المشغّل', fr: 'Opérateur', en: 'Operator' },
    locked: false,
  },
  {
    id: 'builder',
    name: {
      ar: 'عامل البناء',
      fr: 'Équipe de construction',
      en: 'Building crew',
    },
    locked: false,
  },
];

/** What each demo role may do: the database's seed, and the crew role. */
const DEMO_ACCESS: readonly RoleAccess[] = [
  { roleId: 'owner', permissions: ALL_PERMISSIONS },
  {
    roleId: 'supervisor',
    permissions: ['checks.record', 'checks.clear', 'wind.record'],
  },
  { roleId: 'operator', permissions: ['checks.record', 'wind.record'] },
  { roleId: 'builder', permissions: ['build.record'] },
];
