import { addDays, daysBetween } from './dates';
import type { Lang, Localized } from './models';
import type { CampPitch, CampSettings, PitchKind } from './site/camping';
import type { Forecast, Sky } from './weather';
import { skyOf, worseSky } from './weather';

/**
 * Organising a camp (ADR-0050): who comes, which tent, what happens when,
 * what to bring and to buy, who watches, and who is there tonight. The
 * ready-made plan is in `camp-plan`.
 */

/** `open`: anyone joins, on the website. `group`: one group's own camp. */
export type CampKind = 'open' | 'group';

export interface Camp {
  readonly id: string;
  readonly title: string;
  readonly kind: CampKind;
  /** The first night. */
  readonly startsOn: string;
  readonly nights: number;
  readonly arrive: string;
  readonly leave: string;
  readonly capacity: number;
  /** A person, for the whole stay; null: not set. */
  readonly adultMillimes: number | null;
  readonly childMillimes: number | null;
  readonly story: Localized | null;
  readonly posterUrl: string | null;
  /** On the website (open camps only). */
  readonly published: boolean;
  readonly cancelled: boolean;
  readonly plan: CampPlan;
  /** Goes up with each save of the plan: two phones can't undo each other. */
  readonly planVersion: number;
}

/** What the team fills in to plan a camp or change it. */
export type CampFields = Omit<Camp, 'id' | 'plan' | 'planVersion'>;

export type CampBookingStatus = 'new' | 'confirmed' | 'cancelled';

/** What the team writes down for someone who calls or writes. */
export interface CampGuest {
  readonly name: string;
  /** Null when it was written down without one. */
  readonly phone: string | null;
  readonly adults: number;
  readonly children: number;
  readonly ownTent: boolean;
  /** How many of each extra, by its id. */
  readonly extras: Readonly<Record<string, number>>;
  readonly note: string;
  readonly lang: Lang;
}

export interface CampBooking extends CampGuest {
  readonly id: string;
  /** The visitor's reference. */
  readonly ref: string;
  readonly campId: string;
  readonly source: 'online' | 'team';
  readonly status: CampBookingStatus;
  readonly totalMillimes: number | null;
  readonly paidAt: string | null;
  /** The tents they sleep in, by the pitch's id. */
  readonly pitches: readonly string[];
  readonly staffNote: string;
  readonly createdAt: string;
}

// ------------------------------------------------------------- the plan --

export interface ProgrammeItem {
  readonly id: string;
  /** 0 is the first day. */
  readonly day: number;
  readonly at: string;
  readonly what: string;
  readonly who: string;
}

/** What a quantity is counted by. */
export type SupplyPer =
  'camp' | 'person' | 'tent' | 'night' | 'person-night' | 'ten-people';
export const SUPPLY_PER: readonly SupplyPer[] = [
  'camp',
  'person',
  'tent',
  'night',
  'person-night',
  'ten-people',
];

/** Something to pack or to buy: `each` for every person, tent, night… */
export interface Supply {
  readonly id: string;
  readonly list: 'kit' | 'food';
  readonly name: string;
  readonly each: number;
  readonly per: SupplyPer;
  readonly unit: string;
  readonly done: boolean;
}

/** Someone on duty: the cook, the night watch. */
export interface CampShift {
  readonly id: string;
  readonly task: string;
  readonly who: string;
  readonly day: number;
  readonly from: string;
  readonly to: string;
}

export type CheckMoment = 'before' | 'evening' | 'morning' | 'after';
export const CHECK_MOMENTS: readonly CheckMoment[] = [
  'before',
  'evening',
  'morning',
  'after',
];

export interface CampCheck {
  readonly id: string;
  readonly when: CheckMoment;
  readonly text: string;
  readonly doneAt: string | null;
  readonly doneBy: string;
}

export interface CampPlan {
  readonly programme: readonly ProgrammeItem[];
  readonly supplies: readonly Supply[];
  readonly shifts: readonly CampShift[];
  readonly checks: readonly CampCheck[];
}

export const EMPTY_CAMP_PLAN: CampPlan = {
  programme: [],
  supplies: [],
  shifts: [],
  checks: [],
};

/** Rows a list may hold: enough for a week's camp, small enough to send. */
export const MAX_PLAN_ROWS = 150;

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown, max = 200): string =>
  typeof v === 'string' ? v.slice(0, max) : '';
const num = (v: unknown, min: number, max: number, base: number): number =>
  typeof v === 'number' && Number.isFinite(v)
    ? Math.min(max, Math.max(min, v))
    : base;

/** A stored plan made safe to show: rows that don't read are dropped. */
export function readCampPlan(raw: unknown): CampPlan {
  if (!isObj(raw)) return EMPTY_CAMP_PLAN;
  const rows = (k: string) =>
    (Array.isArray(raw[k]) ? (raw[k] as unknown[]) : [])
      .filter(isObj)
      .filter((r) => typeof r['id'] === 'string')
      .slice(0, MAX_PLAN_ROWS);
  return {
    programme: rows('programme').map((r) => ({
      id: str(r['id']),
      day: Math.trunc(num(r['day'], 0, 14, 0)),
      at: str(r['at'], 5),
      what: str(r['what']),
      who: str(r['who'], 80),
    })),
    supplies: rows('supplies').map((r) => ({
      id: str(r['id']),
      list: r['list'] === 'food' ? 'food' : 'kit',
      name: str(r['name'], 120),
      each: num(r['each'], 0, 10_000, 1),
      per: SUPPLY_PER.includes(r['per'] as SupplyPer)
        ? (r['per'] as SupplyPer)
        : 'camp',
      unit: str(r['unit'], 20),
      done: r['done'] === true,
    })),
    shifts: rows('shifts').map((r) => ({
      id: str(r['id']),
      task: str(r['task'], 120),
      who: str(r['who'], 80),
      day: Math.trunc(num(r['day'], 0, 14, 0)),
      from: str(r['from'], 5),
      to: str(r['to'], 5),
    })),
    checks: rows('checks').map((r) => ({
      id: str(r['id']),
      when: CHECK_MOMENTS.includes(r['when'] as CheckMoment)
        ? (r['when'] as CheckMoment)
        : 'before',
      text: str(r['text']),
      doneAt: typeof r['doneAt'] === 'string' ? r['doneAt'] : null,
      doneBy: str(r['doneBy'], 80),
    })),
  };
}

/** An id no row of the plan has yet. */
export function newRowId(random = Math.random): string {
  return Math.floor(random() * 36 ** 8)
    .toString(36)
    .padStart(8, '0');
}

/** The rows in the order they happen. */
export function byTime<T extends { readonly day: number }>(
  rows: readonly T[],
  clock: (row: T) => string,
): T[] {
  return [...rows].sort(
    (a, b) => a.day - b.day || clock(a).localeCompare(clock(b)),
  );
}

// ---------------------------------------------------------------- dates --

type Stay = Pick<Camp, 'startsOn' | 'nights'>;

/** The day they leave. */
export function campEndsOn(c: Stay): string {
  return addDays(c.startsOn, c.nights);
}

/** Every night of it, by the day it begins. */
export function campNights(c: Stay): string[] {
  return Array.from({ length: c.nights }, (_, i) => addDays(c.startsOn, i));
}

export type CampPhase = 'coming' | 'now' | 'past';

export function campPhase(c: Stay, today: string): CampPhase {
  if (today < c.startsOn) return 'coming';
  return today <= campEndsOn(c) ? 'now' : 'past';
}

// -------------------------------------------------------------- counting --

/** Bookings that hold places: cancelled ones don't. */
export function holding(bookings: readonly CampBooking[]): CampBooking[] {
  return bookings.filter((b) => b.status !== 'cancelled');
}

export const peopleIn = (b: Pick<CampBooking, 'adults' | 'children'>) =>
  b.adults + b.children;

export interface CampCounts {
  readonly adults: number;
  readonly children: number;
  readonly people: number;
  /** Bookings nobody has answered. */
  readonly toAnswer: number;
  /** People who bring their own tent. */
  readonly inOwnTent: number;
  /** Confirmed, with a price, not paid. */
  readonly unpaid: number;
  readonly unpaidMillimes: number;
  readonly paidMillimes: number;
}

export function campCounts(bookings: readonly CampBooking[]): CampCounts {
  const all = holding(bookings);
  const sum = (f: (b: CampBooking) => number) =>
    all.reduce((n, b) => n + f(b), 0);
  const owed = all.filter(
    (b) => b.status === 'confirmed' && !b.paidAt && (b.totalMillimes ?? 0) > 0,
  );
  return {
    adults: sum((b) => b.adults),
    children: sum((b) => b.children),
    people: sum(peopleIn),
    toAnswer: all.filter((b) => b.status === 'new').length,
    inOwnTent: sum((b) => (b.ownTent ? peopleIn(b) : 0)),
    unpaid: owed.length,
    unpaidMillimes: owed.reduce((n, b) => n + (b.totalMillimes ?? 0), 0),
    paidMillimes: sum((b) => (b.paidAt ? (b.totalMillimes ?? 0) : 0)),
  };
}

/** How many of each extra to have ready. */
export function extrasWanted(
  bookings: readonly CampBooking[],
): Readonly<Record<string, number>> {
  const out: Record<string, number> = {};
  for (const b of holding(bookings)) {
    for (const [id, n] of Object.entries(b.extras)) {
      if (n > 0) out[id] = (out[id] ?? 0) + n;
    }
  }
  return out;
}

/**
 * Nights when the camps together hold more people than the site sleeps:
 * each camp may be within its own limit, and the site still be too full.
 */
export function fullNights(
  camps: readonly Camp[],
  peopleOf: (campId: string) => number,
  capacity: number,
): { readonly night: string; readonly people: number }[] {
  const nights = new Map<string, number>();
  for (const c of camps) {
    if (c.cancelled) continue;
    for (const n of campNights(c)) {
      nights.set(n, (nights.get(n) ?? 0) + peopleOf(c.id));
    }
  }
  return [...nights]
    .filter(([, people]) => people > capacity)
    .map(([night, people]) => ({ night, people }))
    .sort((a, b) => a.night.localeCompare(b.night));
}

/** Camps on the site at the same time as this one, one night or more. */
export function overlapping(camp: Camp, camps: readonly Camp[]): Camp[] {
  const end = campEndsOn(camp);
  return camps.filter(
    (c) =>
      c.id !== camp.id &&
      !c.cancelled &&
      c.startsOn < end &&
      campEndsOn(c) > camp.startsOn,
  );
}

// ----------------------------------------------------------------- tents --

/** What a booking may be given: its own tent's place, or a park's tent. */
const fitsKind = (b: CampBooking, kind: PitchKind) =>
  b.ownTent ? kind === 'own' : kind !== 'own';

export type TentProblem =
  | 'no-tent'
  | 'too-small'
  | 'shared'
  | 'out'
  | 'other-camp'
  | 'wrong-kind'
  | 'gone';

/**
 * What is wrong with the tents, per booking: none yet, too few beds, one
 * also given to someone else, one out of use or taken by another camp on
 * the same nights.
 */
export function tentProblems(
  bookings: readonly CampBooking[],
  pitches: readonly CampPitch[],
  takenElsewhere: ReadonlySet<string> = new Set(),
): ReadonlyMap<string, readonly TentProblem[]> {
  const byId = new Map(pitches.map((p) => [p.id, p]));
  const all = holding(bookings);
  const uses = new Map<string, number>();
  for (const b of all) {
    for (const p of b.pitches) uses.set(p, (uses.get(p) ?? 0) + 1);
  }
  const out = new Map<string, readonly TentProblem[]>();
  for (const b of all) {
    const found = new Set<TentProblem>();
    const given = b.pitches.map((id) => byId.get(id));
    if (!b.pitches.length) found.add('no-tent');
    else if (given.some((p) => !p)) found.add('gone');
    else {
      const beds = given.reduce((n, p) => n + (p?.sleeps ?? 0), 0);
      if (beds < peopleIn(b)) found.add('too-small');
    }
    for (const p of given) {
      if (!p) continue;
      if (p.out) found.add('out');
      if ((uses.get(p.id) ?? 0) > 1) found.add('shared');
      if (takenElsewhere.has(p.id)) found.add('other-camp');
      if (!fitsKind(b, p.kind)) found.add('wrong-kind');
    }
    if (found.size) out.set(b.id, [...found]);
  }
  return out;
}

/** The tents other camps have given out for nights this camp is on too. */
export function takenByOthers(
  camp: Camp,
  camps: readonly Camp[],
  bookings: readonly CampBooking[],
): ReadonlySet<string> {
  const others = new Set(overlapping(camp, camps).map((c) => c.id));
  return new Set(
    holding(bookings)
      .filter((b) => others.has(b.campId))
      .flatMap((b) => b.pitches),
  );
}

export interface Placement {
  /** The tents to give, by booking: only for those that had none. */
  readonly given: ReadonlyMap<string, readonly string[]>;
  /** Bookings no free tent fits. */
  readonly left: readonly string[];
}

/**
 * Tents for everyone who has none: the biggest groups first, each in the
 * smallest free tent that sleeps them all, or in as few as can. What the
 * team has already given stays.
 */
export function placeEveryone(
  bookings: readonly CampBooking[],
  pitches: readonly CampPitch[],
  takenElsewhere: ReadonlySet<string> = new Set(),
): Placement {
  const all = holding(bookings);
  const used = new Set([
    ...takenElsewhere,
    ...all.flatMap((b) => [...b.pitches]),
  ]);
  const given = new Map<string, readonly string[]>();
  const left: string[] = [];
  const waiting = all
    .filter((b) => !b.pitches.length)
    .sort((a, b) => peopleIn(b) - peopleIn(a));
  for (const b of waiting) {
    const free = pitches
      .filter((p) => !p.out && !used.has(p.id) && fitsKind(b, p.kind))
      .sort((x, y) => x.sleeps - y.sleeps);
    const chosen: CampPitch[] = [];
    let need = peopleIn(b);
    while (need > 0) {
      const rest = free.filter((p) => !chosen.includes(p));
      // The smallest that takes them all; else the biggest, and go on.
      const next = rest.find((p) => p.sleeps >= need) ?? rest.at(-1);
      if (!next) break;
      chosen.push(next);
      need -= next.sleeps;
    }
    if (need > 0) {
      left.push(b.id);
      continue;
    }
    for (const p of chosen) used.add(p.id);
    given.set(
      b.id,
      chosen.map((p) => p.id),
    );
  }
  return { given, left };
}

// -------------------------------------------------------------- supplies --

export interface CampSize {
  readonly people: number;
  readonly nights: number;
  /** The park's own tents in use. */
  readonly tents: number;
}

export function campSize(
  camp: Pick<Camp, 'nights'>,
  bookings: readonly CampBooking[],
): CampSize {
  const all = holding(bookings);
  return {
    people: all.reduce((n, b) => n + peopleIn(b), 0),
    nights: camp.nights,
    tents: new Set(all.filter((b) => !b.ownTent).flatMap((b) => [...b.pitches]))
      .size,
  };
}

/** How many to have, rounded up to something one can pack or buy. */
export function supplyTotal(s: Supply, size: CampSize): number {
  const by: Readonly<Record<SupplyPer, number>> = {
    camp: 1,
    person: size.people,
    tent: size.tents,
    night: size.nights,
    'person-night': size.people * size.nights,
    'ten-people': Math.ceil(size.people / 10),
  };
  // 0.1 × 3 is 0.30000000000000004: don't let that add a whole loaf.
  const exact = Math.round(s.each * by[s.per] * 1000) / 1000;
  return s.unit ? Math.ceil(exact * 10) / 10 : Math.ceil(exact);
}

// ------------------------------------------------------------- roll call --

export type RollCallKind = 'arrival' | 'evening' | 'morning' | 'departure';
export const ROLL_CALL_KINDS: readonly RollCallKind[] = [
  'arrival',
  'evening',
  'morning',
  'departure',
];

/** Who was counted, once: written down, never changed. */
export interface RollCall {
  readonly id: string;
  readonly campId: string;
  readonly kind: RollCallKind;
  readonly at: string;
  /** People counted, by booking. */
  readonly counts: Readonly<Record<string, number>>;
  readonly present: number;
  readonly expected: number;
  readonly note: string;
  readonly byName: string;
}

export interface RollCallSum {
  readonly expected: number;
  readonly present: number;
  readonly missing: readonly {
    readonly booking: CampBooking;
    readonly missing: number;
  }[];
}

/** Everyone confirmed is expected; whoever isn't counted is missing. */
export function rollCallSum(
  bookings: readonly CampBooking[],
  counts: Readonly<Record<string, number>>,
): RollCallSum {
  const expected = bookings.filter((b) => b.status === 'confirmed');
  const counted = (b: CampBooking) =>
    Math.min(peopleIn(b), Math.max(0, Math.trunc(counts[b.id] ?? 0)));
  return {
    expected: expected.reduce((n, b) => n + peopleIn(b), 0),
    present: expected.reduce((n, b) => n + counted(b), 0),
    missing: expected
      .map((booking) => ({
        booking,
        missing: peopleIn(booking) - counted(booking),
      }))
      .filter((m) => m.missing > 0),
  };
}

/** The count that makes sense now: arrival first, then evening, morning… */
export function nextRollCall(
  camp: Stay,
  calls: readonly RollCall[],
  today: string,
  clock: string,
): RollCallKind {
  if (!calls.length) return 'arrival';
  if (today >= campEndsOn(camp) && clock >= '08:30') return 'departure';
  return clock >= '14:00' || clock < '05:00' ? 'evening' : 'morning';
}

// ------------------------------------------------------------ the nights --

export interface CampNight {
  readonly lowC: number | null;
  readonly windKmh: number | null;
  readonly rainMm: number;
  readonly sky: Sky;
  /** Over the wind the owner set for tents. */
  readonly tooWindy: boolean;
}

/**
 * The forecast for each night in the tents, 18:00 to 09:00 at the park;
 * null for a night past the forecast. Planning only: what is measured on
 * the day decides.
 */
export function nightsWeather(
  camp: Stay,
  forecast: Forecast,
  windLimitKmh: number | null,
): { readonly day: string; readonly night: CampNight | null }[] {
  return campNights(camp).map((day) => {
    // Gabès is an hour ahead of UTC all year.
    const from = Date.parse(`${day}T18:00:00+01:00`);
    const to = Date.parse(`${addDays(day, 1)}T09:00:00+01:00`);
    const points = forecast.points.filter((p) => {
      const at = Date.parse(p.at);
      return at >= from && at < to;
    });
    if (!points.length) return { day, night: null };
    const known = (f: (p: (typeof points)[number]) => number | null) =>
      points.map(f).filter((v): v is number => v !== null);
    const temps = known((p) => p.temperatureC);
    const winds = known((p) => p.gustKmh ?? p.windKmh);
    const wind = winds.length ? Math.max(...winds) : null;
    const rain = known((p) => p.rainMm).reduce((n, v) => n + v, 0);
    return {
      day,
      night: {
        lowC: temps.length ? Math.min(...temps) : null,
        windKmh: wind,
        rainMm: Math.round(rain * 10) / 10,
        sky: points.reduce<Sky>(
          (s, p) => worseSky(s, skyOf(p.symbol)),
          'unknown',
        ),
        tooWindy: windLimitKmh !== null && wind !== null && wind > windLimitKmh,
      },
    };
  });
}

// ---------------------------------------------------- what is left to do --

export type CampTodo =
  | {
      readonly kind: 'answer' | 'over' | 'tents' | 'packing' | 'checks';
      readonly count: number;
    }
  | { readonly kind: 'no-plan' | 'no-watch' };

/**
 * What still needs doing, the most pressing first. The plan's part only
 * from a week before: earlier it isn't late, just not done.
 */
export function campTodos(
  camp: Camp,
  bookings: readonly CampBooking[],
  settings: Pick<CampSettings, 'pitches'>,
  today: string,
): readonly CampTodo[] {
  if (camp.cancelled || campPhase(camp, today) === 'past') return [];
  const c = campCounts(bookings);
  const out: CampTodo[] = [];
  if (c.toAnswer) out.push({ kind: 'answer', count: c.toAnswer });
  if (c.people > camp.capacity) {
    out.push({ kind: 'over', count: c.people - camp.capacity });
  }
  const tents = settings.pitches.length
    ? tentProblems(
        bookings.filter((b) => b.status === 'confirmed'),
        settings.pitches,
      ).size
    : 0;
  if (tents) out.push({ kind: 'tents', count: tents });
  if (daysBetween(today, camp.startsOn) > 7) return out;
  const { plan } = camp;
  if (!plan.programme.length && !plan.checks.length) {
    out.push({ kind: 'no-plan' });
    return out;
  }
  const packing = plan.supplies.filter((s) => !s.done).length;
  if (packing) out.push({ kind: 'packing', count: packing });
  const checks = plan.checks.filter(
    (k) => k.when === 'before' && !k.doneAt,
  ).length;
  if (checks) out.push({ kind: 'checks', count: checks });
  if (!plan.shifts.some((s) => s.who.trim())) out.push({ kind: 'no-watch' });
  return out;
}
