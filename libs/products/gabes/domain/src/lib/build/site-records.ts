import {
  type Conformity,
  type Specimen,
  STRENGTH_CLASSES,
  conformity,
  crushStrength,
} from './concrete-tests';
import type { CourseElement, ElementKind } from './models';

/**
 * Two logs kept on site (ADR-0037): the pours, with their cubes, and the
 * inspections of each element. Both are events like the rest: saved on the
 * phone, the latest version of a record wins.
 */

// --------------------------------------------------------------- pours --

/** One crushing session: the lab's loads for cubes of the same age. */
export interface CubeResult {
  readonly ageDays: number;
  readonly loadsKn: readonly number[];
  /** When the lab crushed them. */
  readonly at: string;
}

export interface Pour {
  readonly id: string;
  /** What it went into; null for a pour not tied to an element. */
  readonly elementId: string | null;
  /** "Footing P-03", as written on the cubes. */
  readonly label: string;
  /** The day it was poured, YYYY-MM-DD. */
  readonly pouredOn: string;
  readonly slumpMm: number | null;
  readonly sandMoisturePct: number | null;
  readonly tempC: number | null;
  readonly specimen: Specimen;
  /** The design's class ("C25/30"); null until it's known. */
  readonly strengthClass: string | null;
  /** Cubes (or cylinders) made. */
  readonly made: number;
  readonly results: readonly CubeResult[];
  readonly note: string;
  readonly photoIds: readonly string[];
  readonly deletedAt?: string | null;
}

/** The ages the cubes are crushed at, days (EN 206 reads 28). */
export const CUBE_AGES = [7, 28] as const;

const DAY_MS = 86_400_000;

/** The calendar day `days` after a YYYY-MM-DD, as YYYY-MM-DD. */
export function dayAfter(day: string, days: number): string {
  const t = Date.parse(`${day}T00:00:00Z`) + days * DAY_MS;
  return new Date(t).toISOString().slice(0, 10);
}

/** Today in the phone's time zone, YYYY-MM-DD. */
export function localDay(now: Date): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export type PourStatus =
  /** Before day 7. */
  | 'curing'
  /** Day 7 or later with no 7-day result, before day 28. */
  | 'due-7'
  /** Day 28 or later with no 28-day result. */
  | 'due-28'
  | 'passed'
  | 'failed'
  /** 28-day results in, but no class to read them against. */
  | 'no-class';

export interface PourView {
  readonly pour: Pour;
  readonly status: PourStatus;
  readonly day7: string;
  readonly day28: string;
  /** The 28-day results against EN 206, when they're in. */
  readonly verdict: Conformity | null;
  /** The 7-day mean, an early sign only. */
  readonly early: number | null;
}

function strengths(pour: Pour, r: CubeResult): number[] {
  return r.loadsKn
    .map((kn) => crushStrength(kn, pour.specimen))
    .filter((v): v is number => v !== null);
}

export function pourView(pour: Pour, now: Date): PourView {
  const today = localDay(now);
  const day7 = dayAfter(pour.pouredOn, 7);
  const day28 = dayAfter(pour.pouredOn, 28);
  const final = pour.results.filter((r) => r.ageDays >= 28);
  const at7 = pour.results.filter((r) => r.ageDays < 28);
  const cls = STRENGTH_CLASSES.find((c) => c.name === pour.strengthClass);
  const finalStrengths = final.flatMap((r) => strengths(pour, r));
  const verdict =
    cls && finalStrengths.length > 0
      ? conformity(finalStrengths, cls, pour.specimen)
      : null;
  const earlyStrengths = at7.flatMap((r) => strengths(pour, r));
  const early =
    earlyStrengths.length > 0
      ? Math.round(
          (earlyStrengths.reduce((a, b) => a + b, 0) / earlyStrengths.length) *
            10,
        ) / 10
      : null;

  let status: PourStatus;
  if (finalStrengths.length > 0) {
    status = !verdict
      ? 'no-class'
      : verdict.meanOk && verdict.eachOk
        ? 'passed'
        : 'failed';
  } else if (today >= day28) {
    status = 'due-28';
  } else if (today >= day7 && at7.length === 0) {
    status = 'due-7';
  } else {
    status = 'curing';
  }
  return { pour, status, day7, day28, verdict, early };
}

/** Pours that need something done today: cubes to crush or a class. */
export function poursDue(pours: readonly Pour[], now: Date): PourView[] {
  return pours
    .filter((p) => !p.deletedAt)
    .map((p) => pourView(p, now))
    .filter((v) =>
      ['due-7', 'due-28', 'failed', 'no-class'].includes(v.status),
    );
}

/**
 * Whether an element can carry load as far as its concrete goes: every
 * pour into it has passed at 28 days.
 */
export function concreteReady(
  elementId: string,
  pours: readonly Pour[],
  now: Date,
): boolean {
  return pours
    .filter((p) => p.elementId === elementId && !p.deletedAt)
    .every((p) => pourView(p, now).status === 'passed');
}

/**
 * A calendar file with the two crushing days, so the phone's own calendar
 * reminds you (iCalendar, RFC 5545): all-day events, nothing sent anywhere.
 */
export function pourCalendar(
  pour: Pour,
  titles: { day7: string; day28: string },
  stamp: Date,
): string {
  const ymd = (d: string) => d.replace(/-/g, '');
  const dtstamp = stamp.toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const esc = (s: string) => s.replace(/[\\,;]/g, (c) => `\\${c}`);
  const event = (days: number, title: string) => {
    const day = dayAfter(pour.pouredOn, days);
    return [
      'BEGIN:VEVENT',
      `UID:${pour.id}-${days}@gabes-build`,
      `DTSTAMP:${dtstamp}`,
      `DTSTART;VALUE=DATE:${ymd(day)}`,
      `DTEND;VALUE=DATE:${ymd(dayAfter(day, 1))}`,
      `SUMMARY:${esc(title)}`,
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${esc(title)}`,
      'TRIGGER:PT8H',
      'END:VALARM',
      'END:VEVENT',
    ].join('\r\n');
  };
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Gabes Adventure//Build//EN',
    event(7, titles.day7),
    event(28, titles.day28),
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}

// --------------------------------------------------------- inspections --

export type ElementInspectionKind = 'daily' | 'periodic';

export type CheckKey =
  | 'cables'
  | 'terminations'
  | 'clips'
  | 'trolley'
  | 'brake'
  | 'boards'
  | 'fixings'
  | 'guardrail'
  | 'netting'
  | 'anchors'
  | 'palm-wrap'
  | 'palm-crown'
  | 'safety-line'
  | 'access'
  | 'signs';

/**
 * What to look at, by kind of element. Visual checks a person makes
 * before opening (EN 15567-2 asks for a routine check each day the course
 * opens); the periodic one goes through the same points more closely, at
 * the interval the course designer's maintenance plan gives.
 */
export function elementChecklist(kind: ElementKind): readonly CheckKey[] {
  const palm: CheckKey[] = ['palm-wrap', 'palm-crown'];
  switch (kind) {
    case 'zipline':
      return [
        'cables',
        'terminations',
        'clips',
        'trolley',
        'brake',
        'anchors',
        'safety-line',
        ...palm,
        'signs',
      ];
    case 'cable-span':
      return [
        'cables',
        'terminations',
        'clips',
        'anchors',
        'safety-line',
        ...palm,
      ];
    case 'bridge':
      return [
        'cables',
        'terminations',
        'clips',
        'boards',
        'netting',
        'safety-line',
        ...palm,
      ];
    case 'net':
      return [
        'netting',
        'cables',
        'terminations',
        'clips',
        'safety-line',
        ...palm,
      ];
    case 'platform':
      return ['boards', 'fixings', 'guardrail', 'safety-line', ...palm];
    case 'tower':
      return ['boards', 'fixings', 'guardrail', 'anchors', 'access', 'signs'];
    case 'ladder':
      return ['fixings', 'access', 'safety-line'];
    case 'pole':
      return ['fixings', 'anchors'];
    case 'ground-anchor':
      return ['anchors', 'terminations'];
    default:
      return ['fixings', 'access', 'signs'];
  }
}

export interface Inspection {
  readonly id: string;
  readonly elementId: string;
  readonly kind: ElementInspectionKind;
  readonly at: string;
  /** Each point looked at; false: found wrong. */
  readonly checks: Readonly<Partial<Record<CheckKey, boolean>>>;
  readonly note: string;
  readonly photoIds: readonly string[];
}

export function inspectionPassed(i: Inspection): boolean {
  return Object.values(i.checks).every((ok) => ok !== false);
}

export interface ElementInspectionStatus {
  readonly last: Inspection | null;
  /** The last inspection found something wrong: closed until one passes. */
  readonly closed: boolean;
  /** Open to the public, and no daily check yet today. */
  readonly dueToday: boolean;
}

/** Inspections of one element, newest first. */
export function inspectionsOf(
  elementId: string,
  all: Iterable<Inspection>,
): Inspection[] {
  return [...all]
    .filter((i) => i.elementId === elementId)
    .sort((a, b) => b.at.localeCompare(a.at) || b.id.localeCompare(a.id));
}

export function elementInspectionStatus(
  element: CourseElement,
  all: Iterable<Inspection>,
  now: Date,
): ElementInspectionStatus {
  const list = inspectionsOf(element.id, all);
  const last = list[0] ?? null;
  const today = localDay(now);
  const checkedToday = list.some(
    (i) => localDay(new Date(i.at)) === today && inspectionPassed(i),
  );
  return {
    last,
    closed: !!last && !inspectionPassed(last),
    dueToday: element.stage === 'handed-over' && !checkedToday,
  };
}
