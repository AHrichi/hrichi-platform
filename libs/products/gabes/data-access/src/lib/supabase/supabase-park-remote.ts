import {
  type Activity,
  type ActivitySetting,
  type AuditEntry,
  type AuditFilter,
  deviceOf,
  type StaffSignIn,
  SYSTEM_ACTOR,
  type EquipmentCheck,
  type EquipmentItem,
  type EquipmentKind,
  type Incident,
  type IncidentKind,
  type IncidentNote,
  type InspectionKind,
  type InspectionPlan,
  type InspectionRecord,
  type ActivityKind,
  type AppPermission,
  type CheckEvent,
  type ChecklistAnswer,
  type ChecklistItem,
  type ChecklistKind,
  type CheckKind,
  type Credentials,
  type DoorCount,
  type Screening,
  type ScreeningInput,
  type ServerHealth,
  type Ride,
  type RideTotal,
  type Forecast,
  forecastFromServer,
  type Drill,
  type EmergencyPlan,
  type OpeningException,
  type OpeningPeriod,
  type ParkInfo,
  type ParkTexts,
  PARK_TEXT_KEYS,
  type ParkTextKey,
  type Price,
  type Weekday,
  type ErrorReport,
  type Duty,
  type DutyRole,
  type Localized,
  type Me,
  parkDay,
  type Qualification,
  type QualificationKind,
  type Role,
  type RoleAccess,
  type StaffMember,
  type WindReading,
} from '@ah/products/gabes/domain';
import type { SupabaseClient } from '@supabase/supabase-js';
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
} from '../park-remote';
import { RemoteError } from '../remote-error';
import { functionError } from './function-error';
import { callPostgrest } from './postgrest';

/**
 * How old a wind reading may be before it counts as missing, minutes. A
 * venue setting in the admin panel is still to come; until then, this.
 */
export const WIND_MAX_AGE_MINUTES = 60;

const ACTIVITY_COLUMNS =
  'id, kind, name, required_crew, wind_sensitive, wind_limit_kmh, active';

interface ActivityRow {
  id: string;
  kind: ActivityKind;
  name: Localized;
  required_crew: DutyRole[];
  wind_sensitive: boolean;
  wind_limit_kmh: number | string | null;
}

interface CheckRow {
  id: string;
  activity_id: string;
  kind: CheckKind;
  passed: boolean;
  at: string;
  recorded_by: string;
  note: string | null;
  answers: ChecklistAnswer[] | null;
}

interface WhoamiRow {
  staff_id: string;
  full_name: string;
  role_id: string;
  permissions: AppPermission[];
}

/**
 * The park on a Supabase project (ADR-0035). Every call runs as the signed-
 * in person, so row-level security decides what they read and write; the
 * app never holds a key that could do more. Failures are `RemoteError`s.
 */
export class SupabaseParkRemote implements ParkRemote {
  readonly isDemo = false;

  constructor(
    private readonly client: () => Promise<SupabaseClient>,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async today(): Promise<ParkDay> {
    const db = await this.client();
    const day = parkDay(this.now());
    // Gabès is UTC+1 all year (no daylight saving).
    const from = `${day}T00:00:00+01:00`;
    const [
      activities,
      staff,
      duties,
      checks,
      wind,
      items,
      plans,
      records,
      qualifications,
      rides,
    ] = await Promise.all([
      callPostgrest(
        db
          .from('activity')
          .select(
            'id, kind, name, required_crew, wind_sensitive, wind_limit_kmh',
          )
          .eq('active', true)
          .order('created_at')
          .order('id'),
      ),
      callPostgrest(
        db.from('staff').select('user_id, full_name').eq('active', true),
      ),
      callPostgrest(
        db.from('duty').select('activity_id, staff_id, role').eq('day', day),
      ),
      callPostgrest(
        db
          .from('check_event')
          .select(
            'id, activity_id, kind, passed, at, recorded_by, note, answers',
          )
          .gte('at', from)
          .order('at'),
      ),
      callPostgrest(
        db
          .from('wind_reading')
          .select('id, at, gust_kmh, recorded_by')
          .gte('at', from)
          .order('at'),
      ),
      callPostgrest(
        db
          .from('checklist_item')
          .select('id, activity_id, kind, position, text'),
      ),
      callPostgrest(db.from('inspection_plan').select(PLAN_COLUMNS)),
      callPostgrest(db.from('inspection_record').select(RECORD_COLUMNS)),
      callPostgrest(
        db
          .from('qualification')
          .select(QUALIFICATION_COLUMNS)
          .order('issued_on'),
      ),
      callPostgrest(
        db
          .from('ride')
          .select('id, activity_id, delta, at, recorded_by')
          .gte('at', from)
          .order('at'),
      ),
    ]);
    return {
      rides: (
        rides as {
          id: string;
          activity_id: string;
          delta: 1 | -1;
          at: string;
          recorded_by: string;
        }[]
      ).map((r) => ({
        id: r.id,
        activityId: r.activity_id,
        delta: r.delta,
        at: iso(r.at),
        by: r.recorded_by,
      })),
      activities: (activities as ActivityRow[]).map(toActivity),
      staff: (staff as { user_id: string; full_name: string }[]).map((s) => ({
        id: s.user_id,
        fullName: s.full_name,
      })),
      duties: (
        duties as { activity_id: string; staff_id: string; role: DutyRole }[]
      ).map((d) => ({
        activityId: d.activity_id,
        staffId: d.staff_id,
        role: d.role,
      })),
      checks: (checks as CheckRow[]).map(toCheck),
      wind: (
        wind as {
          id: string;
          at: string;
          gust_kmh: number | string;
          recorded_by: string;
        }[]
      ).map((w) => ({
        id: w.id,
        at: iso(w.at),
        gustKmh: Number(w.gust_kmh),
        by: w.recorded_by,
      })),
      windMaxAgeMinutes: WIND_MAX_AGE_MINUTES,
      plans: (plans as PlanRow[]).map(toPlan),
      inspections: (records as RecordRow[]).map(toRecord),
      qualifications: (qualifications as QualificationRow[]).map(
        toQualification,
      ),
      checklists: (
        items as {
          id: string;
          activity_id: string;
          kind: ChecklistKind;
          position: number;
          text: Localized;
        }[]
      ).map((i) => ({
        id: i.id,
        activityId: i.activity_id,
        kind: i.kind,
        position: i.position,
        text: i.text,
      })),
    };
  }

  /** Inserted once: a resend is `on conflict do nothing`. */
  async recordCheck(check: CheckEvent): Promise<void> {
    const db = await this.client();
    await callPostgrest(
      db.from('check_event').upsert(
        {
          id: check.id,
          activity_id: check.activityId,
          kind: check.kind,
          passed: check.passed,
          at: check.at,
          note: check.note ?? null,
          answers: check.answers ?? null,
          // Who made it, as made: RLS refuses it if that isn't the person
          // signed in now, so a shared phone never re-attributes a check.
          recorded_by: check.by,
        },
        { onConflict: 'id', ignoreDuplicates: true },
      ),
    );
  }

  async recordWind(reading: WindReading): Promise<void> {
    const db = await this.client();
    await callPostgrest(
      db.from('wind_reading').upsert(
        {
          id: reading.id,
          at: reading.at,
          gust_kmh: reading.gustKmh,
          recorded_by: reading.by,
        },
        { onConflict: 'id', ignoreDuplicates: true },
      ),
    );
  }

  async saveRota(day: string, duties: readonly Duty[]): Promise<void> {
    const db = await this.client();
    await callPostgrest(
      db.rpc('save_rota', {
        target_day: day,
        lines: duties.map((d) => ({
          activityId: d.activityId,
          staffId: d.staffId,
          role: d.role,
        })),
      }),
    );
  }

  async saveChecklist(
    activityId: string,
    kind: ChecklistKind,
    lines: readonly Localized[],
  ): Promise<readonly ChecklistItem[]> {
    const db = await this.client();
    const rows = (await callPostgrest(
      db.rpc('save_checklist', {
        target_activity: activityId,
        target_kind: kind,
        lines,
      }),
    )) as {
      id: string;
      activity_id: string;
      kind: ChecklistKind;
      position: number;
      text: Localized;
    }[];
    return rows.map((r) => ({
      id: r.id,
      activityId: r.activity_id,
      kind: r.kind,
      position: r.position,
      text: r.text,
    }));
  }

  async register(): Promise<ParkRegister> {
    const db = await this.client();
    const [items, checks, plans, records, wear] = await Promise.all([
      callPostgrest(
        db.from('equipment').select(EQUIPMENT_COLUMNS).order('label'),
      ),
      callPostgrest(
        db
          .from('equipment_check')
          .select('id, equipment_id, at, passed, note, recorded_by')
          .order('at'),
      ),
      callPostgrest(
        db.from('inspection_plan').select(PLAN_COLUMNS).order('created_at'),
      ),
      callPostgrest(
        db.from('inspection_record').select(RECORD_COLUMNS).order('done_on'),
      ),
      callPostgrest(db.rpc('equipment_wear')),
    ]);
    return {
      wear: (
        wear as { equipment_id: string; rides_since_check: number | string }[]
      ).map((w) => ({
        equipmentId: w.equipment_id,
        ridesSinceCheck: Number(w.rides_since_check),
      })),
      equipment: (items as EquipmentRow[]).map(toEquipment),
      equipmentChecks: (
        checks as {
          id: string;
          equipment_id: string;
          at: string;
          passed: boolean;
          note: string | null;
          recorded_by: string;
        }[]
      ).map((c) => ({
        id: c.id,
        equipmentId: c.equipment_id,
        at: iso(c.at),
        by: c.recorded_by,
        passed: c.passed,
        ...(c.note === null ? {} : { note: c.note }),
      })),
      plans: (plans as PlanRow[]).map(toPlan),
      inspections: (records as RecordRow[]).map(toRecord),
    };
  }

  async saveEquipment(input: EquipmentInput): Promise<EquipmentItem> {
    const db = await this.client();
    const row = {
      kind: input.kind,
      label: input.label,
      activity_id: input.activityId,
      check_every_days: input.checkEveryDays,
      check_every_rides: input.checkEveryRides,
      retire_on: input.retireOn,
    };
    const query =
      input.id === null
        ? db.from('equipment').insert(row)
        : db.from('equipment').update(row).eq('id', input.id);
    const rows = (await callPostgrest(
      query.select(EQUIPMENT_COLUMNS),
    )) as EquipmentRow[];
    const saved = rows[0];
    if (!saved) throw new RemoteError('rejected', 'not-allowed');
    return toEquipment(saved);
  }

  async setEquipmentRetired(id: string, retired: boolean): Promise<void> {
    const db = await this.client();
    const rows = (await callPostgrest(
      db.from('equipment').update({ retired }).eq('id', id).select('id'),
    )) as unknown[];
    if (rows.length === 0) throw new RemoteError('rejected', 'not-allowed');
  }

  async recordEquipmentCheck(check: EquipmentCheck): Promise<void> {
    const db = await this.client();
    await callPostgrest(
      db.from('equipment_check').upsert(
        {
          id: check.id,
          equipment_id: check.equipmentId,
          at: check.at,
          passed: check.passed,
          note: check.note ?? null,
          recorded_by: check.by,
        },
        { onConflict: 'id', ignoreDuplicates: true },
      ),
    );
  }

  async savePlan(input: PlanInput): Promise<InspectionPlan> {
    const db = await this.client();
    const row = {
      activity_id: input.activityId,
      kind: input.kind,
      title: input.title,
      every_days: input.everyDays,
      external: input.external,
      blocks_opening: input.blocksOpening,
    };
    const query =
      input.id === null
        ? db.from('inspection_plan').insert(row)
        : db.from('inspection_plan').update(row).eq('id', input.id);
    const rows = (await callPostgrest(query.select(PLAN_COLUMNS))) as PlanRow[];
    const saved = rows[0];
    if (!saved) throw new RemoteError('rejected', 'not-allowed');
    return toPlan(saved);
  }

  async recordInspection(record: InspectionRecord): Promise<void> {
    const db = await this.client();
    await callPostgrest(
      db.from('inspection_record').upsert(
        {
          id: record.id,
          plan_id: record.planId,
          done_on: record.doneOn,
          inspector: record.inspector,
          passed: record.passed,
          note: record.note ?? null,
          report_ref: record.reportRef ?? null,
          recorded_by: record.by,
        },
        { onConflict: 'id', ignoreDuplicates: true },
      ),
    );
  }

  /** Inserted once: a resend is `on conflict do nothing`. */
  async recordQualification(q: Qualification): Promise<void> {
    const db = await this.client();
    await callPostgrest(
      db.from('qualification').upsert(
        {
          id: q.id,
          staff_id: q.staffId,
          kind: q.kind,
          issued_on: q.issuedOn,
          valid_until: q.validUntil,
          issuer: q.issuer,
          reference: q.reference,
        },
        { onConflict: 'id', ignoreDuplicates: true },
      ),
    );
  }

  async withdrawQualification(id: string): Promise<void> {
    const db = await this.client();
    const rows = (await callPostgrest(
      db
        .from('qualification')
        .update({ withdrawn: true })
        .eq('id', id)
        .select('id'),
    )) as unknown[];
    if (rows.length === 0) throw new RemoteError('rejected', 'not-allowed');
  }

  async parkInfo(): Promise<ParkInfo> {
    const db = await this.client();
    const [prices, periods, exceptions, texts] = await Promise.all([
      callPostgrest(
        db
          .from('price')
          .select('id, activity_id, name, amount_millimes')
          .eq('retired', false)
          .order('position'),
      ),
      callPostgrest(
        db
          .from('opening_period')
          .select('weekday, opens, closes')
          .order('weekday')
          .order('position'),
      ),
      callPostgrest(
        db
          .from('opening_exception')
          .select('day, closed, opens, closes, note')
          .order('day'),
      ),
      callPostgrest(db.from('park_text').select('key, body')),
    ]);
    // Postgres gives "09:00:00"; the app keeps "09:00".
    const clock = (t: string | null) => (t === null ? null : t.slice(0, 5));
    const textRows = texts as { key: string; body: Localized }[];
    const kept: Partial<Record<ParkTextKey, Localized>> = {};
    for (const r of textRows) {
      if ((PARK_TEXT_KEYS as readonly string[]).includes(r.key)) {
        kept[r.key as ParkTextKey] = r.body;
      }
    }
    return {
      prices: (
        prices as {
          id: string;
          activity_id: string | null;
          name: Localized;
          amount_millimes: number;
        }[]
      ).map((r) => ({
        id: r.id,
        activityId: r.activity_id,
        name: r.name,
        amountMillimes: r.amount_millimes,
      })),
      week: (
        periods as { weekday: number; opens: string; closes: string }[]
      ).map((r) => ({
        weekday: r.weekday as Weekday,
        opens: clock(r.opens) as string,
        closes: clock(r.closes) as string,
      })),
      exceptions: (
        exceptions as {
          day: string;
          closed: boolean;
          opens: string | null;
          closes: string | null;
          note: Localized | null;
        }[]
      ).map((r) => ({
        day: r.day,
        closed: r.closed,
        opens: clock(r.opens),
        closes: clock(r.closes),
        note: r.note,
      })),
      texts: kept,
    };
  }

  async savePrices(prices: readonly Price[]): Promise<void> {
    const db = await this.client();
    await callPostgrest(db.rpc('save_prices', { lines: prices }));
  }

  async saveOpeningHours(
    week: readonly OpeningPeriod[],
    exceptions: readonly OpeningException[],
  ): Promise<void> {
    const db = await this.client();
    await callPostgrest(
      db.rpc('save_opening_hours', { periods: week, exceptions }),
    );
  }

  async saveParkTexts(texts: ParkTexts): Promise<void> {
    const db = await this.client();
    await callPostgrest(db.rpc('save_park_texts', { texts }));
  }

  async emergencyPlan(): Promise<EmergencyPlan> {
    const db = await this.client();
    const [sections, contacts] = await Promise.all([
      callPostgrest(
        db
          .from('emergency_section')
          .select('title, body, updated_at')
          .order('position'),
      ),
      callPostgrest(
        db
          .from('emergency_contact')
          .select('name, phone, updated_at')
          .order('position'),
      ),
    ]);
    const s = sections as {
      title: Localized;
      body: Localized;
      updated_at: string;
    }[];
    const c = contacts as {
      name: Localized;
      phone: string;
      updated_at: string;
    }[];
    const times = [...s, ...c].map((r) => iso(r.updated_at)).sort();
    return {
      sections: s.map((r) => ({ title: r.title, body: r.body })),
      contacts: c.map((r) => ({ name: r.name, phone: r.phone })),
      updatedAt: times.at(-1) ?? null,
    };
  }

  async saveEmergencyPlan(
    plan: Pick<EmergencyPlan, 'sections' | 'contacts'>,
  ): Promise<void> {
    const db = await this.client();
    await callPostgrest(
      db.rpc('save_emergency_plan', {
        sections: plan.sections,
        contacts: plan.contacts,
      }),
    );
  }

  async drills(): Promise<readonly Drill[]> {
    const db = await this.client();
    const rows = (await callPostgrest(
      db
        .from('drill')
        .select(
          'id, done_on, activity_id, scenario, participants, minutes, notes, recorded_by',
        )
        .order('done_on', { ascending: false })
        // The same day: the one saved last first.
        .order('received_at', { ascending: false }),
    )) as {
      id: string;
      done_on: string;
      activity_id: string | null;
      scenario: string;
      participants: string[];
      minutes: number | null;
      notes: string | null;
      recorded_by: string;
    }[];
    return rows.map((r) => ({
      id: r.id,
      doneOn: r.done_on,
      activityId: r.activity_id,
      scenario: r.scenario,
      participants: r.participants,
      minutes: r.minutes,
      notes: r.notes,
      by: r.recorded_by,
    }));
  }

  /** Inserted once: a resend is `on conflict do nothing`. */
  async recordDrill(drill: Drill): Promise<void> {
    const db = await this.client();
    await callPostgrest(
      db.from('drill').upsert(
        {
          id: drill.id,
          done_on: drill.doneOn,
          activity_id: drill.activityId,
          scenario: drill.scenario,
          participants: drill.participants,
          minutes: drill.minutes,
          notes: drill.notes,
          recorded_by: drill.by,
        },
        { onConflict: 'id', ignoreDuplicates: true },
      ),
    );
  }

  async screenings(): Promise<ScreeningLog> {
    const db = await this.client();
    const [screenings, counts] = await Promise.all([
      callPostgrest(
        db.from('screening').select(SCREENING_COLUMNS).order('starts_at'),
      ),
      callPostgrest(
        db
          .from('door_count')
          .select('id, screening_id, delta, at, recorded_by')
          .order('at'),
      ),
    ]);
    return {
      screenings: (screenings as ScreeningRow[]).map(toScreening),
      counts: (
        counts as {
          id: string;
          screening_id: string;
          delta: 1 | -1;
          at: string;
          recorded_by: string;
        }[]
      ).map((c) => ({
        id: c.id,
        screeningId: c.screening_id,
        delta: c.delta,
        at: iso(c.at),
        by: c.recorded_by,
      })),
    };
  }

  async saveScreening(input: ScreeningInput): Promise<Screening> {
    const db = await this.client();
    const row = {
      title: input.title,
      starts_at: input.startsAt,
      capacity: input.capacity,
      licence_ref: input.licenceRef,
      licence_note: input.licenceNote,
    };
    const query =
      input.id === null
        ? db.from('screening').insert(row)
        : db.from('screening').update(row).eq('id', input.id);
    const rows = (await callPostgrest(
      query.select(SCREENING_COLUMNS),
    )) as ScreeningRow[];
    const saved = rows[0];
    if (!saved) throw new RemoteError('rejected', 'not-allowed');
    return toScreening(saved);
  }

  async setScreeningCancelled(id: string, cancelled: boolean): Promise<void> {
    const db = await this.client();
    const rows = (await callPostgrest(
      db.from('screening').update({ cancelled }).eq('id', id).select('id'),
    )) as unknown[];
    if (rows.length === 0) throw new RemoteError('rejected', 'not-allowed');
  }

  /** Inserted once: a resend is `on conflict do nothing`. */
  async recordRide(ride: Ride): Promise<void> {
    const db = await this.client();
    await callPostgrest(
      db.from('ride').upsert(
        {
          id: ride.id,
          activity_id: ride.activityId,
          delta: ride.delta,
          at: ride.at,
          recorded_by: ride.by,
        },
        { onConflict: 'id', ignoreDuplicates: true },
      ),
    );
  }

  async rideTotals(fromDay: string, toDay: string): Promise<RideTotal[]> {
    const db = await this.client();
    const rows = (await callPostgrest(
      db.rpc('ride_totals', { from_day: fromDay, to_day: toDay }),
    )) as { day: string; activity_id: string; rides: number | string }[];
    return rows.map((r) => ({
      day: r.day,
      activityId: r.activity_id,
      rides: Number(r.rides),
    }));
  }

  async recordDoorCount(count: DoorCount): Promise<void> {
    const db = await this.client();
    await callPostgrest(
      db.from('door_count').upsert(
        {
          id: count.id,
          screening_id: count.screeningId,
          delta: count.delta,
          at: count.at,
          recorded_by: count.by,
        },
        { onConflict: 'id', ignoreDuplicates: true },
      ),
    );
  }

  async auditLog(
    beforeId: number | null,
    limit: number,
    filter: string | AuditFilter | null = null,
  ): Promise<AuditEntry[]> {
    const f: AuditFilter =
      typeof filter === 'string' ? { tables: [filter] } : (filter ?? {});
    const db = await this.client();
    let query = db
      .from('audit_log')
      .select(
        'id, at, actor, actor_name, table_name, action, row_key, subject, before, after',
      )
      .order('id', { ascending: false })
      .limit(limit);
    if (beforeId !== null) query = query.lt('id', beforeId);
    if (f.tables?.length) query = query.in('table_name', [...f.tables]);
    if (f.actor === SYSTEM_ACTOR) query = query.is('actor', null);
    else if (f.actor) query = query.eq('actor', f.actor);
    if (f.since) query = query.gte('at', f.since);
    const rows = (await callPostgrest(query)) as {
      id: number;
      at: string;
      actor: string | null;
      actor_name: string | null;
      table_name: string;
      action: AuditEntry['action'];
      row_key: string | null;
      subject: unknown;
      before: Record<string, unknown> | null;
      after: Record<string, unknown> | null;
    }[];
    return rows.map((r) => ({
      id: r.id,
      at: iso(r.at),
      actorId: r.actor,
      actorName: r.actor_name,
      table: r.table_name,
      action: r.action,
      rowKey: r.row_key,
      subject: r.subject,
      before: r.before,
      after: r.after,
    }));
  }

  /**
   * Inserted once. A plain insert, since only the owner may read reports
   * back (an upsert would need that); a resend that finds its id already
   * stored counts as sent.
   */
  async reportError(report: ErrorReport): Promise<void> {
    const db = await this.client();
    try {
      await callPostgrest(
        db.from('error_report').insert({
          id: report.id,
          at: report.at,
          fingerprint: report.fingerprint,
          name: report.name,
          message: report.message,
          stack: report.stack,
          route: report.route,
          device: report.device,
          build: report.build,
        }),
      );
    } catch (error) {
      if (/duplicate key/i.test(String((error as Error).message))) return;
      throw error;
    }
  }

  async errorReports(since: string): Promise<ErrorReport[]> {
    const db = await this.client();
    const rows = (await callPostgrest(
      db
        .from('error_report')
        .select(
          'id, at, fingerprint, name, message, stack, route, device, build',
        )
        .gte('received_at', since)
        .order('received_at', { ascending: false })
        .limit(500),
    )) as {
      id: string;
      at: string;
      fingerprint: string;
      name: string;
      message: string;
      stack: string | null;
      route: string;
      device: string;
      build: string | null;
    }[];
    return rows.map((r) => ({ ...r, at: iso(r.at) }));
  }

  /** From the weather-forecast function, which keeps MET Norway's. */
  async forecast(): Promise<Forecast> {
    const db = await this.client();
    let reply: { data: unknown; error: unknown };
    try {
      reply = await db.functions.invoke('weather-forecast', {
        method: 'GET',
      });
    } catch (error) {
      throw new RemoteError('offline', String(error));
    }
    if (reply.error) throw await functionError(reply.error);
    return forecastFromServer(reply.data);
  }

  async signIns(): Promise<readonly StaffSignIn[]> {
    const db = await this.client();
    const rows = (await callPostgrest(db.rpc('team_sessions'))) as {
      staff_id: string;
      seen_at: string | null;
      seen_device: string | null;
      last_sign_in: string | null;
      one_time_password: boolean;
      password_at: string | null;
      password_how: string | null;
      devices: {
        id: string;
        since: string;
        last: string | null;
        device: string;
        mine: boolean;
      }[];
    }[];
    return rows.map((r) => ({
      staffId: r.staff_id,
      seenAt: r.seen_at ? iso(r.seen_at) : null,
      seenDevice: r.seen_device || null,
      lastSignIn: r.last_sign_in ? iso(r.last_sign_in) : null,
      oneTimePassword: r.one_time_password,
      passwordAt: r.password_at ? iso(r.password_at) : null,
      passwordHow:
        r.password_how === 'chosen' || r.password_how === 'reset'
          ? r.password_how
          : null,
      devices: (r.devices ?? []).map((d) => ({
        id: d.id,
        since: iso(d.since),
        last: d.last ? iso(d.last) : null,
        device: deviceOf(d.device ?? ''),
        mine: d.mine === true,
      })),
    }));
  }

  async iAmHere(device: string): Promise<void> {
    try {
      const db = await this.client();
      await callPostgrest(db.rpc('i_am_here', { device }));
    } catch {
      // Only a hint for the owner: never worth an error on this phone.
    }
  }

  async signOut(
    staffId: string,
    sessionId: string | null = null,
  ): Promise<number> {
    const db = await this.client();
    return Number(
      await callPostgrest(
        db.rpc('sign_out_staff', { target: staffId, one_session: sessionId }),
      ),
    );
  }

  async notePassword(staffId: string, how: 'chosen' | 'reset'): Promise<void> {
    const db = await this.client();
    await callPostgrest(db.rpc('note_password', { target: staffId, how }));
  }

  async systemHealth(): Promise<ServerHealth> {
    const db = await this.client();
    const h = (await callPostgrest(db.rpc('system_health'))) as {
      database_bytes: number | string;
      storage_bytes: number | string;
      last_backup: { finished_at: string; size_bytes: number | string } | null;
      tables?: {
        name: string;
        bytes: number | string;
        rows: number | string;
      }[];
      buckets?: {
        name: string;
        files: number | string;
        bytes: number | string;
      }[];
      connections?: number | string;
      max_connections?: number | string;
      counts?: Record<string, number | string>;
      version?: string;
    };
    const c = h.counts;
    return {
      databaseBytes: Number(h.database_bytes),
      storageBytes: Number(h.storage_bytes),
      lastBackup: h.last_backup
        ? {
            finishedAt: iso(h.last_backup.finished_at),
            sizeBytes: Number(h.last_backup.size_bytes),
          }
        : null,
      tables: h.tables?.map((t) => ({
        name: t.name,
        bytes: Number(t.bytes),
        rows: Number(t.rows),
      })),
      buckets: h.buckets?.map((b) => ({
        name: b.name,
        files: Number(b.files),
        bytes: Number(b.bytes),
      })),
      connections:
        h.connections === undefined ? undefined : Number(h.connections),
      maxConnections:
        h.max_connections === undefined ? undefined : Number(h.max_connections),
      counts: c
        ? {
            staff: Number(c['staff'] ?? 0),
            devices: Number(c['devices'] ?? 0),
            onNow: Number(c['on_now'] ?? 0),
            audit: Number(c['audit'] ?? 0),
            errorsWeek: Number(c['errors_week'] ?? 0),
            pushDevices: Number(c['push_devices'] ?? 0),
          }
        : undefined,
      version: h.version,
    };
  }

  async incidents(): Promise<IncidentLog> {
    const db = await this.client();
    const [incidents, notes] = await Promise.all([
      callPostgrest(
        db
          .from('incident')
          .select(
            'id, kind, activity_id, occurred_at, description, person_involved, first_aid, emergency_called, photos, reported_by',
          )
          .order('occurred_at', { ascending: false }),
      ),
      callPostgrest(
        db
          .from('incident_note')
          .select('id, incident_id, note, closes, at, recorded_by')
          .order('at'),
      ),
    ]);
    return {
      incidents: (incidents as IncidentRow[]).map(toIncident),
      notes: (
        notes as {
          id: string;
          incident_id: string;
          note: string;
          closes: boolean;
          at: string;
          recorded_by: string;
        }[]
      ).map((n) => ({
        id: n.id,
        incidentId: n.incident_id,
        note: n.note,
        closes: n.closes,
        at: iso(n.at),
        by: n.recorded_by,
      })),
    };
  }

  /**
   * The report first (the photo policy checks who wrote it), then each
   * photo. Both are idempotent, so a retry after a lost reply is safe.
   */
  async reportIncident(report: IncidentReport): Promise<void> {
    const db = await this.client();
    const i = report.incident;
    await callPostgrest(
      db.from('incident').upsert(
        {
          id: i.id,
          kind: i.kind,
          activity_id: i.activityId,
          occurred_at: i.occurredAt,
          description: i.description,
          person_involved: i.personInvolved,
          first_aid: i.firstAid,
          emergency_called: i.emergencyCalled,
          photos: i.photos,
          reported_by: i.by,
        },
        { onConflict: 'id', ignoreDuplicates: true },
      ),
    );
    for (const photo of report.photos) {
      let reply: { error: { message: string; statusCode?: string } | null };
      try {
        reply = (await db.storage
          .from(PHOTO_BUCKET)
          .upload(photo.path, photo.bytes, {
            contentType: 'image/jpeg',
            upsert: false,
          })) as typeof reply;
      } catch (error) {
        throw new RemoteError('offline', String(error));
      }
      const error = reply.error;
      // Already there from an earlier try: that photo is done.
      if (error && !/already exists|duplicate/i.test(error.message)) {
        throw new RemoteError(
          /fetch|network|load failed/i.test(error.message)
            ? 'offline'
            : 'rejected',
          error.message,
        );
      }
    }
  }

  async incidentPhotoUrl(path: string): Promise<string> {
    const db = await this.client();
    const { data, error } = await db.storage
      .from(PHOTO_BUCKET)
      .createSignedUrl(path, 3600);
    if (error || !data) {
      throw new RemoteError('rejected', error?.message ?? 'no-url');
    }
    return data.signedUrl;
  }

  async addIncidentNote(note: IncidentNote): Promise<void> {
    const db = await this.client();
    await callPostgrest(
      db.from('incident_note').upsert(
        {
          id: note.id,
          incident_id: note.incidentId,
          note: note.note,
          closes: note.closes,
          at: note.at,
          recorded_by: note.by,
        },
        { onConflict: 'id', ignoreDuplicates: true },
      ),
    );
  }

  async activitySettings(): Promise<readonly ActivitySetting[]> {
    const db = await this.client();
    const rows = (await callPostgrest(
      db
        .from('activity')
        .select(ACTIVITY_COLUMNS)
        .order('created_at')
        .order('id'),
    )) as (ActivityRow & { active: boolean })[];
    return rows.map((r) => ({ ...toActivity(r), active: r.active }));
  }

  async saveActivity(input: ActivityInput): Promise<ActivitySetting> {
    const db = await this.client();
    const row = {
      kind: input.kind,
      name: input.name,
      required_crew: input.requiredCrew,
      wind_sensitive: input.windSensitive,
      wind_limit_kmh: input.windLimitKmh,
    };
    const query =
      input.id === null
        ? db.from('activity').insert(row)
        : db.from('activity').update(row).eq('id', input.id);
    const rows = (await callPostgrest(
      query.select(ACTIVITY_COLUMNS),
    )) as (ActivityRow & { active: boolean })[];
    const saved = rows[0];
    // RLS hides a row it won't let you change: no row means "not allowed".
    if (!saved) throw new RemoteError('rejected', 'not-allowed');
    return { ...toActivity(saved), active: saved.active };
  }

  async setActivityActive(id: string, active: boolean): Promise<void> {
    const db = await this.client();
    const rows = (await callPostgrest(
      db.from('activity').update({ active }).eq('id', id).select('id'),
    )) as unknown[];
    if (rows.length === 0) throw new RemoteError('rejected', 'not-allowed');
  }

  async me(): Promise<Me | null> {
    const db = await this.client();
    const rows = (await callPostgrest(db.rpc('whoami'))) as WhoamiRow[];
    const row = rows[0];
    return row
      ? {
          staffId: row.staff_id,
          fullName: row.full_name,
          roleId: row.role_id,
          permissions: row.permissions,
        }
      : null;
  }

  async staffList(): Promise<readonly StaffMember[]> {
    const db = await this.client();
    const rows = (await callPostgrest(
      db
        .from('staff')
        .select('user_id, full_name, role_id, active, sign_in_name')
        .order('full_name'),
    )) as {
      user_id: string;
      full_name: string;
      role_id: string;
      active: boolean;
      sign_in_name: string | null;
    }[];
    return rows.map((r) => ({
      id: r.user_id,
      fullName: r.full_name,
      roleId: r.role_id,
      active: r.active,
      signInName: r.sign_in_name ?? '',
    }));
  }

  async roles(): Promise<readonly Role[]> {
    const db = await this.client();
    return (await callPostgrest(
      db.from('role').select('id, name, locked').order('id'),
    )) as Role[];
  }

  createStaff(input: NewStaff): Promise<Credentials> {
    return this.accounts({ action: 'create', ...input });
  }

  resetPassword(staffId: string): Promise<Credentials> {
    return this.accounts({ action: 'reset', staffId });
  }

  async setStaffActive(staffId: string, active: boolean): Promise<void> {
    const db = await this.client();
    const rows = (await callPostgrest(
      db
        .from('staff')
        .update({ active })
        .eq('user_id', staffId)
        .select('user_id'),
    )) as unknown[];
    // RLS hides a row it won't let you change: zero rows means "not allowed".
    if (rows.length === 0) throw new RemoteError('rejected', 'not-allowed');
  }

  async rolePermissions(): Promise<readonly RoleAccess[]> {
    const db = await this.client();
    const rows = (await callPostgrest(
      db.from('role_permission').select('role_id, permission'),
    )) as { role_id: string; permission: AppPermission }[];
    const byRole = new Map<string, AppPermission[]>();
    for (const r of rows) {
      byRole.set(r.role_id, [...(byRole.get(r.role_id) ?? []), r.permission]);
    }
    return [...byRole].map(([roleId, permissions]) => ({
      roleId,
      permissions,
    }));
  }

  async setStaffRole(staffId: string, roleId: string): Promise<void> {
    const db = await this.client();
    const rows = (await callPostgrest(
      db
        .from('staff')
        .update({ role_id: roleId })
        .eq('user_id', staffId)
        .select('user_id'),
    )) as unknown[];
    if (rows.length === 0) throw new RemoteError('rejected', 'not-allowed');
  }

  async setRolePermission(
    roleId: string,
    permission: AppPermission,
    granted: boolean,
  ): Promise<void> {
    const db = await this.client();
    const table = db.from('role_permission');
    await callPostgrest(
      granted
        ? table.upsert(
            { role_id: roleId, permission },
            { onConflict: 'role_id,permission', ignoreDuplicates: true },
          )
        : table.delete().eq('role_id', roleId).eq('permission', permission),
    );
  }

  async createRole(id: string, name: Localized): Promise<void> {
    const db = await this.client();
    await callPostgrest(db.from('role').insert({ id, name, locked: false }));
  }

  async renameRole(id: string, name: Localized): Promise<void> {
    const db = await this.client();
    const rows = (await callPostgrest(
      db.from('role').update({ name }).eq('id', id).select('id'),
    )) as unknown[];
    if (rows.length === 0) throw new RemoteError('rejected', 'not-allowed');
  }

  async deleteRole(id: string): Promise<void> {
    const db = await this.client();
    try {
      const rows = (await callPostgrest(
        db.from('role').delete().eq('id', id).select('id'),
      )) as unknown[];
      if (rows.length === 0) throw new RemoteError('rejected', 'not-allowed');
    } catch (error) {
      // Someone still holds it: staff.role_id refers to it.
      if (
        error instanceof RemoteError &&
        /foreign key|23503/i.test(error.message)
      ) {
        throw new RemoteError('rejected', 'role-in-use');
      }
      throw error;
    }
  }

  /** The `staff-accounts` Edge Function, as the signed-in person. */
  private async accounts(body: Record<string, string>): Promise<Credentials> {
    const db = await this.client();
    let reply: { data: unknown; error: unknown };
    try {
      reply = await db.functions.invoke('staff-accounts', { body });
    } catch (error) {
      throw new RemoteError('offline', String(error));
    }
    if (reply.error) throw await functionError(reply.error);
    return reply.data as Credentials;
  }
}

const PHOTO_BUCKET = 'incident-photos';

interface IncidentRow {
  id: string;
  kind: IncidentKind;
  activity_id: string | null;
  occurred_at: string;
  description: string;
  person_involved: string | null;
  first_aid: string | null;
  emergency_called: boolean;
  photos: string[];
  reported_by: string;
}

function toIncident(r: IncidentRow): Incident {
  return {
    id: r.id,
    kind: r.kind,
    activityId: r.activity_id,
    occurredAt: iso(r.occurred_at),
    description: r.description,
    personInvolved: r.person_involved,
    firstAid: r.first_aid,
    emergencyCalled: r.emergency_called,
    photos: r.photos,
    by: r.reported_by,
  };
}

const EQUIPMENT_COLUMNS =
  'id, kind, label, activity_id, check_every_days, check_every_rides, retire_on, retired';
const PLAN_COLUMNS =
  'id, activity_id, kind, title, every_days, external, blocks_opening';
const RECORD_COLUMNS =
  'id, plan_id, done_on, inspector, passed, note, report_ref, recorded_by';

interface EquipmentRow {
  id: string;
  kind: EquipmentKind;
  label: string;
  activity_id: string | null;
  check_every_days: number;
  check_every_rides: number | null;
  retire_on: string | null;
  retired: boolean;
}

interface PlanRow {
  id: string;
  activity_id: string | null;
  kind: InspectionKind;
  title: Localized;
  every_days: number;
  external: boolean;
  blocks_opening: boolean;
}

interface RecordRow {
  id: string;
  plan_id: string;
  done_on: string;
  inspector: string | null;
  passed: boolean;
  note: string | null;
  report_ref: string | null;
  recorded_by: string;
}

function toEquipment(r: EquipmentRow): EquipmentItem {
  return {
    id: r.id,
    kind: r.kind,
    label: r.label,
    activityId: r.activity_id,
    checkEveryDays: r.check_every_days,
    checkEveryRides: r.check_every_rides,
    retireOn: r.retire_on,
    retired: r.retired,
  };
}

function toPlan(r: PlanRow): InspectionPlan {
  return {
    id: r.id,
    activityId: r.activity_id,
    kind: r.kind,
    title: r.title,
    everyDays: r.every_days,
    external: r.external,
    blocksOpening: r.blocks_opening,
  };
}

function toRecord(r: RecordRow): InspectionRecord {
  return {
    id: r.id,
    planId: r.plan_id,
    doneOn: r.done_on,
    by: r.recorded_by,
    inspector: r.inspector,
    passed: r.passed,
    ...(r.note === null ? {} : { note: r.note }),
    ...(r.report_ref === null ? {} : { reportRef: r.report_ref }),
  };
}

/** Postgres writes `+00:00`; the app compares and shows ISO `Z` times. */
const SCREENING_COLUMNS =
  'id, title, starts_at, capacity, licence_ref, licence_note, cancelled, ticket_entries';

interface ScreeningRow {
  id: string;
  title: string;
  starts_at: string;
  capacity: number;
  licence_ref: string | null;
  licence_note: string | null;
  cancelled: boolean;
  ticket_entries?: number;
}

function toScreening(r: ScreeningRow): Screening {
  return {
    id: r.id,
    title: r.title,
    startsAt: iso(r.starts_at),
    capacity: r.capacity,
    licenceRef: r.licence_ref,
    licenceNote: r.licence_note,
    cancelled: r.cancelled,
    ticketEntries: r.ticket_entries ?? 0,
  };
}

const QUALIFICATION_COLUMNS =
  'id, staff_id, kind, issued_on, valid_until, issuer, reference, withdrawn';

interface QualificationRow {
  id: string;
  staff_id: string;
  kind: QualificationKind;
  issued_on: string;
  valid_until: string | null;
  issuer: string | null;
  reference: string | null;
  withdrawn: boolean;
}

function toQualification(r: QualificationRow): Qualification {
  return {
    id: r.id,
    staffId: r.staff_id,
    kind: r.kind,
    issuedOn: r.issued_on,
    validUntil: r.valid_until,
    issuer: r.issuer,
    reference: r.reference,
    withdrawn: r.withdrawn,
  };
}

function iso(time: string): string {
  const date = new Date(time);
  return Number.isNaN(date.getTime()) ? time : date.toISOString();
}

function toActivity(row: ActivityRow): Activity {
  return {
    id: row.id,
    kind: row.kind,
    name: row.name,
    requiredCrew: row.required_crew,
    windSensitive: row.wind_sensitive,
    windLimitKmh:
      row.wind_limit_kmh === null ? null : Number(row.wind_limit_kmh),
  };
}

function toCheck(row: CheckRow): CheckEvent {
  return {
    id: row.id,
    activityId: row.activity_id,
    kind: row.kind,
    passed: row.passed,
    at: iso(row.at),
    by: row.recorded_by,
    ...(row.note === null ? {} : { note: row.note }),
    ...(row.answers === null ? {} : { answers: row.answers }),
  };
}
