import type { Localized } from '../models';
import type { CinemaSeating } from './cinema-element';
import type { ClimbWall } from './climb-wall';
import type { PaintballField } from './paintball';

/**
 * The construction module's vocabulary (ADR-0037): building the
 * acrobranche course before it opens. Pure data, like the rest of the
 * domain. Every safety limit is entered by the owner with its source; the
 * app never invents one, and it never marks a palm as safe.
 */

// ------------------------------------------------------------ library --

export type MaterialCategory =
  | 'cable'
  | 'connector'
  | 'timber'
  | 'fixing'
  | 'steel'
  | 'concrete'
  | 'ppe'
  | 'tool'
  | 'other';

export const MATERIAL_CATEGORIES: readonly MaterialCategory[] = [
  'cable',
  'connector',
  'timber',
  'fixing',
  'steel',
  'concrete',
  'ppe',
  'tool',
  'other',
];

/** How an item is counted in stock. */
export type StockUnit =
  'piece' | 'm' | 'kg' | 'l' | 'bag' | 'box' | 'roll' | 'sheet' | 'pair';

export const STOCK_UNITS: readonly StockUnit[] = [
  'piece',
  'm',
  'kg',
  'l',
  'bag',
  'box',
  'roll',
  'sheet',
  'pair',
];

/**
 * The outline the visual finder asks about, and the drawing an item shows
 * until it has a photo of its own.
 */
export type ItemShape =
  | 'wire'
  | 'loop'
  | 'u-bolt'
  | 'shackle'
  | 'hook'
  | 'ring'
  | 'wheel'
  | 'rod'
  | 'plate'
  | 'plank'
  | 'post'
  | 'tube'
  | 'bag'
  | 'strap'
  | 'helmet'
  | 'tool';

export const ITEM_SHAPES: readonly ItemShape[] = [
  'wire',
  'loop',
  'u-bolt',
  'shackle',
  'hook',
  'ring',
  'wheel',
  'rod',
  'plate',
  'plank',
  'post',
  'tube',
  'bag',
  'strap',
  'helmet',
  'tool',
];

/** Specs kept as fields, so they can be searched and compared. */
export type SpecKey =
  | 'diameterMm'
  | 'lengthMm'
  | 'widthMm'
  | 'thicknessMm'
  | 'construction'
  | 'grade'
  | 'material'
  | 'finish'
  | 'wllKg'
  | 'mblKn'
  | 'standard'
  | 'thread'
  | 'weightKgPerM';

export const SPEC_KEYS: readonly SpecKey[] = [
  'diameterMm',
  'lengthMm',
  'widthMm',
  'thicknessMm',
  'construction',
  'grade',
  'material',
  'finish',
  'wllKg',
  'mblKn',
  'standard',
  'thread',
  'weightKgPerM',
];

/** Specs that hold a number; the others hold text. */
export const NUMERIC_SPECS: ReadonlySet<SpecKey> = new Set<SpecKey>([
  'diameterMm',
  'lengthMm',
  'widthMm',
  'thicknessMm',
  'wllKg',
  'mblKn',
  'weightKgPerM',
]);

export type Specs = Readonly<Partial<Record<SpecKey, string>>>;

/** A material or part, as the library describes it. */
export interface LibraryItem {
  readonly id: string;
  readonly category: MaterialCategory;
  readonly shape: ItemShape;
  readonly threaded: boolean;
  readonly name: Localized;
  /** Trade and site names, in any language: they're searched too. */
  readonly aliases: readonly string[];
  readonly unit: StockUnit;
  readonly specs: Specs;
  readonly description: Localized;
  /** How to recognise it, and how to tell it from look-alikes. */
  readonly recognise: Localized;
  /** Correct use and common mistakes. */
  readonly use: Localized;
  /** When it leaves service. */
  readonly discard: Localized;
  readonly photoIds: readonly string[];
  /** Below this, it goes on the shopping list; null: not watched. */
  readonly minStock: number | null;
  /** Tracked by batch, with the supplier's certificate. */
  readonly tracksBatches: boolean;
  /** Bought on reels and cut to length (cable, rope). */
  readonly isReel: boolean;
  readonly guideIds: readonly string[];
  /** Shipped with the app; the owner's edits replace it. */
  readonly starter: boolean;
  readonly archived: boolean;
}

// -------------------------------------------------------------- stock --

/** Where things are kept. */
export interface Store {
  readonly id: string;
  readonly name: string;
  readonly archived: boolean;
}

/** A delivery of one item, with its paperwork. */
export interface Batch {
  readonly id: string;
  readonly itemId: string;
  /** The supplier's batch, heat or lot number. */
  readonly code: string;
  readonly supplier: string;
  readonly receivedOn: string;
  /** Certificate or declaration of conformity on file. */
  readonly certificate: string;
  readonly certificatePhotoIds: readonly string[];
  /** For a reel: its length when it arrived, m. */
  readonly startLengthM: number | null;
  readonly note: string;
}

export type MovementKind =
  'received' | 'issued' | 'returned' | 'moved' | 'scrapped' | 'counted';

export const MOVEMENT_KINDS: readonly MovementKind[] = [
  'received',
  'issued',
  'returned',
  'moved',
  'scrapped',
  'counted',
];

/**
 * One thing that happened to stock. Levels are the sum of movements, so two
 * phones offline never overwrite each other. `counted` sets the level at its
 * store (a stock-take); the others add or take away.
 */
export interface Movement {
  readonly id: string;
  readonly itemId: string;
  readonly kind: MovementKind;
  /** Always positive; for `counted`, the level that was counted. */
  readonly quantity: number;
  readonly storeId: string;
  /** For `moved`: where it went. */
  readonly toStoreId: string | null;
  /** For `issued` and `returned`: the course element. */
  readonly elementId: string | null;
  readonly batchId: string | null;
  readonly at: string;
  readonly note: string;
  readonly photoIds: readonly string[];
}

// ----------------------------------------------------------- elements --

export type ElementKind =
  | 'tower'
  | 'platform'
  | 'cable-span'
  | 'zipline'
  | 'bridge'
  | 'net'
  /** Planks hanging one by one from two cables, a gap between each. */
  | 'plank-steps'
  /** Upright beams hanging from a cable, to cross from one to the next. */
  | 'hanging-beams'
  /** Logs hanging on ropes, swinging under the feet. */
  | 'hanging-logs'
  /** A slatted barrel on the cable, to crawl or walk through. */
  | 'barrel'
  | 'ladder'
  /** Stairs from the ground up to a platform. */
  | 'stairs'
  | 'pole'
  /** A climbing wall: on a tower's side, or standing on its own. */
  | 'climbing-wall'
  /** A paintball field: its netting, walls and bunkers (`paintball.ts`). */
  | 'paintball-field'
  | 'house'
  | 'ground-anchor'
  | 'other'
  // The site around the course: not games, nothing hangs on them.
  | 'fence'
  /** Slats round the foot of a palm, keeping people and wire off it. */
  | 'trunk-guard'
  | 'main-gate'
  | 'side-gate'
  | 'toilet'
  | 'kitchen'
  | 'meeting-room'
  /** The open-air cinema: its ground, screen and chairs (`cinema-element.ts`). */
  | 'cinema';

export const ELEMENT_KINDS: readonly ElementKind[] = [
  'tower',
  'platform',
  'cable-span',
  'zipline',
  'bridge',
  'net',
  'plank-steps',
  'hanging-beams',
  'hanging-logs',
  'barrel',
  'ladder',
  'stairs',
  'pole',
  'climbing-wall',
  'paintball-field',
  'house',
  'ground-anchor',
  'other',
  'fence',
  'trunk-guard',
  'main-gate',
  'side-gate',
  'toilet',
  'kitchen',
  'meeting-room',
  'cinema',
];

/**
 * The park's buildings, gates and fence (ADR-0037): drawn on the plan with
 * the games, but nothing hangs on them, lines don't end at them, and they
 * aren't counted as games or handed over to the equipment register.
 */
export const SITE_KINDS: ReadonlySet<ElementKind> = new Set<ElementKind>([
  'fence',
  'trunk-guard',
  'main-gate',
  'side-gate',
  'toilet',
  'kitchen',
  'meeting-room',
  'house',
  'cinema',
]);

/** The games, in the order the tray shows them. */
export const GAME_KINDS: readonly ElementKind[] = ELEMENT_KINDS.filter(
  (k) => !SITE_KINDS.has(k),
);

/** How an element is fixed to a palm or the ground. */
export type AttachMethod =
  | 'cable-wrap'
  | 'sling'
  | 'clamp-bolts'
  | 'knee-braces'
  | 'ground-footing'
  | 'other';

export const ATTACH_METHODS: readonly AttachMethod[] = [
  'cable-wrap',
  'sling',
  'clamp-bolts',
  'knee-braces',
  'ground-footing',
  'other',
];

/**
 * One fixing of an element, as built: which palm (or none, for the
 * ground), how, how high, and with what hardware. Descriptive only: the
 * app holds no strength for any of it.
 */
export interface Attachment {
  readonly id: string;
  readonly palmId: string | null;
  readonly method: AttachMethod;
  readonly heightM: number | null;
  /** The hardware, as the owner writes it: "2 × M16 rod, 4 clips". */
  readonly hardware: string;
  /** Battens under the wrap or sling, all round the trunk. */
  readonly battens: boolean;
  readonly note: string;
}

export type ElementStage =
  'planned' | 'building' | 'built' | 'checked' | 'handed-over';

export const ELEMENT_STAGES: readonly ElementStage[] = [
  'planned',
  'building',
  'built',
  'checked',
  'handed-over',
];

export interface PlanLine {
  readonly itemId: string;
  readonly quantity: number;
}

/**
 * A place on the park's site plan, in metres from the plan's origin: x to
 * the east, y to the north. It is a sketch for building, not a survey.
 */
export interface PlanPoint {
  readonly x: number;
  readonly y: number;
}

/** A platform, cable, bridge or anchor of the course. */
/** A building's or gate's size, m. */
export interface ElementSize {
  /** Along its front. */
  readonly widthM: number;
  /** From front to back. */
  readonly depthM: number;
  readonly heightM: number;
}

export interface CourseElement {
  readonly id: string;
  /** The code painted on site, e.g. "A-03". */
  readonly code: string;
  readonly name: string;
  readonly kind: ElementKind;
  readonly stage: ElementStage;
  /** The palms it hangs on, in order along it. */
  readonly palmIds: readonly string[];
  /**
   * Where it stands on the site plan: a tower's place, or the start of a
   * line that doesn't start at a palm (a zip line from a tower). Absent in
   * records saved before the plan existed.
   */
  readonly at?: PlanPoint | null;
  /** The tower or platform a line starts at: it moves with it. */
  readonly fromId?: string | null;
  /** The tower or platform a line ends at, after its palms. */
  readonly toId?: string | null;
  /**
   * Where the GPS put it (its start, for a line or a fence), standing
   * there. Like a palm's fix, it also ties the plan to the map.
   */
  readonly lat?: number | null;
  readonly lon?: number | null;
  /** A fence's corners after its start, in order. */
  readonly corners?: readonly PlanPoint[];
  /** A climbing wall's face and holds (`climb-wall.ts`). */
  readonly wall?: ClimbWall;
  /** A paintball field's layout (`paintball.ts`). */
  readonly field?: PaintballField;
  /** The cinema's rows of chairs (`cinema-element.ts`). */
  readonly seating?: CinemaSeating;
  /** A building's or a gate's size, set by the owner (`element-shape.ts`). */
  readonly size?: ElementSize | null;
  /**
   * Which way it faces, degrees counter-clockwise from its front facing
   * south; only for what stands on its own (`canTurn`).
   */
  readonly turnDeg?: number;
  /** How it is fixed, palm by palm (as built, typed by the owner). */
  readonly attachments?: readonly Attachment[];
  /** A fence that comes back to its start: it encloses an area. */
  readonly closed?: boolean;
  /** The element a fence goes with (the landing it closes off, say). */
  readonly forId?: string | null;
  /** How sure its GPS fix is, m (about one standard deviation). */
  readonly accuracyM?: number | null;
  /** How many fixes were averaged into it. */
  readonly fixes?: number;
  readonly plan: readonly PlanLine[];
  /** The day it first carried a load (test or riders): upkeep counts from it. */
  readonly firstLoadOn?: string | null;
  readonly note: string;
  readonly photoIds: readonly string[];
  /**
   * Set when it was deleted. The log is never edited: a deletion is one
   * more "saved" event carrying this, and the element drops out of the
   * state. Saving it again without it brings it back (undo).
   */
  readonly deletedAt?: string | null;
}

// -------------------------------------------------------------- palms --

export type CrownState = 'healthy' | 'thin' | 'dead' | 'unknown';

export const CROWN_STATES: readonly CrownState[] = [
  'healthy',
  'thin',
  'dead',
  'unknown',
];

export type PalmDefect =
  | 'cavity'
  | 'rot'
  | 'insect-holes'
  | 'cracks'
  | 'wounds'
  | 'fire-damage'
  | 'leaning-more';

export const PALM_DEFECTS: readonly PalmDefect[] = [
  'cavity',
  'rot',
  'insect-holes',
  'cracks',
  'wounds',
  'fire-damage',
  'leaning-more',
];

/** A palm used as an anchor, and what was recorded about it. */
export interface Palm {
  readonly id: string;
  /** The code on its tag, e.g. "P-07". */
  readonly code: string;
  readonly species: string;
  readonly heightM: number | null;
  /** Measured with a tape, at about 1 m above the ground. */
  readonly circumferenceBaseCm: number | null;
  readonly circumferenceAttachCm: number | null;
  readonly attachHeightM: number | null;
  readonly leanDeg: number | null;
  /** Compass direction the trunk leans towards, degrees. */
  readonly leanTowardDeg: number | null;
  readonly crown: CrownState;
  readonly defects: readonly PalmDefect[];
  readonly irrigationNear: boolean;
  readonly diggingNear: boolean;
  readonly soil: string;
  readonly lat: number | null;
  readonly lon: number | null;
  /** How sure its GPS fix is, m (about one standard deviation). */
  readonly accuracyM?: number | null;
  /** How many fixes were averaged into it. */
  readonly fixes?: number;
  /** Where it stands on the site plan; absent until placed. */
  readonly at?: PlanPoint | null;
  readonly note: string;
  readonly photoIds: readonly string[];
  /** Set when it was deleted (a palm added by mistake, or cut down). */
  readonly deletedAt?: string | null;
}

/** A cable's pull on a palm, saved from the cable calculator. */
export interface PalmLoad {
  readonly id: string;
  readonly palmId: string;
  readonly elementId: string;
  /** Largest tension at this end, kN. */
  readonly forceKn: number;
  /** Compass direction the cable pulls the palm towards, degrees. */
  readonly towardDeg: number;
  /** Angle of the cable below the horizontal at the palm, degrees. */
  readonly belowHorizontalDeg: number;
  readonly heightM: number;
  readonly calcId: string | null;
  readonly at: string;
}

/** One step of a pull test: a load and the tilt it made at the base. */
export interface PullStep {
  readonly loadKn: number;
  readonly tiltDeg: number;
}

export interface PullTest {
  readonly id: string;
  readonly palmId: string;
  readonly on: string;
  readonly tester: string;
  readonly ropeHeightM: number;
  readonly towardDeg: number | null;
  readonly steps: readonly PullStep[];
  readonly note: string;
}

/** The only record that makes a palm usable: written by a qualified person. */
export interface SignOff {
  readonly id: string;
  readonly palmId: string;
  readonly name: string;
  readonly qualification: string;
  readonly on: string;
  /** The largest pull they accepted, kN. */
  readonly acceptedLoadKn: number;
  readonly nextAssessmentOn: string;
  readonly note: string;
  readonly withdrawn: boolean;
}

// ---------------------------------------------------------- readings --

export type ReadingKind =
  | 'tilt'
  | 'level'
  | 'height'
  | 'bearing'
  | 'position'
  | 'length'
  /** A cable's tension from its swing, kN; value2 = the swing, Hz. */
  | 'tension';

/** A measurement saved from a tool, to a palm or an element. */
export interface Reading {
  readonly id: string;
  readonly kind: ReadingKind;
  readonly value: number;
  /** Second value: the level's other axis, or the position's longitude. */
  readonly value2: number | null;
  /** How far off it may be, in the value's unit. */
  readonly accuracy: number | null;
  readonly palmId: string | null;
  readonly elementId: string | null;
  readonly label: string;
  readonly at: string;
}

// ------------------------------------------------------- calculations --

export type CalculatorId =
  | 'cable'
  | 'clips'
  | 'timber'
  | 'weld'
  | 'concrete'
  | 'cut-list'
  | 'palm'
  | 'anchor';

/** A calculator's inputs and results, saved to an element. */
export interface SavedCalc {
  readonly id: string;
  readonly calculator: CalculatorId;
  readonly elementId: string | null;
  readonly title: string;
  readonly inputs: Readonly<Record<string, number | string | boolean>>;
  readonly results: Readonly<Record<string, number | string>>;
  readonly at: string;
}

// ------------------------------------------------------------ weather --

export type BuildTask =
  'welding' | 'height' | 'lifting' | 'concrete' | 'painting';

export const BUILD_TASKS: readonly BuildTask[] = [
  'welding',
  'height',
  'lifting',
  'concrete',
  'painting',
];

/** The owner's limits for a task, each with where it came from. */
export interface TaskLimits {
  readonly task: BuildTask;
  readonly maxWindKmh: number | null;
  readonly maxRainMm: number | null;
  readonly minTempC: number | null;
  readonly maxTempC: number | null;
  readonly source: string;
}

// ------------------------------------------------------------- safety --

/** A daily safety talk, read and ticked before work. */
export interface SafetyTalk {
  readonly id: string;
  readonly on: string;
  readonly topic: string;
  readonly points: readonly string[];
  readonly attendees: readonly string[];
  readonly at: string;
}

export type PermitKind = 'hot-work' | 'height';

export interface Permit {
  readonly id: string;
  readonly kind: PermitKind;
  readonly elementId: string | null;
  readonly place: string;
  readonly startsAt: string;
  readonly endsAt: string;
  /** Ids of the checks ticked from the permit's list. */
  readonly checks: readonly string[];
  readonly issuedBy: string;
  readonly closedAt: string | null;
  readonly closeNote: string;
}

/** The owner has read and approved a guide in a language. */
export interface GuideApproval {
  readonly guideId: string;
  readonly lang: 'ar' | 'fr' | 'en';
  readonly at: string;
}

/** An element handed over to the park's register. */
export interface Handover {
  readonly elementId: string;
  readonly equipmentId: string | null;
  readonly at: string;
}
