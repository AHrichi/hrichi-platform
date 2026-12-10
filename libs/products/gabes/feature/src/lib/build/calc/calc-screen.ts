import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import {
  type AdviceContext,
  type AdviceOption,
  beam,
  type CableInputs,
  cableInputProblems,
  calculateCable,
  type CalculatorId,
  clipPositions,
  concrete,
  convert,
  cutList,
  type CutPiece,
  filletWeld,
  type FootingShape,
  knToKgf,
  UNITS,
} from '@ah/products/gabes/domain';
import { NgTemplateOutlet } from '@angular/common';
import { AhButton, AhSegmentedControl } from '@ah/ui';
import { AdvicePanel } from '../advice/advice-panel';
import { BuildI18n } from '../build-i18n';
import { BuildStore } from '../build-store';

type Tab =
  'cable' | 'clips' | 'timber' | 'weld' | 'concrete' | 'cuts' | 'units';
type Values = Readonly<Record<string, string>>;

const TABS: readonly Tab[] = [
  'cable',
  'clips',
  'timber',
  'weld',
  'concrete',
  'cuts',
  'units',
];

/** Every field starts empty: values are the owner's, from datasheets. */
const CABLE_KEYS = [
  'span',
  'high',
  'drop',
  'groundDrop',
  'weight',
  'ea',
  'rider',
  'dynamic',
  'sag',
  'hang',
  'mbl',
  'required',
  'bearing',
] as const;
const CLIP_KEYS = ['turnBack', 'count', 'saddle'] as const;
const TIMBER_KEYS = [
  'span',
  'width',
  'depth',
  'spacing',
  'areaLoad',
  'point',
  'allowable',
  'e',
  'ratio',
] as const;
const WELD_KEYS = ['leg', 'length', 'fu', 'betaW', 'gamma'] as const;
const CONCRETE_KEYS = [
  'count',
  'size',
  'depth',
  'mix',
  'water',
  'bag',
  'extra',
] as const;

/** A typed number; empty is `empty`, anything else unreadable is NaN. */
function num(v: string | undefined, empty = Number.NaN): number {
  const t = (v ?? '').trim().replace(',', '.');
  if (!t) return empty;
  const n = Number(t);
  return Number.isFinite(n) ? n : Number.NaN;
}

/**
 * The calculators (ADR-0037). Each shows its formula and its result; none
 * fills in a strength, a limit or a factor for you.
 */
@Component({
  selector: 'ga-calc-screen',
  imports: [AdvicePanel, AhButton, AhSegmentedControl, NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './calc-screen.html',
  styleUrl: '../build.scss',
})
export class CalcScreen {
  protected readonly i18n = inject(BuildI18n);
  protected readonly store = inject(BuildStore);

  protected readonly tab = signal<Tab>('cable');
  protected readonly cableKeys = CABLE_KEYS;
  protected readonly clipKeys = CLIP_KEYS;
  protected readonly timberKeys = TIMBER_KEYS;
  protected readonly weldKeys = WELD_KEYS;
  protected readonly concreteKeys = CONCRETE_KEYS;
  protected readonly units = UNITS;

  protected readonly cableV = signal<Values>({});
  protected readonly clipV = signal<Values>({});
  protected readonly timberV = signal<Values>({});
  protected readonly weldV = signal<Values>({});
  protected readonly concreteV = signal<Values>({ mix: '1:2:3' });
  protected readonly shape = signal<FootingShape>('round');
  protected readonly cutV = signal<Values>({ kerf: '3' });
  protected readonly unitV = signal<Values>({
    value: '1',
    from: 'kN',
    to: 'kgf',
  });

  protected readonly elementId = signal('');
  protected readonly highPalm = signal('');
  protected readonly lowPalm = signal('');
  protected readonly message = signal('');

  protected tabs() {
    const t = this.i18n.t().calc.tabs;
    return TABS.map((value) => ({ value, label: t[value] }));
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected set(
    which: 'cable' | 'clip' | 'timber' | 'weld' | 'concrete' | 'cut' | 'unit',
    key: string,
    text: string,
  ): void {
    const target = {
      cable: this.cableV,
      clip: this.clipV,
      timber: this.timberV,
      weld: this.weldV,
      concrete: this.concreteV,
      cut: this.cutV,
      unit: this.unitV,
    }[which];
    target.update((v) => ({ ...v, [key]: text }));
    this.message.set('');
  }

  // ---- cable ----

  protected readonly cableInputs = computed<CableInputs | null>(() => {
    const v = this.cableV();
    const required = [
      'span',
      'high',
      'weight',
      'rider',
      'dynamic',
      'sag',
      'hang',
    ];
    if (required.some((k) => !(v[k] ?? '').trim())) return null;
    return {
      spanM: num(v['span']),
      highM: num(v['high']),
      dropM: num(v['drop'], 0),
      groundDropM: num(v['groundDrop'], 0),
      cableKgPerM: num(v['weight']),
      eaKn: num(v['ea'], 0),
      riderKg: num(v['rider']),
      dynamicFactor: num(v['dynamic']),
      sagM: num(v['sag']),
      hangM: num(v['hang']),
      mblKn: num(v['mbl'], 0),
      requiredFactor: num(v['required'], 0),
      bearingDeg: num(v['bearing'], 0),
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

  protected kgf(kn: number): string {
    return this.i18n.t().calc.cable.kgf(this.i18n.n(knToKgf(kn), 0));
  }

  /** Recomputes an option the app can work out itself. */
  protected tryOption(option: AdviceOption): void {
    const i = this.cableInputs();
    if (!i) return;
    const fmt = (n: number) => String(Math.round(n * 100) / 100);
    if (option === 'more-sag') {
      this.set('cable', 'sag', fmt(i.sagM * 1.25));
    } else if (option === 'split-span') {
      this.cableV.update((v) => ({
        ...v,
        span: fmt(i.spanM / 2),
        drop: fmt(i.dropM / 2),
        groundDrop: fmt(i.groundDropM / 2),
        sag: fmt(i.sagM / 2),
      }));
    }
  }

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

  // ---- the others ----

  protected readonly clips = computed(() => {
    const v = this.clipV();
    if (CLIP_KEYS.some((k) => !(v[k] ?? '').trim())) return undefined;
    return clipPositions({
      turnBackMm: num(v['turnBack']),
      clips: num(v['count']),
      saddleMm: num(v['saddle']),
    });
  });

  protected readonly timber = computed(() => {
    const v = this.timberV();
    if (TIMBER_KEYS.some((k) => k !== 'point' && !(v[k] ?? '').trim()))
      return undefined;
    return beam({
      spanM: num(v['span']),
      widthMm: num(v['width']),
      depthMm: num(v['depth']),
      spacingM: num(v['spacing']),
      areaLoadKnM2: num(v['areaLoad']),
      pointKn: num(v['point'], 0),
      allowableMpa: num(v['allowable']),
      eMpa: num(v['e']),
      deflectionRatio: num(v['ratio']),
    });
  });

  protected readonly weld = computed(() => {
    const v = this.weldV();
    if (WELD_KEYS.some((k) => !(v[k] ?? '').trim())) return undefined;
    return filletWeld({
      legMm: num(v['leg']),
      lengthMm: num(v['length']),
      fuMpa: num(v['fu']),
      betaW: num(v['betaW']),
      gammaM2: num(v['gamma']),
    });
  });

  protected readonly concrete = computed(() => {
    const v = this.concreteV();
    if (CONCRETE_KEYS.some((k) => !(v[k] ?? '').trim())) return undefined;
    const mix = (v['mix'] ?? '')
      .split(/[:;,/\s]+/)
      .filter(Boolean)
      .map((x) => num(x));
    if (mix.length !== 3) return null;
    return concrete({
      shape: this.shape(),
      count: num(v['count']),
      sizeM: num(v['size']),
      depthM: num(v['depth']),
      cement: mix[0] as number,
      sand: mix[1] as number,
      gravel: mix[2] as number,
      waterCementRatio: num(v['water']),
      bagKg: num(v['bag']),
      extraPercent: num(v['extra'], 0),
    });
  });

  protected readonly cuts = computed(() => {
    const v = this.cutV();
    if (!(v['stock'] ?? '').trim() || !(v['pieces'] ?? '').trim())
      return undefined;
    const pieces: CutPiece[] = [];
    for (const line of (v['pieces'] ?? '').split('\n')) {
      const t = line.trim();
      if (!t) continue;
      const [len, count, ...label] = t.split(/[,;\s]+/);
      const lengthMm = num(len);
      const n = num(count);
      if (!(lengthMm > 0) || !Number.isInteger(n) || n < 1) return null;
      pieces.push({ lengthMm, count: n, label: label.join(' ') || len || '' });
    }
    return cutList(num(v['stock']), num(v['kerf'], 0), pieces);
  });

  protected readonly unitTargets = computed(() => {
    const from = UNITS.find((u) => u.id === this.unitV()['from']);
    return UNITS.filter((u) => u.kind === from?.kind);
  });
  protected readonly converted = computed(() => {
    const v = this.unitV();
    const n = num(v['value']);
    return Number.isFinite(n)
      ? convert(n, v['from'] ?? '', v['to'] ?? '')
      : null;
  });

  protected setFrom(id: string): void {
    const kind = UNITS.find((u) => u.id === id)?.kind;
    const to = UNITS.find((u) => u.kind === kind && u.id !== id)?.id ?? id;
    this.unitV.update((v) => ({ ...v, from: id, to }));
  }

  protected readonly shapes = computed(() => {
    const c = this.i18n.t().calc.concrete;
    return [
      { value: 'round' as FootingShape, label: c.round },
      { value: 'square' as FootingShape, label: c.square },
    ];
  });

  protected tooLong(labels: readonly CutPiece[]): string {
    return this.i18n.app.list(labels.map((p) => p.label));
  }

  /** Saves the open calculator's inputs and results on the chosen element. */
  protected async saveCalc(which: CalculatorId): Promise<string | null> {
    const element = this.elementId();
    if (!element) return null;
    const inputs: Readonly<Record<string, string>> = {
      cable: this.cableV(),
      clips: this.clipV(),
      timber: this.timberV(),
      weld: this.weldV(),
      concrete: { ...this.concreteV(), shape: this.shape() },
      'cut-list': this.cutV(),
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
    this.message.set(this.i18n.t().calc.calcSaved);
    return id;
  }
}
