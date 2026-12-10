import { addDays, daysBetween } from './dates';
import { type Drill, lastDrill } from './emergency';
import {
  type EquipmentCheck,
  type EquipmentItem,
  equipmentStatus,
} from './equipment';
import {
  type Incident,
  type IncidentKind,
  type IncidentNote,
  INCIDENT_KINDS,
  isIncidentClosed,
} from './incidents';
import {
  type InspectionPlan,
  type InspectionRecord,
  inspectionStatus,
} from './inspections';
import { type Qualification, qualificationState } from './qualifications';
import type { RideTotal } from './rides';
import { type DoorCount, type Screening, screeningDay } from './screenings';
import { parkDay } from './status';

/**
 * The owner's dashboard (feature 20): the park at a glance, from what the
 * app already records. Facts only: takings and visitors aren't recorded
 * yet (walk-in sales, feature 19; tickets, V2), so the dashboard says so
 * rather than guess from rides.
 */

export type DashboardDays = 7 | 30;

/** A period of park days, today last, and the same length before it. */
export interface DashboardPeriod {
  readonly days: number;
  readonly from: string;
  readonly to: string;
  readonly previousFrom: string;
  readonly previousTo: string;
}

export function periodOf(today: string, days: number): DashboardPeriod {
  const from = addDays(today, -(days - 1));
  return {
    days,
    from,
    to: today,
    previousFrom: addDays(from, -days),
    previousTo: addDays(from, -1),
  };
}

const within = (day: string, from: string, to: string) =>
  day >= from && day <= to;

/** The change from one count to the next, in whole percent; null from 0. */
export function changePercent(previous: number, now: number): number | null {
  return previous === 0
    ? null
    : Math.round((100 * (now - previous)) / previous);
}

// ------------------------------------------------------------------ rides

export interface RidesSummary {
  readonly total: number;
  readonly previous: number;
  readonly change: number | null;
  /** Most rides first; activities with none left out. */
  readonly byActivity: readonly {
    readonly activityId: string;
    readonly rides: number;
  }[];
  readonly busiestDay: { readonly day: string; readonly rides: number } | null;
}

export function ridesSummary(
  totals: readonly RideTotal[],
  period: DashboardPeriod,
): RidesSummary {
  const now = totals.filter((t) => within(t.day, period.from, period.to));
  const before = totals.filter((t) =>
    within(t.day, period.previousFrom, period.previousTo),
  );
  const sum = (list: readonly RideTotal[]) =>
    list.reduce((s, t) => s + t.rides, 0);
  const perActivity = new Map<string, number>();
  const perDay = new Map<string, number>();
  for (const t of now) {
    perActivity.set(
      t.activityId,
      (perActivity.get(t.activityId) ?? 0) + t.rides,
    );
    perDay.set(t.day, (perDay.get(t.day) ?? 0) + t.rides);
  }
  const busiest = [...perDay.entries()]
    .filter(([, rides]) => rides > 0)
    .sort((a, b) => b[1] - a[1] || b[0].localeCompare(a[0]))[0];
  const total = sum(now);
  const previous = sum(before);
  return {
    total,
    previous,
    change: changePercent(previous, total),
    byActivity: [...perActivity.entries()]
      .filter(([, rides]) => rides > 0)
      .map(([activityId, rides]) => ({ activityId, rides }))
      .sort((a, b) => b.rides - a.rides),
    busiestDay: busiest ? { day: busiest[0], rides: busiest[1] } : null,
  };
}

// ----------------------------------------------------------------- cinema

export interface CinemaSummary {
  /** Shows held in the period (not cancelled, not still to come). */
  readonly shows: number;
  /** People counted in at the door (each +1). */
  readonly entries: number;
  /** The seats those shows offered. */
  readonly capacity: number;
}

export function cinemaSummary(
  screenings: readonly Screening[],
  counts: readonly DoorCount[],
  period: DashboardPeriod,
  now: Date,
): CinemaSummary {
  const held = screenings.filter(
    (s) =>
      !s.cancelled &&
      within(screeningDay(s), period.from, period.to) &&
      Date.parse(s.startsAt) <= now.getTime(),
  );
  const ids = new Set(held.map((s) => s.id));
  return {
    shows: held.length,
    entries: counts.filter((c) => ids.has(c.screeningId) && c.delta > 0).length,
    capacity: held.reduce((sum, s) => sum + s.capacity, 0),
  };
}

// -------------------------------------------------------------- incidents

export interface IncidentSummary {
  /** Reported as happening in the period. */
  readonly reported: number;
  readonly previous: number;
  readonly byKind: Readonly<Record<IncidentKind, number>>;
  /** Still open, whenever they happened: they need a follow-up. */
  readonly open: number;
  /** The oldest still open, for "open since". */
  readonly oldestOpen: Incident | null;
}

export function incidentSummary(
  incidents: readonly Incident[],
  notes: readonly IncidentNote[],
  period: DashboardPeriod,
): IncidentSummary {
  const day = (i: Incident) => parkDay(new Date(i.occurredAt));
  const now = incidents.filter((i) => within(day(i), period.from, period.to));
  const byKind = Object.fromEntries(
    INCIDENT_KINDS.map((k) => [k, now.filter((i) => i.kind === k).length]),
  ) as Record<IncidentKind, number>;
  const open = incidents
    .filter((i) => !isIncidentClosed(i.id, notes))
    .sort((a, b) => a.occurredAt.localeCompare(b.occurredAt));
  return {
    reported: now.length,
    previous: incidents.filter((i) =>
      within(day(i), period.previousFrom, period.previousTo),
    ).length,
    byKind,
    open: open.length,
    oldestOpen: open[0] ?? null,
  };
}

// ----------------------------------------------------------------- safety

export interface SafetySummary {
  /** Overdue, failed or never done. */
  readonly inspectionsOverdue: number;
  readonly inspectionsDueSoon: number;
  /** Gear due for a check, failed or past its date (retired left out). */
  readonly gearNeedsCheck: number;
  /** People whose certificate of a kind runs out within 30 days. */
  readonly certificatesExpiring: number;
  /** People whose last certificate of a kind has lapsed, with no valid one. */
  readonly certificatesLapsed: number;
  readonly lastDrillOn: string | null;
  readonly daysSinceDrill: number | null;
}

export interface SafetyInput {
  readonly plans: readonly InspectionPlan[];
  readonly inspections: readonly InspectionRecord[];
  readonly equipment: readonly EquipmentItem[];
  readonly equipmentChecks: readonly EquipmentCheck[];
  readonly wear: readonly {
    readonly equipmentId: string;
    readonly ridesSinceCheck: number;
  }[];
  readonly qualifications: readonly Qualification[];
  readonly drills: readonly Drill[];
}

export function safetySummary(
  input: SafetyInput,
  today: string,
): SafetySummary {
  const inspection = input.plans.map(
    (p) => inspectionStatus(p, input.inspections, today).state,
  );
  const gear = input.equipment
    .filter((e) => !e.retired)
    .map(
      (e) =>
        equipmentStatus(
          e,
          input.equipmentChecks,
          today,
          input.wear.find((w) => w.equipmentId === e.id)?.ridesSinceCheck ??
            null,
        ).state,
    );
  // Per person and kind, the best certificate they hold decides.
  const best = new Map<string, 'valid' | 'expiring' | 'lapsed'>();
  for (const q of input.qualifications) {
    const state = qualificationState(q, today);
    const key = `${q.staffId}|${q.kind}`;
    const was = best.get(key);
    const now =
      state === 'valid' || state === 'not-yet'
        ? 'valid'
        : state === 'expiring'
          ? 'expiring'
          : 'lapsed';
    const rank = { lapsed: 0, expiring: 1, valid: 2 } as const;
    if (!was || rank[now] > rank[was]) best.set(key, now);
  }
  const states = [...best.values()];
  const drill = lastDrill(input.drills, null);
  return {
    inspectionsOverdue: inspection.filter(
      (s) => s === 'overdue' || s === 'failed' || s === 'never-done',
    ).length,
    inspectionsDueSoon: inspection.filter((s) => s === 'due-soon').length,
    gearNeedsCheck: gear.filter((s) => s !== 'ok' && s !== 'retired').length,
    certificatesExpiring: states.filter((s) => s === 'expiring').length,
    certificatesLapsed: states.filter((s) => s === 'lapsed').length,
    lastDrillOn: drill?.doneOn ?? null,
    daysSinceDrill: drill ? daysBetween(drill.doneOn, today) : null,
  };
}
