import * as v from 'valibot';
import {
  type BookingConfig,
  FIRST_VENUE_BOOKING,
  PACKAGES,
} from './booking/calendar';
import {
  type ArenaMap,
  type Gear,
  GEAR_STATUSES,
  type GearStatus,
} from './venue';
import type { StaffRole } from './wire';

/**
 * What a manager sets for their venue (ADR-0069): opening hours, slot
 * length, places and prices, the measured map, the gear and the team. Until
 * they do, the venue runs on `FIRST_VENUE_BOOKING`'s placeholders, and the
 * opening list says so.
 */
export const SLOT_LENGTHS = [30, 45, 60, 90, 120] as const;

export const VENUE_LIMITS = {
  /** A play area's side, in metres. */
  minSideM: 5,
  maxSideM: 200,
  /** Vest and blaster pairs one venue keeps. */
  kits: 40,
  /** Pairs added in one go. */
  kitsAtOnce: 20,
  /** In the currency's smallest unit: 1,000 TND. */
  price: 1_000_000,
} as const;

const hour = v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(24));
const price = v.pipe(
  v.number(),
  v.integer(),
  v.minValue(0),
  v.maxValue(VENUE_LIMITS.price),
);

/** What the settings page sends; the rest of the calendar stays as it is. */
export const CalendarBodySchema = v.object({
  hours: v.pipe(v.array(v.tuple([hour, hour])), v.length(7)),
  slotMin: v.picklist(SLOT_LENGTHS),
  capacity: v.pipe(
    v.number(),
    v.integer(),
    v.minValue(2),
    v.maxValue(VENUE_LIMITS.kits),
  ),
  privateMin: v.pipe(v.number(), v.integer(), v.minValue(1)),
  cancelMin: v.pipe(
    v.number(),
    v.integer(),
    v.minValue(0),
    v.maxValue(7 * 24 * 60),
  ),
  prices: v.object({
    open: price,
    private: price,
    packages: v.object({
      birthday: price,
      'team-building': price,
      school: price,
      league: price,
      'clan-war': price,
    }),
  }),
});
export type CalendarBody = v.InferOutput<typeof CalendarBodySchema>;

export type CalendarProblem =
  /** A day closes before it opens. */
  | 'hours-order'
  /** No day fits a single slot. */
  | 'always-closed'
  /** A private group must fit the places. */
  | 'private-size'
  /** People already booked slots of the old length. */
  | 'slot-booked';

export function calendarProblem(body: CalendarBody): CalendarProblem | null {
  if (body.hours.some(([open, close]) => close < open)) return 'hours-order';
  if (!body.hours.some(([o, c]) => (c - o) * 60 >= body.slotMin)) {
    return 'always-closed';
  }
  return body.privateMin > body.capacity ? 'private-size' : null;
}

/** The venue's calendar after a change. */
export function withCalendar(
  base: BookingConfig,
  body: CalendarBody,
): BookingConfig {
  return { ...base, ...body };
}

/** The part of a calendar the settings page edits. */
export function calendarBody(config: BookingConfig): CalendarBody {
  return {
    hours: config.hours.map(([open, close]) => [open, close]),
    slotMin: (SLOT_LENGTHS as readonly number[]).includes(config.slotMin)
      ? (config.slotMin as CalendarBody['slotMin'])
      : 60,
    capacity: config.capacity,
    privateMin: config.privateMin,
    cancelMin: config.cancelMin,
    prices: {
      open: config.prices.open,
      private: config.prices.private,
      packages: Object.fromEntries(
        PACKAGES.map((p) => [p, config.prices.packages[p]]),
      ) as CalendarBody['prices']['packages'],
    },
  };
}

/** A stored calendar, or the placeholders if it is missing or unreadable. */
export function storedCalendar(json: string | null): BookingConfig | null {
  if (!json) return null;
  try {
    const parsed = v.safeParse(CalendarBodySchema, JSON.parse(json));
    return parsed.success
      ? withCalendar(FIRST_VENUE_BOOKING, parsed.output)
      : null;
  } catch {
    return null;
  }
}

const side = v.pipe(
  v.number(),
  v.minValue(VENUE_LIMITS.minSideM),
  v.maxValue(VENUE_LIMITS.maxSideM),
);
export const MapSizeSchema = v.object({
  mapId: v.pipe(v.string(), v.maxLength(64)),
  widthM: side,
  lengthM: side,
});

export const KitsAddSchema = v.object({
  count: v.pipe(
    v.number(),
    v.integer(),
    v.minValue(1),
    v.maxValue(VENUE_LIMITS.kitsAtOnce),
  ),
});
export const GearStatusSchema = v.object({
  status: v.picklist(GEAR_STATUSES),
});

/** A vest and the blaster paired with it: what one player wears. */
export interface Kit {
  /** `07`, on both labels. */
  readonly number: string;
  readonly vest: Gear;
  readonly blaster: Gear | null;
  readonly ready: boolean;
  /** Neither half exists yet. */
  readonly planned: boolean;
}

export function kitsOf(gear: readonly Gear[]): Kit[] {
  return gear
    .filter((g) => g.kind === 'vest')
    .map((vest) => {
      const blaster = gear.find((g) => g.id === vest.pairedWith) ?? null;
      const both = (status: GearStatus) =>
        vest.status === status &&
        (blaster === null || blaster.status === status);
      return {
        number: vest.label.replace(/^V-/, ''),
        vest,
        blaster,
        ready: both('ready'),
        planned: both('planned'),
      };
    });
}

/** The numbers the next kits get: after the highest one, never reused. */
export function nextKitNumbers(gear: readonly Gear[], count: number): number[] {
  const highest = gear.reduce(
    (max, g) => Math.max(max, Number(g.label.replace(/^\D+/, '')) || 0),
    0,
  );
  return Array.from({ length: count }, (_, i) => highest + i + 1);
}

/** Things only a person can say are done; the app keeps the date. */
export const MANUAL_CHECKS = [
  'minors-law',
  'toy-law',
  'insurance',
  'fire-safety',
  'gear-test',
  'rehearsal',
] as const;
export type ManualCheck = (typeof MANUAL_CHECKS)[number];
/**
 * The project's own steps (ADR-0070, ADR-0073), ticked the same way. A name
 * once used keeps its meaning: the ticks people gave are stored under it.
 */
export const WAY_CHECKS = [
  'partners-page',
  'law-asked',
  'parts-bought',
  'first-hit',
  'place-lent',
  'place-walked',
  'players-asked',
  'place-agreed',
  'own-company',
  'people-paid',
  'second-place',
  'land',
  'safety-asked',
  'shell-printed',
  'range-night',
  'range-day',
  'stats-tried',
  'materials',
  'set-up-timed',
  'wind-tried',
  'full-arena',
  'gear-care',
  'numbers-read',
  'winter-chosen',
] as const;
export const VENUE_CHECKS = [...MANUAL_CHECKS, ...WAY_CHECKS] as const;
export type VenueCheck = (typeof VENUE_CHECKS)[number];
/** Things the app can see for itself. */
export const SEEN_CHECKS = ['map', 'calendar', 'kits', 'team'] as const;
export type SeenCheck = (typeof SEEN_CHECKS)[number];
export type OpeningCheck = SeenCheck | ManualCheck;

export const CheckBodySchema = v.object({
  check: v.picklist(VENUE_CHECKS),
  done: v.boolean(),
});

export interface OpeningLine {
  readonly id: OpeningCheck;
  /** The app sees it; nobody ticks it. */
  readonly seen: boolean;
  readonly done: boolean;
  /** When someone ticked it. */
  readonly at: string | null;
}

export interface TeamMember {
  readonly playerId: string;
  readonly handle: string;
  readonly role: StaffRole;
  readonly since: string;
}
export const StaffAddSchema = v.object({
  handle: v.pipe(v.string(), v.maxLength(80)),
  role: v.picklist(['manager', 'game-master']),
});

export interface OpeningInput {
  readonly maps: readonly ArenaMap[];
  readonly gear: readonly Gear[];
  readonly calendarSet: boolean;
  readonly teamSize: number;
  readonly checks: Readonly<Partial<Record<ManualCheck, string>>>;
}

/**
 * What is left before opening day, the law first. The two legal lines come
 * from our own reading of Tunisian law and need a lawyer's word.
 */
export function openingList(input: OpeningInput): OpeningLine[] {
  const seen = (id: SeenCheck, done: boolean): OpeningLine => ({
    id,
    seen: true,
    done,
    at: null,
  });
  const manual = (id: ManualCheck): OpeningLine => ({
    id,
    seen: false,
    done: input.checks[id] !== undefined,
    at: input.checks[id] ?? null,
  });
  return [
    manual('minors-law'),
    manual('toy-law'),
    manual('insurance'),
    manual('fire-safety'),
    seen('map', input.maps.length > 0 && input.maps.every((m) => m.size)),
    seen('calendar', input.calendarSet),
    // A game needs two players.
    seen('kits', kitsOf(input.gear).filter((k) => k.ready).length >= 2),
    seen('team', input.teamSize >= 2),
    manual('gear-test'),
    manual('rehearsal'),
  ];
}
