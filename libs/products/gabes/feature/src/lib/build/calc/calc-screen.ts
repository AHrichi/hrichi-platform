import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  parseCutLine,
  type AdviceContext,
  type AdviceOption,
  beam,
  type CableInputs,
  cableInputProblems,
  cableIssues,
  calculateCable,
  clipIssues,
  concreteIssues,
  type InputIssues,
  palmIssues,
  ROPE_TYPES,
  type RopeConstruction,
  ropeConstructionOf,
  ropeWeightKgPerM,
  timberIssues,
  weldIssues,
  anchorIssues,
  type CalculatorId,
  clipPositions,
  concrete,
  convert,
  currentLoads,
  fitPullTest,
  type PalmCapacityInputs,
  palmCapacity,
  palmCapacityInputProblems,
  palmPull,
  CEMENT_KG_PER_M3,
  cutList,
  type CutPiece,
  DRY_VOLUME_FACTOR,
  SAND_KG_PER_M3,
  filletWeld,
  groundAnchor,
  type FootingShape,
  knToKgf,
  specNumber,
  UNITS,
} from '@ah/products/gabes/domain';
import {
  AhButton,
  AhMetricCard,
  AhNumberField,
  AhSegmentedControl,
  type MetricCardVariant,
  type TabItem,
  AhFoldSection,
} from '@ah/ui';
import { AdvicePanel } from '../advice/advice-panel';
import { BuildI18n } from '../build-i18n';
import { BuildStore } from '../build-store';
import {
  CABLE_FIELDS,
  type CableKey,
  CalcForm,
  CLIP_FIELDS,
  type ClipKey,
  CONCRETE_FIELDS,
  type ConcreteKey,
  CUT_FIELDS,
  type CutKey,
  type FieldDef,
  PALM_FIELDS,
  type PalmKey,
  TIMBER_FIELDS,
  type TimberKey,
  WELD_FIELDS,
  type WeldKey,
  ANCHOR_FIELDS,
  type AnchorKey,
} from './calc-fields';
import {
  CalcFieldsPanel,
  type FieldExplain,
  type FieldIssue,
} from './calc-fields-panel';
import { InfoTip } from './info/info-tip';
import { BeamDiagram } from './diagrams/beam-diagram';
import { CableDiagram } from './diagrams/cable-diagram';
import { ClipDiagram } from './diagrams/clip-diagram';
import { CutDiagram } from './diagrams/cut-diagram';
import { FootingDiagram } from './diagrams/footing-diagram';
import { PalmDiagram } from './diagrams/palm-diagram';
import { WeldDiagram } from './diagrams/weld-diagram';
import { AnchorDiagram } from './diagrams/anchor-diagram';
import { PageLead } from '../help/page-lead';

type Tab =
  | 'cable'
  | 'palm'
  | 'clips'
  | 'timber'
  | 'weld'
  | 'concrete'
  | 'anchor'
  | 'cuts'
  | 'units';

const TABS: readonly Tab[] = [
  'cable',
  'palm',
  'clips',
  'timber',
  'weld',
  'concrete',
  'anchor',
  'cuts',
  'units',
];

export interface Step {
  readonly label: string;
  /** The formula, with the numbers once they are known. */
  readonly math: string;
}

export interface Metric {
  readonly label: string;
  readonly value: string;
  readonly unit?: string;
  readonly hint?: string;
  readonly variant?: MetricCardVariant;
}

export interface Verdict {
  readonly tone: 'ok' | 'warn' | 'bad';
  readonly text: string;
  readonly details?: readonly string[];
}

/** The words each calculator explains, in its "How it's worked out". */
const TERMS = {
  cable: ['mbl', 'ea', 'dynamic', 'safety', 'pretension', 'sagRatio'],
  palm: ['sectionModulus', 'safety'],
  clips: ['thimble'],
  timber: [
    'sectionModulus',
    'allowable',
    'modulusE',
    'deflection',
    'shearStress',
  ],
  weld: ['throat', 'fu', 'betaW', 'gammaM2'],
  concrete: ['mix', 'wc'],
  anchor: ['uplift', 'friction', 'safety'],
  cuts: ['kerf', 'offcut'],
  units: [],
} as const;

const ROPE_STORE = 'gabes.build.calc.rope';

function loadRope(): RopeConstruction | null {
  try {
    const raw = globalThis.localStorage?.getItem(ROPE_STORE);
    return ROPE_TYPES.some((t) => t.id === raw)
      ? (raw as RopeConstruction)
      : null;
  } catch {
    return null;
  }
}

const limits = (fields: readonly FieldDef<string>[], key: string) => {
  const s = fields.find((f) => f.key === key)?.slider;
  return { min: s?.min ?? 0, max: s?.max ?? 100 };
};

/**
 * The calculators (ADR-0037), laid out like LuxPath's field calculator: the
 * drawing and how it's worked out on one side, the values and the results
 * on the other, everything live. Values you measure have a slider; every
 * strength, limit and factor stays empty until you type it, and the result
 * says which ones it still waits for.
 */
@Component({
  selector: 'ga-calc-screen',
  imports: [
    PageLead,
    AhFoldSection,
    AdvicePanel,
    AhButton,
    AhMetricCard,
    AhNumberField,
    AhSegmentedControl,
    BeamDiagram,
    CableDiagram,
    CalcFieldsPanel,
    ClipDiagram,
    CutDiagram,
    FootingDiagram,
    InfoTip,
    PalmDiagram,
    RouterLink,
    WeldDiagram,
    AnchorDiagram,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './calc-screen.html',
  styleUrls: ['../build.scss', './calc-screen.scss'],
})
export class CalcScreen {
  protected readonly i18n = inject(BuildI18n);
  protected readonly store = inject(BuildStore);
  private readonly fieldsPanel = viewChild(CalcFieldsPanel);

  protected readonly tab = signal<Tab>('cable');
  protected readonly tabs = computed<TabItem<Tab>[]>(() => {
    const t = this.i18n.t().calc.tabs;
    return TABS.map((id) => ({ id, label: t[id] }));
  });

  protected readonly cableForm = new CalcForm<CableKey>('cable', CABLE_FIELDS);
  protected readonly clipForm = new CalcForm<ClipKey>('clips', CLIP_FIELDS);
  protected readonly timberForm = new CalcForm<TimberKey>(
    'timber',
    TIMBER_FIELDS,
  );
  protected readonly weldForm = new CalcForm<WeldKey>('weld', WELD_FIELDS);
  protected readonly concreteForm = new CalcForm<ConcreteKey>(
    'concrete',
    CONCRETE_FIELDS,
  );
  protected readonly anchorForm = new CalcForm<AnchorKey>(
    'anchor',
    ANCHOR_FIELDS,
  );
  protected readonly cutForm = new CalcForm<CutKey>('cuts', CUT_FIELDS);
  protected readonly palmForm = new CalcForm<PalmKey>('palm', PALM_FIELDS);
  protected readonly shape = signal<FootingShape>('round');
  protected readonly pieces = signal('');
  protected readonly unitValue = signal<number | null>(1);
  protected readonly unitFrom = signal('kN');
  protected readonly unitTo = signal('kgf');

  protected readonly limits = {
    span: limits(CABLE_FIELDS, 'span'),
    sag: limits(CABLE_FIELDS, 'sag'),
    beam: limits(TIMBER_FIELDS, 'span'),
    leg: limits(WELD_FIELDS, 'leg'),
    depth: limits(CONCRETE_FIELDS, 'depth'),
    attach: limits(PALM_FIELDS, 'attach'),
  };

  protected readonly elementId = signal('');
  protected readonly highPalm = signal('');
  protected readonly lowPalm = signal('');
  protected readonly cableItem = signal('');
  /** The palm the trunk estimate is for. */
  protected readonly palmId = signal('');
  protected readonly message = signal('');
  protected readonly libraryNote = signal('');

  /** The open calculator's form, for the "still needed" list. */
  protected readonly form = computed(() => {
    switch (this.tab()) {
      case 'cable':
        return this.cableForm;
      case 'clips':
        return this.clipForm;
      case 'timber':
        return this.timberForm;
      case 'weld':
        return this.weldForm;
      case 'concrete':
        return this.concreteForm;
      case 'anchor':
        return this.anchorForm;
      case 'cuts':
        return this.cutForm;
      case 'palm':
        return this.palmForm;
      default:
        return null;
    }
  });

  protected readonly labels = computed(() => this.i18n.t().calc.labels);
  protected readonly hints = computed(() => this.i18n.t().calc.hints);
  /** Each value's ⓘ: what it is and how to get it. */
  protected readonly explain = computed(
    () =>
      (
        this.i18n.t().calc.explain as Record<
          string,
          Record<string, FieldExplain>
        >
      )[this.tab()] ?? {},
  );
  /** The words the open calculator uses, each with its ⓘ. */
  protected readonly terms = computed(() => {
    const all = this.i18n.t().calc.terms;
    return TERMS[this.tab()].map((id) => ({ id, ...all[id] }));
  });

  /** The construction of the cable, for the weight estimate ('' unknown). */
  protected readonly rope = signal<RopeConstruction | null>(loadRope());
  protected readonly ropeTypes = ROPE_TYPES;
  /** The weight the app last estimated, so a typed one is never replaced. */
  private readonly autoWeight = signal<number | null>(null);
  protected readonly ropeEstimate = computed(() => {
    const rope = this.rope();
    const d = this.cableForm.values().diameter;
    return rope && d !== null ? ropeWeightKgPerM(rope, d) : null;
  });

  /** Checks between the open calculator's values (input-rules.ts). */
  protected readonly issues = computed<Readonly<Record<string, FieldIssue>>>(
    () => {
      const raw = this.rawIssues();
      const copy = this.i18n.t().calc.issues as Record<
        string,
        (...args: string[]) => string
      >;
      const fmt = (v: number) => this.n(v, Number.isInteger(v) ? 0 : 2);
      return Object.fromEntries(
        Object.entries(raw).map(([key, issue]) => [
          key,
          {
            text: copy[issue.id](...issue.args.map(fmt)),
            tone: issue.severity,
          },
        ]),
      );
    },
  );
  private readonly rawIssues = computed<InputIssues>(() => {
    switch (this.tab()) {
      case 'cable':
        return cableIssues(this.cableForm.values(), {
          construction: this.rope(),
          diameterMm: this.cableForm.values().diameter,
        });
      case 'clips':
        return clipIssues(this.clipForm.values());
      case 'timber':
        return timberIssues(this.timberForm.values());
      case 'weld':
        return weldIssues(this.weldForm.values());
      case 'concrete':
        return concreteIssues(this.concreteForm.values());
      case 'anchor':
        return anchorIssues(this.anchorForm.values());
      case 'palm':
        return palmIssues(this.palmForm.values());
      default:
        return {};
    }
  });

  /** Worked out from what's given, under the value it explains. */
  protected readonly notes = computed<Readonly<Record<string, string>>>(() => {
    const c = this.i18n.t().calc;
    const out: Record<string, string> = {};
    switch (this.tab()) {
      case 'cable': {
        const { span, sag, weight } = this.cableForm.values();
        if (span && sag !== null) {
          out['sag'] = c.notes.sagShare(this.n((sag / span) * 100, 1));
        }
        const est = this.ropeEstimate();
        const rope = ROPE_TYPES.find((t) => t.id === this.rope());
        const d = this.cableForm.values().diameter;
        if (est !== null && rope && d !== null) {
          const text = c.rope.estimated(
            rope.name,
            this.n(d, Number.isInteger(d) ? 0 : 1),
            this.n(est, 3),
          );
          out[weight === this.autoWeight() ? 'weight' : 'diameter'] = text;
        }
        break;
      }
      case 'palm': {
        const { circBase, circAttach } = this.palmForm.values();
        if (circBase)
          out['circBase'] = c.notes.across(this.n(circBase / Math.PI, 1));
        if (circAttach)
          out['circAttach'] = c.notes.across(this.n(circAttach / Math.PI, 1));
        break;
      }
      case 'weld': {
        const { leg } = this.weldForm.values();
        if (leg) out['leg'] = c.notes.throat(this.n(leg * Math.SQRT1_2, 1));
        break;
      }
      case 'anchor': {
        const { length, width, height, concrete } = this.anchorForm.values();
        if (length && width && height) {
          const m3 = length * width * height;
          out['height'] = c.notes.block(
            this.n(m3, 2),
            concrete ? this.n(m3 * concrete, 1) : '—',
          );
        }
        break;
      }
      case 'concrete': {
        const { size, depth, count } = this.concreteForm.values();
        if (size && depth) {
          const one =
            this.shape() === 'round'
              ? (Math.PI * size * size * depth) / 4
              : size * size * depth;
          out['depth'] = c.notes.eachHole(
            this.n(one, 3),
            this.n(one * (count ?? 1), 3),
          );
        }
        break;
      }
    }
    return out;
  });

  protected readonly missing = computed(() => {
    const form = this.form();
    if (!form) return [];
    const labels = this.labels()[this.tab() as Exclude<Tab, 'units'>] as Record<
      string,
      string
    >;
    return form.missing().map((f) => ({ key: f.key, label: labels[f.key] }));
  });

  constructor() {
    // The rope type and diameter give the weight, until one is typed.
    effect(() => {
      const est = this.ropeEstimate();
      if (est === null) return;
      const value = Math.round(est * 1000) / 1000;
      untracked(() => {
        const typed = this.cableForm.values().weight;
        if (typed === null || typed === this.autoWeight()) {
          this.autoWeight.set(value);
          this.cableForm.set('weight', value);
        }
      });
    });
    effect(() => {
      const rope = this.rope();
      try {
        if (rope) globalThis.localStorage?.setItem(ROPE_STORE, rope);
        else globalThis.localStorage?.removeItem(ROPE_STORE);
      } catch {
        // Private mode: the choice lasts this visit.
      }
    });
    const query = inject(ActivatedRoute).snapshot.queryParamMap;
    // A palm's page opens its trunk estimate.
    const palm = query.get('palm');
    if (palm) {
      this.tab.set('palm');
      this.usePalm(palm);
    }
    // A span measured on the site plan or with the camera comes in the link.
    const span = Number(query.get('span') ?? Number.NaN);
    const { min, max } = this.limits.span;
    if (Number.isFinite(span) && span >= min && span <= max) {
      this.cableForm.patch({ span });
      this.tab.set('cable');
    }
    // The sand's water, measured on Tests.
    const moisture = Number(query.get('moisture') ?? Number.NaN);
    if (Number.isFinite(moisture) && moisture >= 0 && moisture <= 30) {
      this.concreteForm.patch({ moisture });
      this.tab.set('concrete');
    }
    if (query.get('tab') === 'concrete') this.tab.set('concrete');
    // From a ground anchor's page: its calculator, saving to it.
    if (query.get('tab') === 'anchor') {
      this.tab.set('anchor');
      const element = query.get('element');
      if (element) this.elementId.set(element);
    }
    // The calibrated compass's direction, from Measure: never typed.
    const raw = query.get('bearing');
    const bearing = raw === null ? Number.NaN : Number(raw);
    if (Number.isFinite(bearing) && bearing >= 0 && bearing < 360) {
      this.cableForm.patch({ bearing: Math.round(bearing) });
      this.tab.set('cable');
      this.libraryNote.set(this.i18n.t().calc.bearingFromPhone);
    }
  }

  protected selectTab(tab: Tab): void {
    this.tab.set(tab);
    this.message.set('');
    this.libraryNote.set('');
  }

  protected focusField(key: string): void {
    this.fieldsPanel()?.focus(key);
  }

  /** Brings the results into view (the bar's button, on phones). */
  protected showResults(): void {
    globalThis.document
      ?.getElementById('calc-results')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /** A line drawing per calculator, on a 24-unit grid. */
  protected readonly tabIcons: Readonly<Record<Tab, string>> = {
    cable: 'M2 6q10 9 20 0M2 6v14M22 6v14M11 10.5v3',
    palm: 'M12 9v13M9 22h6M12 9C10 5 5 4 2 6M12 9c2-4 7-5 10-3M12 9C8 8 4 11 3 15M12 9c4-1 8 2 9 6',
    clips: 'M7 19v-8a5 5 0 0 1 10 0v8M4 15h16M3 6h18',
    timber: 'M3 10l4-3h14l-4 3zM3 10h14v8H3zM17 10l4-3v8l-4 3z',
    weld: 'M3 19h18M6 19l6-7 6 7M12 12V4M9.5 6.5 12 4l2.5 2.5',
    concrete: 'M4 9h16v11H4zM4 9l3-4h10l3 4M9 14h6',
    anchor: 'M2 12h20M5 15h8v5H5zM13 15 21 4M17 6.5l4-2.5-.5 4.5',
    cuts: 'M3 15h18M8 11v8M15 11v8M6 4l4 5M13 4l4 5',
    units: 'M4 8h14l-3-3M20 16H6l3 3',
  };

  private n(value: number, digits = 2): string {
    return this.i18n.n(value, digits);
  }

  // ---------------------------------------------------------------- cable

  protected readonly cableItems = computed(() =>
    this.store.items().filter((i) => i.category === 'cable' && !i.archived),
  );

  /** Fills the weight and breaking load from a cable in the Library. */
  protected useCable(id: string): void {
    this.cableItem.set(id);
    const item = this.store.items().find((i) => i.id === id);
    const c = this.i18n.t().calc;
    if (!item) {
      this.libraryNote.set('');
      return;
    }
    const weight = specNumber(item.specs, 'weightKgPerM');
    const mbl = specNumber(item.specs, 'mblKn');
    const diameter = specNumber(item.specs, 'diameterMm');
    const rope = ropeConstructionOf(item.specs.construction ?? '');
    if (weight !== null) this.autoWeight.set(null);
    this.cableForm.patch({
      ...(weight === null ? {} : { weight }),
      ...(mbl === null ? {} : { mbl }),
      ...(diameter === null ? {} : { diameter }),
    });
    if (rope) this.rope.set(rope);
    const filled = [
      weight === null ? '' : c.labels.cable.weight,
      mbl === null ? '' : c.labels.cable.mbl,
    ].filter(Boolean);
    this.libraryNote.set(
      filled.length > 0 ? c.filled(this.i18n.app.list(filled)) : c.notInLibrary,
    );
  }

  protected readonly cableShape = computed(() => {
    const f = this.cableForm;
    return {
      span: f.get('span', 30),
      high: f.get('high', 8),
      drop: f.get('drop', 0),
      groundDrop: f.get('groundDrop', 0),
      sag: f.get('sag', 1),
      hang: f.get('hang', 0),
    };
  });

  protected readonly cableInputs = computed<CableInputs | null>(() => {
    const f = this.cableForm;
    if (f.missing().length > 0) return null;
    return {
      spanM: f.get('span'),
      highM: f.get('high'),
      dropM: f.get('drop', 0),
      groundDropM: f.get('groundDrop', 0),
      cableKgPerM: f.get('weight'),
      eaKn: f.get('ea', 0),
      riderKg: f.get('rider'),
      dynamicFactor: f.get('dynamic'),
      sagM: f.get('sag'),
      hangM: f.get('hang', 0),
      mblKn: f.get('mbl', 0),
      requiredFactor: f.get('required', 0),
      bearingDeg: f.get('bearing', 0),
    };
  });
  protected readonly cableBad = computed(() => {
    const i = this.cableInputs();
    return i !== null && cableInputProblems(i).length > 0;
  });
  protected readonly cable = computed(() => {
    const i = this.cableInputs();
    return i && cableInputProblems(i).length === 0 ? calculateCable(i) : null;
  });

  protected readonly cableAdvice = computed<AdviceContext | null>(() => {
    const r = this.cable();
    const i = this.cableInputs();
    if (!r || !i || r.problems.length === 0) return null;
    const round = (n: number) => Math.round(n * 100) / 100;
    return {
      subject: 'cable',
      spanM: i.spanM,
      sagM: i.sagM,
      sagRatio: round(r.sagRatio),
      largestKn: round(r.largestKn),
      factorAchieved:
        r.factorAchieved === null ? null : round(r.factorAchieved),
      requiredFactor: i.requiredFactor,
      minClearanceM: round(r.minClearanceM),
      problems: [...r.problems],
    };
  });
  protected readonly cableTryable: readonly AdviceOption[] = [
    'more-sag',
    'split-span',
  ];

  /** Recomputes an option the app can work out itself. */
  protected tryOption(option: AdviceOption): void {
    const i = this.cableInputs();
    if (!i) return;
    const r = (n: number) => Math.round(n * 100) / 100;
    if (option === 'more-sag') {
      this.cableForm.set('sag', r(i.sagM * 1.25));
    } else if (option === 'split-span') {
      this.cableForm.patch({
        span: r(i.spanM / 2),
        drop: r(i.dropM / 2),
        groundDrop: r(i.groundDropM / 2),
        sag: r(i.sagM / 2),
      });
    }
  }

  private kgf(kn: number): string {
    return this.i18n.t().calc.cable.kgf(this.n(knToKgf(kn), 0));
  }

  // ------------------------------------------------------------ the others

  protected readonly clips = computed(() => {
    const f = this.clipForm;
    if (f.missing().length > 0) return undefined;
    return clipPositions({
      turnBackMm: f.get('turnBack'),
      clips: f.get('count'),
      saddleMm: f.get('saddle'),
    });
  });

  protected readonly timber = computed(() => {
    const f = this.timberForm;
    if (f.missing().length > 0) return undefined;
    return beam({
      spanM: f.get('span'),
      widthMm: f.get('width'),
      depthMm: f.get('depth'),
      spacingM: f.get('spacing'),
      areaLoadKnM2: f.get('areaLoad'),
      pointKn: f.get('point', 0),
      allowableMpa: f.get('allowable'),
      eMpa: f.get('e'),
      deflectionRatio: f.get('ratio'),
      allowableShearMpa: f.get('shear', 0),
    });
  });

  protected readonly weld = computed(() => {
    const f = this.weldForm;
    if (f.missing().length > 0) return undefined;
    return filletWeld({
      legMm: f.get('leg'),
      lengthMm: f.get('length'),
      fuMpa: f.get('fu'),
      betaW: f.get('betaW'),
      gammaM2: f.get('gamma'),
    });
  });

  protected readonly anchor = computed(() => {
    const f = this.anchorForm;
    if (f.missing().length > 0) return undefined;
    return groundAnchor({
      forceKn: f.get('force'),
      angleDeg: f.get('angle'),
      lengthM: f.get('length'),
      widthM: f.get('width'),
      heightM: f.get('height'),
      coverM: f.get('cover', 0),
      concreteKnM3: f.get('concrete'),
      soilKnM3: f.get('soil', 0),
      friction: f.get('friction'),
      factor: f.get('factor'),
    });
  });

  /**
   * The cable calculator's pull at one end, as a ground anchor feels it:
   * its force, and its angle above the horizontal (a cable pulling down
   * doesn't lift the block: 0°).
   */
  protected readonly cablePulls = computed(() => {
    const r = this.cable();
    if (!r) return null;
    const up = (p: { belowHorizontalDeg: number }) =>
      Math.round(Math.min(90, Math.max(0, -p.belowHorizontalDeg)));
    return {
      low: { forceKn: round(r.low.forceKn), angleDeg: up(r.low) },
      high: { forceKn: round(r.high.forceKn), angleDeg: up(r.high) },
    };
  });

  protected useCablePull(end: 'low' | 'high'): void {
    const p = this.cablePulls()?.[end];
    if (!p) return;
    this.anchorForm.patch({ force: p.forceKn, angle: p.angleDeg });
    this.message.set(
      this.i18n
        .t()
        .calc.anchor.fromCableSet(this.n(p.forceKn, 1), this.n(p.angleDeg, 0)),
    );
  }

  protected readonly concrete = computed(() => {
    const f = this.concreteForm;
    if (f.missing().length > 0) return undefined;
    return concrete({
      shape: this.shape(),
      count: f.get('count'),
      sizeM: f.get('size'),
      depthM: f.get('depth'),
      cement: f.get('cement'),
      sand: f.get('sand'),
      gravel: f.get('gravel'),
      waterCementRatio: f.get('water'),
      bagKg: f.get('bag'),
      extraPercent: f.get('extra', 0),
      sandMoisturePercent: f.get('moisture', 0),
    });
  });

  protected readonly cuts = computed(() => {
    const f = this.cutForm;
    if (f.missing().length > 0 || !this.pieces().trim()) return undefined;
    const pieces: CutPiece[] = [];
    for (const line of this.pieces().split('\n')) {
      const t = line.trim();
      if (!t) continue;
      const piece = parseCutLine(t);
      if (!piece) return null;
      pieces.push({
        lengthMm: piece.lengthMm,
        count: piece.count,
        label: piece.label || String(piece.lengthMm),
      });
    }
    return cutList(f.get('stock'), f.get('kerf', 0), pieces);
  });

  protected readonly shapes = computed(() => {
    const c = this.i18n.t().calc.concrete;
    return [
      { value: 'round' as FootingShape, label: c.round },
      { value: 'square' as FootingShape, label: c.square },
    ];
  });

  protected readonly unitTargets = computed(() => {
    const from = UNITS.find((u) => u.id === this.unitFrom());
    return UNITS.filter((u) => u.kind === from?.kind);
  });
  protected readonly units = UNITS;
  protected readonly converted = computed(() => {
    const v = this.unitValue();
    return v === null ? null : convert(v, this.unitFrom(), this.unitTo());
  });

  protected setFrom(id: string): void {
    const kind = UNITS.find((u) => u.id === id)?.kind;
    const to = UNITS.find((u) => u.kind === kind && u.id !== id)?.id ?? id;
    this.unitFrom.set(id);
    this.unitTo.set(to);
  }

  // ----------------------------------------------------------------- palm

  /** Fills the trunk's sizes and the cables' pull from a palm's page. */
  protected usePalm(id: string): void {
    this.palmId.set(id);
    const palm = this.store.state().palms.get(id);
    const c = this.i18n.t().calc.palm;
    if (!palm) {
      this.libraryNote.set('');
      return;
    }
    const pull = palmPull(currentLoads(this.store.state().loads.values(), id));
    const sizes = {
      circBase: palm.circumferenceBaseCm,
      circAttach: palm.circumferenceAttachCm,
      attach: palm.attachHeightM,
      lean: palm.leanDeg,
      height: palm.heightM,
    };
    const known = Object.fromEntries(
      Object.entries(sizes).filter(([, v]) => v !== null),
    ) as Partial<Record<PalmKey, number>>;
    this.palmForm.patch({
      ...known,
      ...(pull.loads.length > 0
        ? { pull: round(pull.horizontalKn), down: round(pull.downKn) }
        : {}),
    });
    const labels = this.i18n.t().calc.labels.palm;
    const filled = [
      ...Object.keys(known).map((k) => labels[k as PalmKey]),
      ...(pull.loads.length > 0 ? [labels.pull, labels.down] : []),
    ];
    this.libraryNote.set(
      filled.length > 0
        ? c.filled(palm.code, this.i18n.app.list(filled))
        : c.nothingMeasured(palm.code),
    );
  }

  protected readonly palmInputs = computed<PalmCapacityInputs | null>(() => {
    const f = this.palmForm.values();
    if (
      f.circBase === null ||
      f.attach === null ||
      f.strength === null ||
      f.gamma === null
    )
      return null;
    return {
      circumferenceBaseCm: f.circBase,
      circumferenceAttachCm: f.circAttach,
      attachHeightM: f.attach,
      hollowCm: f.hollow ?? 0,
      leanDeg: f.lean ?? 0,
      palmHeightM: f.height,
      strengthMpa: f.strength,
      safetyFactor: f.gamma,
      pullKn: f.pull,
      downKn: f.down ?? 0,
      crownKn: f.crown ?? 0,
      windKn: f.wind ?? 0,
    };
  });

  protected readonly palmProblems = computed(() => {
    const i = this.palmInputs();
    return i ? palmCapacityInputProblems(i) : [];
  });

  /** The stem's estimate; null when the values don't make sense. */
  protected readonly palmEstimate = computed(() => {
    const i = this.palmInputs();
    return i ? palmCapacity(i) : undefined;
  });

  /** What the pull tests say about the roots, which no formula can. */
  protected readonly roots = computed(() => {
    const c = this.i18n.t().calc.palm;
    const id = this.palmId();
    if (!id) return c.rootsNoPalm;
    const tests = [...this.store.state().pullTests.values()]
      .filter((t) => t.palmId === id)
      .sort((a, b) => b.on.localeCompare(a.on));
    const latest = tests[0];
    const fit = latest ? fitPullTest(latest.steps) : null;
    if (!latest || !fit) return c.rootsNone;
    return c.rootsTested(
      this.i18n.day(latest.on),
      this.n(fit.maxLoadKn, 1),
      this.n(fit.maxTiltDeg, 2),
    );
  });

  // -------------------------------------------------- results, per tab

  /** The verdict at the top of the results: one sentence, then details. */
  protected readonly verdict = computed<Verdict | null>(() => {
    const c = this.i18n.t().calc;
    switch (this.tab()) {
      case 'cable': {
        if (this.cableBad())
          return { tone: 'bad', text: c.cable.inputProblems };
        const r = this.cable();
        if (!r) return null;
        const details = r.problems.map((p) => c.cable.problems[p]);
        const bad = r.problems.some(
          (p) => p === 'no-clearance' || p === 'below-required-factor',
        );
        if (bad) return { tone: 'bad', text: c.cable.verdictBad, details };
        if (r.problems.length > 0)
          return { tone: 'warn', text: c.cable.verdictWarn, details };
        return { tone: 'ok', text: c.cable.verdictOk };
      }
      case 'palm': {
        const p = c.palm;
        const problems = this.palmProblems();
        if (problems.length > 0)
          return {
            tone: 'bad',
            text: p.inputProblems,
            details: problems.map((x) => p.problems[x]),
          };
        const r = this.palmEstimate();
        if (r === null) return { tone: 'bad', text: p.bad };
        if (!r) return null;
        const details = [this.roots(), p.notSignOff];
        const cap = this.n(r.capacityKn, 2);
        const at = this.n(this.palmForm.values().attach ?? 0, 1);
        if (r.utilisation === null)
          return { tone: 'warn', text: p.capacityOnly(cap, at), details };
        const pull = this.n(this.palmForm.values().pull ?? 0, 2);
        return r.utilisation > 1
          ? { tone: 'bad', text: p.over(pull, cap), details }
          : {
              tone: 'ok',
              text: p.within(pull, cap, this.n(r.utilisation * 100, 0)),
              details,
            };
      }
      case 'clips': {
        const r = this.clips();
        if (r === null) return { tone: 'bad', text: c.clips.bad };
        return null;
      }
      case 'timber': {
        const r = this.timber();
        if (r === null) return { tone: 'bad', text: c.timber.bad };
        if (!r) return null;
        return r.ok
          ? { tone: 'ok', text: c.timber.ok }
          : { tone: 'bad', text: c.timber.notOk };
      }
      case 'weld': {
        const r = this.weld();
        if (r === null) return { tone: 'bad', text: c.weld.bad };
        if (!r) return null;
        const load = this.weldForm.values().load;
        // EN 1993-1-8 doesn't count a weld this thin or short at all.
        if (r.problems.length > 0)
          return { tone: 'bad', text: c.weld.notCounted };
        if (load === null) return { tone: 'warn', text: c.weld.noLoad };
        return r.resistanceKn >= load
          ? { tone: 'ok', text: c.weld.ok(this.n(load, 1)) }
          : { tone: 'bad', text: c.weld.notOk(this.n(load, 1)) };
      }
      case 'concrete':
        return this.concrete() === null
          ? { tone: 'bad', text: c.concrete.bad }
          : null;
      case 'anchor': {
        const r = this.anchor();
        if (r === null) return { tone: 'bad', text: c.anchor.bad };
        if (!r) return null;
        const factor = this.n(this.anchorForm.get('factor'), 2);
        const details = [c.anchor.notChecked];
        return r.ok
          ? { tone: 'ok', text: c.anchor.ok(factor), details }
          : {
              tone: 'bad',
              text: c.anchor.notOk(factor, this.n(r.neededM3, 2)),
              details,
            };
      }
      case 'cuts': {
        const r = this.cuts();
        if (r === null) return { tone: 'bad', text: c.cuts.bad };
        if (r && r.tooLong.length > 0)
          return {
            tone: 'bad',
            text: c.cuts.tooLong(
              this.i18n.app.list(r.tooLong.map((p) => p.label)),
            ),
          };
        return null;
      }
      default:
        return null;
    }
  });

  protected readonly metrics = computed<readonly Metric[]>(() => {
    const c = this.i18n.t().calc;
    switch (this.tab()) {
      case 'cable': {
        const r = this.cable();
        if (!r) return [];
        const m = c.cable.metrics;
        const required = this.cableForm.values().required;
        return [
          {
            label: m.high,
            value: this.n(r.high.forceKn),
            unit: 'kN',
            hint: this.kgf(r.high.forceKn),
          },
          {
            label: m.low,
            value: this.n(r.low.forceKn),
            unit: 'kN',
            hint: this.kgf(r.low.forceKn),
          },
          ...(r.factorAchieved === null
            ? []
            : [
                {
                  label: m.factor,
                  value: this.n(r.factorAchieved),
                  hint: required
                    ? c.cable.required(this.n(required, 1))
                    : undefined,
                  variant: (required && r.factorAchieved < required
                    ? 'danger'
                    : 'success') as MetricCardVariant,
                },
              ]),
          {
            label: m.clearance,
            value: this.n(r.minClearanceM),
            unit: 'm',
            hint: c.cable.at(this.n(r.minClearanceAtM, 1)),
            variant: (r.minClearanceM < 0
              ? 'danger'
              : 'default') as MetricCardVariant,
          },
          { label: m.length, value: this.n(r.lengthM), unit: 'm' },
          {
            label: m.total,
            value: this.n(r.lengthM * (this.cableForm.values().weight ?? 0), 1),
            unit: 'kg',
            hint: c.cable.totalHint(
              this.n(this.cableForm.values().weight ?? 0, 3),
              this.n(r.lengthM),
            ),
          },
          { label: m.pretension, value: this.n(r.preTensionKn), unit: 'kN' },
          {
            label: m.sagRatio,
            value: `1/${this.n(1 / r.sagRatio, 0)}`,
            variant: (r.sagRatio > 0.125
              ? 'warning'
              : 'default') as MetricCardVariant,
          },
        ];
      }
      case 'palm': {
        const r = this.palmEstimate();
        if (!r) return [];
        const m = c.palm.metrics;
        return [
          {
            label: m.capacity,
            value: this.n(r.capacityKn),
            unit: 'kN',
            hint: this.kgf(r.capacityKn),
          },
          ...(r.utilisation === null
            ? []
            : [
                {
                  label: m.used,
                  value: this.n(r.utilisation * 100, 0),
                  unit: '%',
                  variant: (r.utilisation > 1
                    ? 'danger'
                    : r.utilisation > 0.8
                      ? 'warning'
                      : 'success') as MetricCardVariant,
                },
              ]),
          {
            label: m.weakest,
            value: this.n(r.criticalHeightM, 1),
            unit: 'm',
            hint: c.palm.aboveGround,
          },
          {
            label: m.diameter,
            value: this.n(r.diameterMm / 10, 1),
            unit: 'cm',
          },
          { label: m.modulus, value: this.n(r.modulusCm3, 0), unit: 'cm³' },
          { label: m.allowed, value: this.n(r.allowedMpa), unit: 'N/mm²' },
        ];
      }
      case 'clips': {
        const r = this.clips();
        if (!r) return [];
        return r.map((x, i) => ({
          label: c.clips.clip(this.n(i + 1, 0)),
          value: this.n(x, 0),
          unit: 'mm',
        }));
      }
      case 'timber': {
        const r = this.timber();
        if (!r) return [];
        const m = c.timber.metrics;
        return [
          {
            label: m.stress,
            value: this.n(r.stressMpa, 1),
            unit: 'N/mm²',
            hint: c.timber.ofAllowable(this.n(r.stressShare * 100, 0)),
            variant: (r.stressShare > 1
              ? 'danger'
              : 'success') as MetricCardVariant,
          },
          {
            label: m.deflection,
            value: this.n(r.deflectionMm, 1),
            unit: 'mm',
            hint: c.timber.limit(this.n(r.deflectionLimitMm, 1)),
            variant: (r.deflectionMm > r.deflectionLimitMm
              ? 'danger'
              : 'success') as MetricCardVariant,
          },
          {
            label: m.shearStress,
            value: this.n(r.shearMpa, 2),
            unit: 'N/mm²',
            hint:
              r.shearShare === null
                ? c.timber.shearNotChecked
                : c.timber.ofAllowable(this.n(r.shearShare * 100, 0)),
            variant: (r.shearShare !== null && r.shearShare > 1
              ? 'danger'
              : 'default') as MetricCardVariant,
          },
          { label: m.moment, value: this.n(r.momentKnm), unit: 'kN·m' },
          { label: m.shear, value: this.n(r.shearKn), unit: 'kN' },
        ];
      }
      case 'weld': {
        const r = this.weld();
        if (!r) return [];
        const m = c.weld.metrics;
        return [
          { label: m.resistance, value: this.n(r.resistanceKn, 1), unit: 'kN' },
          { label: m.throat, value: this.n(r.throatMm), unit: 'mm' },
          { label: m.strength, value: this.n(r.strengthMpa, 0), unit: 'N/mm²' },
        ];
      }
      case 'anchor': {
        const r = this.anchor();
        if (!r) return [];
        const m = c.anchor.metrics;
        const want = this.anchorForm.get('factor');
        const tone = (f: number | null): MetricCardVariant =>
          f === null ? 'default' : f >= want ? 'success' : 'danger';
        const factor = (f: number | null) => (f === null ? '—' : this.n(f, 2));
        return [
          {
            label: m.uplift,
            value: factor(r.upliftFactor),
            hint: m.upliftHint(this.n(r.weightKn, 1), this.n(r.upliftKn, 1)),
            variant: tone(r.upliftFactor),
          },
          {
            label: m.sliding,
            value: factor(r.slideFactor),
            hint: m.slidingHint(this.n(r.slideKn, 1)),
            variant: tone(r.slideFactor),
          },
          { label: m.weight, value: this.n(r.weightKn, 1), unit: 'kN' },
          {
            label: m.needed,
            value: this.n(r.neededM3, 2),
            unit: 'm³',
            hint: m.neededHint(this.n(r.neededKn, 1)),
          },
        ];
      }
      case 'concrete': {
        const r = this.concrete();
        if (!r) return [];
        const m = c.concrete.metrics;
        return [
          { label: m.volume, value: this.n(r.wetM3, 3), unit: 'm³' },
          {
            label: m.cement,
            value: this.n(r.cementKg, 0),
            unit: 'kg',
            hint: c.concrete.bags(this.n(r.bags, 0)),
          },
          { label: m.sand, value: this.n(r.sandM3, 3), unit: 'm³' },
          { label: m.gravel, value: this.n(r.gravelM3, 3), unit: 'm³' },
          r.sandWaterL > 0
            ? {
                label: m.addWater,
                // Rounded as shown, so the hint's sum adds up.
                value: this.n(
                  Math.max(0, Math.round(r.waterL) - Math.round(r.sandWaterL)),
                  0,
                ),
                unit: 'L',
                hint: c.concrete.sandWater(
                  this.n(r.waterL, 0),
                  this.n(r.sandWaterL, 0),
                ),
              }
            : { label: m.water, value: this.n(r.waterL, 0), unit: 'L' },
        ];
      }
      case 'cuts': {
        const r = this.cuts();
        if (!r) return [];
        return [
          { label: c.cuts.metrics.bars, value: this.n(r.bars.length, 0) },
          {
            label: c.cuts.metrics.waste,
            value: this.n(r.wasteMm, 0),
            unit: 'mm',
          },
        ];
      }
      default:
        return [];
    }
  });

  /** How it's worked out: each step's formula, with the numbers once known. */
  protected readonly steps = computed<readonly Step[]>(() => {
    const c = this.i18n.t().calc;
    const n = (v: number, d = 2) => this.n(v, d);
    switch (this.tab()) {
      case 'cable': {
        const s = c.cable.steps;
        const i = this.cableInputs();
        const r = this.cable();
        const { rider, dynamic } = this.cableForm.values();
        return [
          {
            label: s.load,
            math:
              rider !== null && dynamic !== null
                ? `P = m × k × g = ${n(rider, 0)} × ${n(dynamic)} × 9.81 = ${n((rider * dynamic * 9.81) / 1000)} kN`
                : 'P = m × k × g',
          },
          {
            label: s.length,
            math: r ? `L = ${n(r.lengthM)} m` : 'L : s(L/2) = s',
          },
          {
            label: s.pulls,
            math: r
              ? `T₁ = ${n(r.high.forceKn)} kN · T₂ = ${n(r.low.forceKn)} kN`
              : 'T = max over x of T(x)',
          },
          {
            label: s.factor,
            math:
              r && r.factorAchieved !== null && i
                ? `FS = MBL / T = ${n(i.mblKn, 1)} / ${n(r.largestKn)} = ${n(r.factorAchieved)}`
                : 'FS = MBL / T',
          },
          {
            label: s.clearance,
            math: r
              ? `c = y − hang − ground = ${n(r.minClearanceM)} m`
              : 'c = y − hang − ground',
          },
        ];
      }
      case 'palm': {
        const s = c.palm.steps;
        const f = this.palmForm.values();
        const r = this.palmEstimate();
        const d = f.circBase === null ? null : f.circBase / Math.PI;
        return [
          {
            label: s.diameter,
            math:
              d === null
                ? 'D = C / π'
                : `D = ${n(f.circBase as number, 0)} / π = ${n(d, 1)} cm`,
          },
          {
            label: s.modulus,
            math: r
              ? `W = π (D⁴ − d⁴) / 32D = ${n(r.modulusCm3, 0)} cm³ (z = ${n(r.criticalHeightM, 1)} m)`
              : 'W = π (D⁴ − d⁴) / 32D',
          },
          {
            label: s.allowed,
            math:
              f.strength !== null && f.gamma !== null && f.gamma > 0
                ? `σ = f / γ = ${n(f.strength, 1)} / ${n(f.gamma)} = ${n(f.strength / f.gamma)} N/mm²`
                : 'σ = f / γ',
          },
          {
            label: s.moment,
            math: 'M(z) = (H + V tan θ)(h − z) + (Wc tan θ + Fw)(Ht − z)',
          },
          {
            label: s.capacity,
            math: r
              ? `H = min over z of [σ W(z) − other(z)] / (h − z) = ${n(r.capacityKn)} kN`
              : 'H = min over z of [σ W(z) − other(z)] / (h − z)',
          },
          ...(r && r.utilisation !== null
            ? [
                {
                  label: s.used,
                  math: `M = ${n(r.momentKnm ?? 0)} kN·m → ${n(r.stressMpa ?? 0)} / ${n(r.allowedMpa)} = ${n(r.utilisation * 100, 0)} %`,
                },
              ]
            : []),
        ];
      }
      case 'clips': {
        const s = c.clips.steps;
        const f = this.clipForm.values();
        const ok = f.turnBack !== null && f.saddle !== null && f.count !== null;
        const first = ok ? (f.saddle as number) / 2 : null;
        const last = ok
          ? (f.turnBack as number) - 1.5 * (f.saddle as number)
          : null;
        return [
          {
            label: s.first,
            math:
              first === null
                ? 'x₁ = saddle / 2'
                : `x₁ = ${n(f.saddle as number, 0)} / 2 = ${n(first, 0)} mm`,
          },
          {
            label: s.last,
            math:
              last === null
                ? 'xₙ = turn-back − 1.5 × saddle'
                : `xₙ = ${n(f.turnBack as number, 0)} − 1.5 × ${n(f.saddle as number, 0)} = ${n(last, 0)} mm`,
          },
          {
            label: s.gap,
            math:
              first === null || last === null || !((f.count as number) > 1)
                ? 'gap = (xₙ − x₁) / (n − 1)'
                : `gap = (${n(last, 0)} − ${n(first, 0)}) / ${n((f.count as number) - 1, 0)} = ${n((last - first) / ((f.count as number) - 1), 0)} mm`,
          },
        ];
      }
      case 'timber': {
        const s = c.timber.steps;
        const f = this.timberForm.values();
        const r = this.timber();
        const q =
          f.areaLoad !== null && f.spacing !== null
            ? f.areaLoad * f.spacing
            : null;
        const b = f.width;
        const h = f.depth;
        return [
          {
            label: s.line,
            math:
              q === null
                ? 'q = load × width'
                : `q = ${n(f.areaLoad as number)} × ${n(f.spacing as number)} = ${n(q)} kN/m`,
          },
          {
            label: s.moment,
            math: r
              ? `M = qL²/8 + PL/4 = ${n(r.momentKnm)} kN·m`
              : 'M = qL²/8 + PL/4',
          },
          {
            label: s.modulus,
            math:
              b !== null && h !== null
                ? `W = bh²/6 = ${n(b, 0)} × ${n(h, 0)}² / 6 = ${n((b * h * h) / 6 / 1000, 0)} cm³`
                : 'W = bh²/6',
          },
          {
            label: s.stress,
            math: r ? `σ = M / W = ${n(r.stressMpa, 1)} N/mm²` : 'σ = M / W',
          },
          {
            label: s.deflection,
            math: r
              ? `δ = 5qL⁴/384EI + PL³/48EI = ${n(r.deflectionMm, 1)} mm ≤ ${n(r.deflectionLimitMm, 1)} mm`
              : 'δ = 5qL⁴/384EI + PL³/48EI ≤ L / ratio',
          },
          {
            label: s.shear,
            math: r
              ? `τ = 1.5 V / (b d) = 1.5 × ${n(r.shearKn)} kN / (${n(b ?? 0, 0)} × ${n(h ?? 0, 0)}) = ${n(r.shearMpa)} N/mm²`
              : 'τ = 1.5 V / (b d)',
          },
        ];
      }
      case 'weld': {
        const s = c.weld.steps;
        const f = this.weldForm.values();
        const r = this.weld();
        return [
          {
            label: s.throat,
            math:
              f.leg === null
                ? 'a = 0.707 × leg'
                : `a = 0.707 × ${n(f.leg, 1)} = ${n(f.leg * Math.SQRT1_2)} mm`,
          },
          {
            label: s.strength,
            math: r
              ? `fvw = fu / (√3 · βw · γM2) = ${n(f.fu as number, 0)} / (1.732 × ${n(f.betaW as number)} × ${n(f.gamma as number)}) = ${n(r.strengthMpa, 0)} N/mm²`
              : 'fvw = fu / (√3 · βw · γM2)',
          },
          {
            label: s.resistance,
            math: r
              ? `Fw = fvw × a × L = ${n(r.strengthMpa, 0)} × ${n(r.throatMm)} × ${n(f.length as number, 0)} = ${n(r.resistanceKn, 1)} kN`
              : 'Fw = fvw × a × L',
          },
        ];
      }
      case 'anchor': {
        const s = c.anchor.steps;
        const f = this.anchorForm.values();
        const r = this.anchor();
        return [
          {
            label: s.split,
            math: r
              ? `Fv = F sin α = ${n(f.force as number, 1)} × sin ${n(f.angle as number, 0)}° = ${n(r.upliftKn, 1)} kN · Fh = F cos α = ${n(r.slideKn, 1)} kN`
              : 'Fv = F sin α · Fh = F cos α',
          },
          {
            label: s.weight,
            math: r
              ? `W = L × B × H × γc + L × B × c × γs = ${n(r.blockKn, 1)} + ${n(r.soilKn, 1)} = ${n(r.weightKn, 1)} kN`
              : 'W = L × B × H × γc + L × B × c × γs',
          },
          {
            label: s.uplift,
            math: r
              ? r.upliftFactor === null
                ? 'Fv = 0'
                : `W / Fv = ${n(r.weightKn, 1)} / ${n(r.upliftKn, 1)} = ${n(r.upliftFactor)}`
              : 'W / Fv ≥ FS',
          },
          {
            label: s.sliding,
            math: r
              ? r.slideFactor === null
                ? 'Fh = 0'
                : `μ (W − Fv) / Fh = ${n(f.friction as number)} × (${n(r.weightKn, 1)} − ${n(r.upliftKn, 1)}) / ${n(r.slideKn, 1)} = ${n(r.slideFactor)}`
              : 'μ (W − Fv) / Fh ≥ FS',
          },
          {
            label: s.needed,
            math: r
              ? `W ≥ max(FS · Fv, Fv + FS · Fh / μ) = ${n(r.neededKn, 1)} kN → ${n(r.neededM3, 2)} m³`
              : 'W ≥ max(FS · Fv, Fv + FS · Fh / μ)',
          },
        ];
      }
      case 'concrete': {
        const s = c.concrete.steps;
        const r = this.concrete();
        return [
          {
            label: s.volume,
            math:
              (this.shape() === 'round'
                ? 'V = π d²/4 × depth'
                : 'V = side² × depth') +
              ' × n × (1 + extra)' +
              (r ? ` = ${n(r.wetM3, 3)} m³` : ''),
          },
          {
            label: s.dry,
            math:
              `dry = V × ${n(DRY_VOLUME_FACTOR)}` +
              (r ? ` = ${n(r.wetM3 * DRY_VOLUME_FACTOR, 3)} m³` : ''),
          },
          {
            label: s.cement,
            math:
              `cement = dry × part / parts × ${n(CEMENT_KG_PER_M3, 0)} kg/m³` +
              (r ? ` = ${n(r.cementKg, 0)} kg` : ''),
          },
          {
            label: s.water,
            math: 'water = cement × w/c' + (r ? ` = ${n(r.waterL, 0)} L` : ''),
          },
          ...(r && r.sandWaterL > 0
            ? [
                {
                  label: s.sandWater,
                  math: `sand × ${n(SAND_KG_PER_M3, 0)} kg/m³ × ${n(this.concreteForm.get('moisture', 0), 1)} % = ${n(r.sandWaterL, 0)} L → ${n(r.waterL, 0)} − ${n(r.sandWaterL, 0)} = ${n(r.addWaterL, 0)} L`,
                },
              ]
            : []),
        ];
      }
      case 'cuts':
        return [
          {
            label: c.cuts.steps.rule,
            math: 'longest first → first bar it fits (+ kerf)',
          },
        ];
      default:
        return [];
    }
  });

  // ------------------------------------------------------------- saving

  protected async savePulls(): Promise<void> {
    const r = this.cable();
    const i = this.cableInputs();
    const element = this.elementId();
    if (!r || !i || !element) return;
    const at = new Date().toISOString();
    const calcId = await this.saveCalc('cable');
    const low = i.highM - i.dropM + i.groundDropM;
    if (this.highPalm()) {
      await this.store.record('load.saved', {
        id: crypto.randomUUID(),
        palmId: this.highPalm(),
        elementId: element,
        forceKn: r.high.forceKn,
        towardDeg: r.high.towardDeg,
        belowHorizontalDeg: r.high.belowHorizontalDeg,
        heightM: i.highM,
        calcId,
        at,
      });
    }
    if (this.lowPalm()) {
      await this.store.record('load.saved', {
        id: crypto.randomUUID(),
        palmId: this.lowPalm(),
        elementId: element,
        forceKn: r.low.forceKn,
        towardDeg: r.low.towardDeg,
        belowHorizontalDeg: r.low.belowHorizontalDeg,
        heightM: low,
        calcId,
        at,
      });
    }
    this.message.set(this.i18n.t().calc.cable.pullSaved);
  }

  /** Saves the open calculator's values and results on the chosen element. */
  protected async saveCalc(which: CalculatorId): Promise<string | null> {
    const element = which === 'palm' ? null : this.elementId();
    if (which === 'palm' ? !this.palmId() : !element) return null;
    const concreteText = this.concreteForm.asText();
    const inputs: Readonly<Record<string, string>> = {
      cable: this.cableForm.asText(),
      clips: this.clipForm.asText(),
      timber: this.timberForm.asText(),
      weld: this.weldForm.asText(),
      anchor: this.anchorForm.asText(),
      concrete: {
        ...concreteText,
        shape: this.shape(),
        mix: [
          concreteText['cement'],
          concreteText['sand'],
          concreteText['gravel'],
        ].join(':'),
      },
      'cut-list': { ...this.cutForm.asText(), pieces: this.pieces() },
      palm: { ...this.palmForm.asText(), palmId: this.palmId() },
    }[which];
    const results: Record<string, number | string> = {};
    const c = this.cable();
    if (which === 'cable' && c) {
      Object.assign(results, {
        lengthM: c.lengthM,
        preTensionKn: c.preTensionKn,
        highKn: c.high.forceKn,
        lowKn: c.low.forceKn,
        largestKn: c.largestKn,
        minClearanceM: c.minClearanceM,
        ...(c.factorAchieved === null ? {} : { factor: c.factorAchieved }),
      });
    }
    const est = this.palmEstimate();
    if (which === 'palm' && est) {
      Object.assign(results, {
        capacityKn: est.capacityKn,
        criticalHeightM: est.criticalHeightM,
        ...(est.utilisation === null ? {} : { utilisation: est.utilisation }),
      });
    }
    const a = this.anchor();
    if (which === 'anchor' && a) {
      Object.assign(results, {
        upliftKn: round(a.upliftKn),
        slideKn: round(a.slideKn),
        weightKn: round(a.weightKn),
        neededM3: round(a.neededM3),
        ...(a.upliftFactor === null
          ? {}
          : { upliftFactor: round(a.upliftFactor) }),
        ...(a.slideFactor === null
          ? {}
          : { slideFactor: round(a.slideFactor) }),
      });
    }
    const id = crypto.randomUUID();
    await this.store.record('calc.saved', {
      id,
      calculator: which,
      elementId: element,
      title: this.i18n.t().calc.tabs[which === 'cut-list' ? 'cuts' : which],
      inputs,
      results,
      at: new Date().toISOString(),
    });
    this.message.set(
      which === 'palm'
        ? this.i18n.t().calc.palm.saved
        : this.i18n.t().calc.calcSaved,
    );
    return id;
  }

  /** The calculator id a tab saves under. */
  protected calcId(): CalculatorId | null {
    const tab = this.tab();
    if (tab === 'units') return null;
    return tab === 'cuts' ? 'cut-list' : tab;
  }

  /** Whether the open calculator has a result worth saving. */
  protected readonly canSave = computed(() => {
    switch (this.tab()) {
      case 'cable':
        return !!this.cable();
      case 'clips':
        return !!this.clips();
      case 'timber':
        return !!this.timber();
      case 'weld':
        return !!this.weld();
      case 'concrete':
        return !!this.concrete();
      case 'anchor':
        return !!this.anchor();
      case 'cuts':
        return !!this.cuts();
      case 'palm':
        return !!this.palmEstimate();
      default:
        return false;
    }
  });
}

function round(v: number): number {
  return Math.round(v * 100) / 100;
}
