import { computed, effect, signal, type Signal } from '@angular/core';
import type { MeasurePic } from './info/measure-pic';

/**
 * Where a value comes from. Only `site` values have a slider and a starting
 * value (a shape to draw, not a strength). The others start empty and stay
 * the owner's: from a datasheet, the maker's instructions or the design
 * (ADR-0037: the app never fills in a strength, a limit or a factor).
 */
export type FieldSource = 'site' | 'datasheet' | 'maker' | 'design';

/**
 * How a site value is set beside its typed number, as SerraCalc does: a
 * tape for a length, a gauge for an angle or a share, a compass for a
 * direction, − and + for a count.
 */
export type FieldControl = 'ruler' | 'gauge' | 'compass' | 'nudge';

/**
 * A value the owner can pick with one tap, from a named table (a steel
 * grade's βw, a bag's weight). Picking is the owner's choice, never a
 * default; `tag` names what it is ("S355").
 */
export interface FieldPick {
  readonly value: number;
  readonly tag?: string;
}

export interface FieldDef<K extends string> {
  readonly key: K;
  readonly unit?: string;
  readonly source: FieldSource;
  /** The result waits for it. */
  readonly required?: boolean;
  /** Site values: the control's range, and where it starts. */
  readonly slider?: { min: number; max: number; step: number; start: number };
  /** The control beside the typed number; a ruler when there's a range. */
  readonly control?: FieldControl;
  /** The drawing of how to measure it, in its ⓘ. */
  readonly picture?: MeasurePic;
  readonly picks?: readonly FieldPick[];
}

export type FieldValues<K extends string> = Readonly<Record<K, number | null>>;

const STORE = 'gabes.build.calc.';

/**
 * One calculator's values: what was typed last on this phone, so a
 * datasheet value is typed once. Site values start at their slider's start;
 * every other value starts empty.
 */
export class CalcForm<K extends string> {
  readonly values;
  /** Required values still empty, in the order of the form. */
  readonly missing: Signal<readonly FieldDef<K>[]>;

  constructor(
    readonly id: string,
    readonly fields: readonly FieldDef<K>[],
  ) {
    const start = Object.fromEntries(
      fields.map((f) => [f.key, f.slider?.start ?? null]),
    ) as Record<K, number | null>;
    this.values = signal<FieldValues<K>>({ ...start, ...this.load() });
    this.missing = computed(() =>
      fields.filter((f) => f.required && this.values()[f.key] === null),
    );
    effect(() => this.save(this.values()));
  }

  set(key: K, value: number | null): void {
    this.values.update((v) => ({ ...v, [key]: value }));
  }

  patch(values: Partial<Record<K, number | null>>): void {
    this.values.update((v) => ({ ...v, ...values }));
  }

  /** A value, or `fallback` when it's empty. */
  get(key: K, fallback = Number.NaN): number {
    return this.values()[key] ?? fallback;
  }

  group(source: FieldSource): readonly FieldDef<K>[] {
    return this.fields.filter((f) => f.source === source);
  }

  /** The values as text, as a saved calculation keeps them. */
  asText(): Record<string, string> {
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(this.values())) {
      if (v !== null) out[k] = String(v);
    }
    return out;
  }

  private load(): Partial<Record<K, number | null>> {
    try {
      const raw = globalThis.localStorage?.getItem(STORE + this.id);
      if (!raw) return {};
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      const keys = new Set<string>(this.fields.map((f) => f.key));
      return Object.fromEntries(
        Object.entries(parsed).filter(
          ([k, v]) =>
            keys.has(k) &&
            (v === null || (typeof v === 'number' && Number.isFinite(v))),
        ),
      ) as Partial<Record<K, number | null>>;
    } catch {
      return {};
    }
  }

  private save(values: FieldValues<K>): void {
    try {
      globalThis.localStorage?.setItem(STORE + this.id, JSON.stringify(values));
    } catch {
      // Private mode or a full disk: the values just aren't remembered.
    }
  }
}

const site = (
  min: number,
  max: number,
  step: number,
  start: number,
  picture?: MeasurePic,
  control: FieldControl = 'ruler',
) => ({
  source: 'site' as const,
  slider: { min, max, step, start },
  control,
  ...(picture ? { picture } : {}),
});

export type CableKey =
  | 'span'
  | 'high'
  | 'drop'
  | 'groundDrop'
  | 'sag'
  | 'hang'
  | 'bearing'
  | 'diameter'
  | 'weight'
  | 'ea'
  | 'mbl'
  | 'rider'
  | 'dynamic'
  | 'required';

export const CABLE_FIELDS: readonly FieldDef<CableKey>[] = [
  { key: 'span', unit: 'm', required: true, ...site(5, 150, 0.5, 30, 'span') },
  {
    key: 'high',
    unit: 'm',
    required: true,
    ...site(1, 25, 0.1, 8, 'anchorHeight'),
  },
  { key: 'drop', unit: 'm', required: true, ...site(0, 15, 0.1, 1.5, 'drop') },
  {
    key: 'groundDrop',
    unit: 'm',
    required: true,
    ...site(-5, 15, 0.1, 0, 'groundDrop'),
  },
  { key: 'sag', unit: 'm', required: true, ...site(0.1, 10, 0.05, 1, 'sag') },
  { key: 'hang', unit: 'm', required: true, ...site(0, 3, 0.05, 1.5, 'hang') },
  {
    key: 'bearing',
    unit: '°',
    ...site(0, 359, 1, 0, 'bearing', 'compass'),
  },
  {
    key: 'diameter',
    unit: 'mm',
    source: 'datasheet',
    picture: 'ropeDiameter',
  },
  { key: 'weight', unit: 'kg/m', source: 'datasheet', required: true },
  { key: 'mbl', unit: 'kN', source: 'datasheet' },
  { key: 'ea', unit: 'kN', source: 'datasheet' },
  { key: 'rider', unit: 'kg', source: 'design', required: true },
  { key: 'dynamic', unit: '×', source: 'design', required: true },
  { key: 'required', unit: '×', source: 'design' },
];

export type ClipKey = 'turnBack' | 'count' | 'saddle';

export const CLIP_FIELDS: readonly FieldDef<ClipKey>[] = [
  {
    key: 'turnBack',
    unit: 'mm',
    source: 'maker',
    required: true,
    picture: 'turnBack',
  },
  {
    key: 'count',
    source: 'maker',
    required: true,
    picks: [
      { value: 2 },
      { value: 3 },
      { value: 4 },
      { value: 5 },
      { value: 6 },
    ],
  },
  {
    key: 'saddle',
    unit: 'mm',
    source: 'maker',
    required: true,
    picture: 'turnBack',
  },
];

export type TimberKey =
  | 'span'
  | 'width'
  | 'depth'
  | 'spacing'
  | 'areaLoad'
  | 'point'
  | 'allowable'
  | 'shear'
  | 'e'
  | 'ratio';

export const TIMBER_FIELDS: readonly FieldDef<TimberKey>[] = [
  {
    key: 'span',
    unit: 'm',
    required: true,
    ...site(0.3, 6, 0.05, 1.2, 'beamSpan'),
  },
  {
    key: 'width',
    unit: 'mm',
    required: true,
    ...site(20, 300, 5, 45, 'section'),
  },
  {
    key: 'depth',
    unit: 'mm',
    required: true,
    ...site(20, 400, 5, 145, 'section'),
  },
  {
    key: 'spacing',
    unit: 'm',
    required: true,
    ...site(0.1, 2, 0.05, 0.4, 'beamSpan'),
  },
  { key: 'allowable', unit: 'N/mm²', source: 'datasheet', required: true },
  { key: 'shear', unit: 'N/mm²', source: 'datasheet' },
  { key: 'e', unit: 'N/mm²', source: 'datasheet', required: true },
  { key: 'areaLoad', unit: 'kN/m²', source: 'design', required: true },
  { key: 'point', unit: 'kN', source: 'design' },
  {
    key: 'ratio',
    unit: 'L/…',
    source: 'design',
    required: true,
    picks: [{ value: 200 }, { value: 300 }, { value: 400 }],
  },
];

export type WeldKey = 'leg' | 'length' | 'fu' | 'betaW' | 'gamma' | 'load';

export const WELD_FIELDS: readonly FieldDef<WeldKey>[] = [
  { key: 'leg', unit: 'mm', required: true, ...site(3, 15, 0.5, 5, 'weldLeg') },
  {
    key: 'length',
    unit: 'mm',
    required: true,
    ...site(10, 600, 5, 100, 'weldLength'),
  },
  { key: 'fu', unit: 'N/mm²', source: 'datasheet', required: true },
  {
    key: 'betaW',
    source: 'design',
    required: true,
    // EN 1993-1-8, table 4.1.
    picks: [
      { value: 0.8, tag: 'S235' },
      { value: 0.85, tag: 'S275' },
      { value: 0.9, tag: 'S355' },
      { value: 1, tag: 'S420–S460' },
    ],
  },
  {
    key: 'gamma',
    source: 'design',
    required: true,
    picks: [{ value: 1.25, tag: 'EN 1993-1-8' }],
  },
  { key: 'load', unit: 'kN', source: 'design' },
];

export type AnchorKey =
  | 'force'
  | 'angle'
  | 'length'
  | 'width'
  | 'height'
  | 'cover'
  | 'concrete'
  | 'soil'
  | 'friction'
  | 'factor';

export const ANCHOR_FIELDS: readonly FieldDef<AnchorKey>[] = [
  { key: 'force', unit: 'kN', source: 'design', required: true },
  {
    key: 'angle',
    unit: '°',
    required: true,
    ...site(0, 90, 1, 30, undefined, 'gauge'),
  },
  { key: 'length', unit: 'm', required: true, ...site(0.3, 4, 0.05, 1.2) },
  { key: 'width', unit: 'm', required: true, ...site(0.3, 4, 0.05, 1) },
  { key: 'height', unit: 'm', required: true, ...site(0.2, 3, 0.05, 0.8) },
  { key: 'cover', unit: 'm', required: true, ...site(0, 2, 0.05, 0) },
  {
    key: 'concrete',
    unit: 'kN/m³',
    source: 'datasheet',
    required: true,
    // EN 1991-1-1, table A.1: normal-weight concrete, plain and reinforced.
    picks: [
      { value: 24, tag: 'EN 1991-1-1' },
      { value: 25, tag: 'EN 1991-1-1' },
    ],
  },
  { key: 'soil', unit: 'kN/m³', source: 'design' },
  { key: 'friction', source: 'design', required: true },
  { key: 'factor', source: 'design', required: true },
];

export type ConcreteKey =
  | 'count'
  | 'size'
  | 'depth'
  | 'extra'
  | 'cement'
  | 'sand'
  | 'gravel'
  | 'water'
  | 'bag'
  | 'moisture';

export const CONCRETE_FIELDS: readonly FieldDef<ConcreteKey>[] = [
  { key: 'count', required: true, ...site(1, 30, 1, 4, undefined, 'nudge') },
  {
    key: 'size',
    unit: 'm',
    required: true,
    ...site(0.2, 1.5, 0.05, 0.4, 'footing'),
  },
  {
    key: 'depth',
    unit: 'm',
    required: true,
    ...site(0.3, 2.5, 0.05, 0.8, 'footing'),
  },
  {
    key: 'extra',
    unit: '%',
    required: true,
    ...site(0, 30, 1, 10, undefined, 'gauge'),
  },
  {
    key: 'bag',
    unit: 'kg',
    source: 'datasheet',
    required: true,
    picks: [{ value: 25 }, { value: 35 }, { value: 50 }],
  },
  { key: 'cement', source: 'design', required: true },
  { key: 'sand', source: 'design', required: true },
  { key: 'gravel', source: 'design', required: true },
  {
    key: 'water',
    source: 'design',
    required: true,
    picks: [{ value: 0.45 }, { value: 0.5 }, { value: 0.55 }],
  },
  // Measured on Tests (water in the sand); empty: dry sand.
  { key: 'moisture', unit: '%', source: 'site' },
];

export type CutKey = 'stock' | 'kerf';

export const CUT_FIELDS: readonly FieldDef<CutKey>[] = [
  {
    key: 'stock',
    unit: 'mm',
    required: true,
    ...site(500, 6000, 100, 4800),
    picks: [{ value: 3000 }, { value: 4800 }, { value: 6000 }],
  },
  { key: 'kerf', unit: 'mm', required: true, ...site(0, 10, 0.5, 3, 'kerf') },
];

export type PalmKey =
  | 'circBase'
  | 'circAttach'
  | 'attach'
  | 'hollow'
  | 'lean'
  | 'height'
  | 'strength'
  | 'gamma'
  | 'pull'
  | 'down'
  | 'crown'
  | 'wind';

/**
 * The trunk estimate (ADR-0037, second addendum). The trunk's sizes come
 * from the tape and the palm's page; the stem's strength from a test or a
 * study of the species, never from the app.
 */
export const PALM_FIELDS: readonly FieldDef<PalmKey>[] = [
  {
    key: 'circBase',
    unit: 'cm',
    required: true,
    ...site(40, 300, 1, 150, 'circumference'),
  },
  {
    key: 'attach',
    unit: 'm',
    required: true,
    ...site(1, 20, 0.1, 6, 'anchorHeight'),
  },
  {
    key: 'lean',
    unit: '°',
    required: true,
    ...site(0, 30, 0.5, 0, 'lean', 'gauge'),
  },
  {
    key: 'hollow',
    unit: 'cm',
    required: true,
    ...site(0, 80, 1, 0, 'hollow'),
  },
  {
    key: 'circAttach',
    unit: 'cm',
    source: 'site',
    picture: 'circumference',
  },
  { key: 'height', unit: 'm', source: 'site', picture: 'anchorHeight' },
  { key: 'strength', unit: 'N/mm²', source: 'datasheet', required: true },
  { key: 'gamma', unit: '×', source: 'design', required: true },
  { key: 'pull', unit: 'kN', source: 'design' },
  { key: 'down', unit: 'kN', source: 'design' },
  { key: 'crown', unit: 'kN', source: 'design' },
  { key: 'wind', unit: 'kN', source: 'design' },
];
