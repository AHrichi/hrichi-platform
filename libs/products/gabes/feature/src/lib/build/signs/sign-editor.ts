import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Location } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  AhButton,
  AhColorSwatch,
  type AhColorSwatchItem,
  AhNumberField,
  AhReorderList,
  AhSegmentedControl,
  AhSelect,
  type AhSelectOption,
  AhTabs,
  type AhTabItem,
} from '@ah/ui';
import { type ElementKind, type Lang } from '@ah/products/gabes/domain';
import {
  checkSign,
  type CheckLevel,
  isHex,
  layoutSign,
  type LogoCorner,
  MAX_STEPS,
  MAX_SYMBOLS,
  missingLangs,
  normalHex,
  orientationOf,
  type RuleTopic,
  RULE_TOPICS,
  SAFETY_COLOURS,
  SIGN_SIZES,
  SIGN_SYMBOLS,
  SIGN_TYPES,
  SIGNAL_WORDS,
  type SignalWord,
  type SignArrangement,
  type SignCheck,
  type SignDesign,
  type SignLighting,
  type SignPart,
  type SignSizeId,
  type SignStep,
  type SignThemeId,
  type SignType,
  sizeIdOf,
  sizeIn,
  signTemplate,
  type SymbolFrame,
  type SymbolPlace,
  type TextAlign,
  themeOf,
  TYPE_FRAMES,
  TYPE_NORMS,
  TYPE_THEMES,
  worstCheck,
} from '@ah/products/gabes/domain/signs';
import { ParkBoard } from '../../board/park-board';
import { BuildStore } from '../build-store';
import { BUILD_AR } from '../i18n/build-copy.ar';
import { BUILD_EN } from '../i18n/build-copy.en';
import { BUILD_FR } from '../i18n/build-copy.fr';
import {
  canvasBlob,
  fileName,
  pdfFile,
  pngSize,
  rasterize,
  saveFile,
  svgFile,
} from './sign-export';
import { writeSignFile } from './sign-file';
import { entryDesign, galleryEntries } from './sign-gallery';
import { SIGN_COPY, SignI18n } from './sign-i18n';
import { SignDrawing } from './sign-drawing';
import { SignMeasure } from './sign-measure';
import { MAX_IMAGE_BYTES, signId, SignStore } from './sign-store';
import { SignSymbolGlyph } from './sign-symbol';

type Panel =
  | 'text'
  | 'symbols'
  | 'layout'
  | 'size'
  | 'colours'
  | 'logo'
  | 'langs'
  | 'checks'
  | 'export';

type Field = 'title' | 'body' | 'footer';
type Exporting = '' | 'pdf' | 'png' | 'svg' | 'design';

const PANELS: readonly Panel[] = [
  'text',
  'symbols',
  'layout',
  'size',
  'colours',
  'logo',
  'langs',
  'checks',
  'export',
];

const PANEL_ICONS: Readonly<Record<Panel, string>> = {
  text: '✏️',
  symbols: '⚠️',
  layout: '🧩',
  size: '📐',
  colours: '🎨',
  logo: '🖼️',
  langs: '🌐',
  checks: '✅',
  export: '🖨️',
};

/** Which panel and field a tap on the drawing opens. */
const PICKS: Readonly<Record<SignPart, { panel: Panel; field: string }>> = {
  signal: { panel: 'text', field: 'sf-signal' },
  title: { panel: 'text', field: 'sf-title' },
  body: { panel: 'text', field: 'sf-body' },
  steps: { panel: 'text', field: 'sf-steps' },
  footer: { panel: 'text', field: 'sf-footer' },
  symbols: { panel: 'symbols', field: 'sf-symbols' },
  logo: { panel: 'logo', field: 'sf-logo' },
  photo: { panel: 'logo', field: 'sf-photo' },
};

/** Drawn last on top: the logo sits inside the title band. */
const PICK_ORDER: readonly SignPart[] = [
  'signal',
  'title',
  'body',
  'steps',
  'footer',
  'symbols',
  'photo',
  'logo',
];

const LEVEL_ORDER: Readonly<Record<CheckLevel, number>> = {
  fail: 0,
  warn: 1,
  info: 2,
  pass: 3,
};

const BUILD = { ar: BUILD_AR, fr: BUILD_FR, en: BUILD_EN } as const;
const HISTORY = 60;
/** Typing in one field within this long is one step to undo. */
const TYPING_MS = 1200;

/**
 * The sign editor (ADR-0035, signs addendum): the sign drawn at its
 * proportions, tap a part to change it, panels for everything else, the
 * norm checks live, and exports at the real size. A new sign is saved on
 * its first change; until then it is only a draft from its template.
 */
@Component({
  selector: 'ga-sign-editor',
  imports: [
    AhButton,
    AhColorSwatch,
    AhNumberField,
    AhReorderList,
    AhSegmentedControl,
    AhSelect,
    AhTabs,
    RouterLink,
    SignDrawing,
    SignSymbolGlyph,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Ctrl+Z / Ctrl+Y anywhere in the editor.
  host: { '(keydown)': 'onKey($event)' },
  templateUrl: './sign-editor.html',
  styleUrls: ['../build.scss', './sign-editor.scss'],
})
export class SignEditor {
  protected readonly i18n = inject(SignI18n);
  protected readonly store = inject(SignStore);
  private readonly measure = inject(SignMeasure);
  private readonly route = inject(ActivatedRoute);
  private readonly location = inject(Location);
  private readonly board = inject(ParkBoard);
  private readonly buildStore = inject(BuildStore);

  private readonly drawing = viewChild(SignDrawing);

  protected readonly design = signal<SignDesign | null>(null);
  protected readonly missing = signal(false);
  /** False for a draft not changed yet: nothing is stored. */
  protected readonly saved = signal(false);
  protected readonly panel = signal<Panel>('text');
  protected readonly editLang = signal<Lang>('ar');
  protected readonly exporting = signal<Exporting>('');
  protected readonly note = signal('');

  private readonly past = signal<readonly SignDesign[]>([]);
  private readonly future = signal<readonly SignDesign[]>([]);
  private lastKey = '';
  private lastAt = 0;

  protected readonly canUndo = computed(() => this.past().length > 0);
  protected readonly canRedo = computed(() => this.future().length > 0);

  protected readonly maxSymbols = MAX_SYMBOLS;
  protected readonly maxSteps = MAX_STEPS;

  constructor() {
    this.route.paramMap.subscribe((params) => {
      void this.load(params.get('id'), params.get('templateId'));
    });
  }

  private async load(
    id: string | null,
    templateId: string | null,
  ): Promise<void> {
    await this.store.start();
    let d: SignDesign | null = null;
    if (id) {
      d = this.store.design(id);
      this.saved.set(d !== null);
    } else if (templateId) {
      d = await this.draft(templateId);
      this.saved.set(false);
    }
    this.missing.set(d === null);
    this.past.set([]);
    this.future.set([]);
    this.design.set(d);
    if (d) {
      const lang = this.i18n.lang();
      this.editLang.set(d.langs.includes(lang) ? lang : (d.langs[0] ?? 'ar'));
      await this.store.loadImages([d.logo?.imageId, d.photo?.imageId]);
    }
  }

  /** A new design from the gallery entry the link names. */
  private async draft(templateId: string): Promise<SignDesign | null> {
    const template = signTemplate(templateId);
    if (!template) return null;
    const key = this.route.snapshot.queryParamMap.get('entry') ?? templateId;
    if (key.includes(':')) {
      // The entry names a board activity or a course element: load them.
      await Promise.all([
        this.board.loaded() ? Promise.resolve() : this.board.load(),
        this.buildStore.start(),
      ]);
    }
    const all = galleryEntries(
      this.board.activities(),
      this.buildStore.elements(),
      (kind, lang) => BUILD[lang].elements.kinds[kind as ElementKind] ?? kind,
      (sid, lang) => SIGN_COPY[lang].symbols.names[sid] ?? sid,
    );
    const entries = [...all.type, ...all.activity, ...all.element];
    const entry =
      entries.find((e) => e.key === key) ??
      entries.find((e) => e.template.id === templateId);
    if (!entry) return null;
    return entryDesign(entry, this.i18n, {
      id: signId('sign'),
      now: new Date().toISOString(),
    });
  }

  // --- Drawing, checks -------------------------------------------------

  private readonly words = computed(() => {
    const d = this.design();
    return { signal: this.i18n.signalWords(d?.signalWord ?? null) };
  });

  protected readonly layout = computed(() => {
    const d = this.design();
    return d ? layoutSign(d, this.words(), this.measure.fn) : null;
  });

  protected readonly checks = computed<readonly SignCheck[]>(() => {
    const d = this.design();
    const l = this.layout();
    if (!d || !l) return [];
    return [...checkSign(d, l, this.words())].sort(
      (a, b) => LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level],
    );
  });

  protected readonly worst = computed(() => worstCheck(this.checks()));
  protected readonly fails = computed(
    () => this.checks().filter((c) => c.level === 'fail').length,
  );
  protected readonly warns = computed(
    () => this.checks().filter((c) => c.level === 'warn').length,
  );

  protected checkText(c: SignCheck): string {
    const m = this.i18n.t().checks.messages[c.id];
    if (c.level === 'pass' || c.level === 'info') {
      return typeof m.pass === 'function' ? m.pass(c.values) : m.pass;
    }
    return m.problem(c.values);
  }

  protected readonly norms = computed(() => {
    const d = this.design();
    return d ? TYPE_NORMS[d.type] : [];
  });

  /** The tap targets over the drawing, in percent of the sheet. */
  protected readonly picks = computed(() => {
    const l = this.layout();
    if (!l) return [];
    return PICK_ORDER.flatMap((part) => {
      const box = l.parts[part];
      if (!box) return [];
      return [
        {
          part,
          x: (box.x / l.widthMm) * 100,
          y: (box.y / l.heightMm) * 100,
          w: (box.w / l.widthMm) * 100,
          h: (box.h / l.heightMm) * 100,
        },
      ];
    });
  });

  protected pickLabel(part: SignPart): string {
    const p = this.i18n.t().editor.pick;
    return part === 'steps' ? p.steps : p[part];
  }

  protected pick(part: SignPart): void {
    const target = PICKS[part];
    this.panel.set(target.panel);
    this.focusSoon(target.field);
  }

  private focusSoon(id: string): void {
    setTimeout(() => {
      const el = document.getElementById(id);
      if (!el) return;
      el.focus();
      el.scrollIntoView?.({ block: 'nearest' });
    });
  }

  protected readonly sheetStyle = computed(() => {
    const l = this.layout();
    if (!l) return {};
    const ratio = l.widthMm / l.heightMm;
    return {
      'aspect-ratio': `${l.widthMm} / ${l.heightMm}`,
      'max-inline-size': `min(100%, calc(var(--sign-stage-block) * ${ratio.toFixed(4)}))`,
    };
  });

  protected readonly label = computed(() => {
    const d = this.design();
    return d ? `${this.i18n.t().editor.preview}: ${d.name}` : '';
  });

  protected readonly tabs = computed<readonly AhTabItem<Panel>[]>(() => {
    const p = this.i18n.t().editor.panels;
    const fails = this.fails();
    return PANELS.map((id) => ({
      id,
      label: p[id],
      icon: PANEL_ICONS[id],
      ...(id === 'checks' && fails > 0 ? { count: fails } : {}),
    }));
  });

  // --- Changing the design ---------------------------------------------

  /**
   * Every change goes through here: one step to undo (typing in one field
   * counts once), then saved. A draft is stored on its first change, and
   * the address becomes the sign's own without reloading the screen.
   */
  protected change(fn: (d: SignDesign) => SignDesign, key = ''): void {
    const d = this.design();
    if (!d) return;
    const now = Date.now();
    const typing =
      key !== '' && key === this.lastKey && now - this.lastAt < TYPING_MS;
    if (!typing) this.past.update((p) => [...p, d].slice(-HISTORY));
    this.future.set([]);
    this.lastKey = key;
    this.lastAt = now;
    this.commit(fn(d));
  }

  private commit(next: SignDesign): void {
    const d = { ...next, updatedAt: new Date().toISOString() };
    this.design.set(d);
    void this.store.save(d);
    if (!this.saved()) {
      this.saved.set(true);
      this.location.replaceState(`/build/signs/${d.id}`);
    }
  }

  protected undo(): void {
    const d = this.design();
    const prev = this.past().at(-1);
    if (!d || !prev) return;
    this.past.update((p) => p.slice(0, -1));
    this.future.update((f) => [d, ...f]);
    this.lastKey = '';
    this.commit(prev);
  }

  protected redo(): void {
    const d = this.design();
    const next = this.future()[0];
    if (!d || !next) return;
    this.future.update((f) => f.slice(1));
    this.past.update((p) => [...p, d]);
    this.lastKey = '';
    this.commit(next);
  }

  protected onKey(event: KeyboardEvent): void {
    if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
    const k = event.key.toLowerCase();
    if (k === 'z' && !event.shiftKey) {
      event.preventDefault();
      this.undo();
    } else if (k === 'y' || (k === 'z' && event.shiftKey)) {
      event.preventDefault();
      this.redo();
    }
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement | HTMLTextAreaElement).value;
  }

  protected rename(name: string): void {
    this.change((d) => ({ ...d, name: name.slice(0, 120) }), 'name');
  }

  // --- Text --------------------------------------------------------------

  protected readonly langOptions = computed(() => {
    const d = this.design();
    const names = this.i18n.t().langs.names;
    return (d?.langs ?? []).map((l) => ({ value: l, label: names[l] }));
  });

  protected setText(field: Field, text: string): void {
    const lang = this.editLang();
    this.change(
      (d) => ({ ...d, [field]: { ...d[field], [lang]: text } }),
      `${field}:${lang}`,
    );
  }

  protected isMissing(text: SignDesign['title']): boolean {
    return missingLangs(text, [this.editLang()]).length > 0;
  }

  protected readonly signalOptions = computed(() => {
    const t = this.i18n.t();
    return [
      { value: 'none' as const, label: t.text.noSignal },
      ...SIGNAL_WORDS.map((w) => ({ value: w, label: t.signal[w] })),
    ];
  });

  protected signalValue(d: SignDesign): SignalWord | 'none' {
    return d.signalWord ?? 'none';
  }

  protected setSignal(word: SignalWord | 'none'): void {
    this.change((d) => ({ ...d, signalWord: word === 'none' ? null : word }));
  }

  protected setStepText(index: number, text: string): void {
    const lang = this.editLang();
    this.change(
      (d) => ({
        ...d,
        steps: d.steps.map((s, i) =>
          i === index ? { ...s, text: { ...s.text, [lang]: text } } : s,
        ),
      }),
      `step${index}:${lang}`,
    );
  }

  protected setStepTopic(index: number, topic: string): void {
    this.change((d) => ({
      ...d,
      steps: d.steps.map((s, i) => {
        if (i !== index) return s;
        return topic ? { ...s, topic: topic as RuleTopic } : { text: s.text };
      }),
    }));
  }

  protected setSteps(steps: readonly SignStep[]): void {
    this.change((d) => ({ ...d, steps }));
  }

  protected addStep(): void {
    this.change((d) => ({
      ...d,
      steps: [...d.steps, { text: { ar: '', fr: '', en: '' } }].slice(
        0,
        MAX_STEPS,
      ),
    }));
    const n = (this.design()?.steps.length ?? 1) - 1;
    this.focusSoon(`sf-step-${n}`);
  }

  protected removeStep(index: number): void {
    this.change((d) => ({
      ...d,
      steps: d.steps.filter((_, i) => i !== index),
    }));
  }

  protected setNumbered(numbered: boolean): void {
    this.change((d) => ({ ...d, numbered }));
  }

  protected readonly stepLabel = (s: SignStep): string => {
    const text = s.text[this.editLang()] || s.text.ar || s.text.fr || s.text.en;
    return text.length > 40 ? `${text.slice(0, 40)}…` : text || '…';
  };

  protected readonly topics = RULE_TOPICS;

  protected stepDir(lang: Lang): 'rtl' | 'ltr' {
    return lang === 'ar' ? 'rtl' : 'ltr';
  }

  // --- Symbols -----------------------------------------------------------

  protected readonly symbolGroups = computed(() => {
    const d = this.design();
    if (!d) return [];
    return TYPE_FRAMES[d.type].map((frame: SymbolFrame) => ({
      frame,
      symbols: SIGN_SYMBOLS.filter((s) => s.frame === frame),
    }));
  });

  protected symbolName = (id: string): string => this.i18n.symbolName(id);

  protected isoNote(id: string): string {
    const s = SIGN_SYMBOLS.find((x) => x.id === id);
    return s?.iso ? this.i18n.t().symbols.iso(s.iso) : '';
  }

  protected addSymbol(id: string): void {
    this.change((d) =>
      d.symbols.length >= MAX_SYMBOLS
        ? d
        : { ...d, symbols: [...d.symbols, id] },
    );
  }

  protected removeSymbol(index: number): void {
    this.change((d) => ({
      ...d,
      symbols: d.symbols.filter((_, i) => i !== index),
    }));
  }

  protected setSymbols(symbols: readonly string[]): void {
    this.change((d) => ({ ...d, symbols }));
  }

  protected setSymbolScale(percent: number | null): void {
    if (percent === null) return;
    this.change((d) => ({ ...d, symbolScale: percent / 100 }), 'scale');
  }

  // --- Layout ------------------------------------------------------------

  protected readonly typeOptions = computed<
    readonly AhSelectOption<SignType>[]
  >(() => {
    const t = this.i18n.t().types;
    return SIGN_TYPES.map((type) => ({
      value: type,
      label: t[type].name,
      hint: t[type].hint,
    }));
  });

  protected setType(type: SignType | null): void {
    if (!type) return;
    this.change((d) => {
      if (d.type === type) return d;
      const themes = TYPE_THEMES[type];
      return {
        ...d,
        type,
        theme: themes.includes(d.theme) ? d.theme : (themes[0] as SignThemeId),
      };
    });
  }

  protected readonly arrangementOptions = computed(() => {
    const t = this.i18n.t().layout;
    return [
      { value: 'stacked' as SignArrangement, label: t.stacked },
      { value: 'columns' as SignArrangement, label: t.columns },
    ];
  });

  protected readonly alignOptions = computed(() => {
    const t = this.i18n.t().layout;
    return [
      { value: 'start' as TextAlign, label: t.start },
      { value: 'center' as TextAlign, label: t.center },
    ];
  });

  protected readonly placeOptions = computed(() => {
    const t = this.i18n.t().layout;
    return [
      { value: 'top' as SymbolPlace, label: t.top },
      { value: 'left' as SymbolPlace, label: t.left },
      { value: 'right' as SymbolPlace, label: t.right },
    ];
  });

  protected setArrangement(arrangement: SignArrangement): void {
    this.change((d) => ({ ...d, arrangement }));
  }

  protected setAlign(align: TextAlign): void {
    this.change((d) => ({ ...d, align }));
  }

  protected setPlace(symbolPlace: SymbolPlace): void {
    this.change((d) => ({ ...d, symbolPlace }));
  }

  // --- Size --------------------------------------------------------------

  protected readonly paperSizes = SIGN_SIZES.filter((s) => s.paper);
  protected readonly panelSizes = SIGN_SIZES.filter((s) => !s.paper);

  protected sizeId(d: SignDesign): SignSizeId | null {
    return sizeIdOf(d);
  }

  protected setPreset(id: SignSizeId): void {
    this.change((d) => ({
      ...d,
      ...sizeIn(id, orientationOf(d.widthMm, d.heightMm)),
    }));
  }

  protected readonly orientationOptions = computed(() => {
    const t = this.i18n.t().size;
    return [
      { value: 'portrait' as const, label: t.portrait },
      { value: 'landscape' as const, label: t.landscape },
    ];
  });

  protected orientation(d: SignDesign): 'portrait' | 'landscape' {
    return orientationOf(d.widthMm, d.heightMm);
  }

  protected setOrientation(o: 'portrait' | 'landscape'): void {
    this.change((d) =>
      orientationOf(d.widthMm, d.heightMm) === o || d.widthMm === d.heightMm
        ? d
        : { ...d, widthMm: d.heightMm, heightMm: d.widthMm },
    );
  }

  protected setSide(side: 'widthMm' | 'heightMm', mm: number | null): void {
    if (mm === null || !Number.isFinite(mm)) return;
    this.change((d) => ({ ...d, [side]: mm }), side);
  }

  protected setDistance(m: number | null): void {
    if (m === null) return;
    this.change((d) => ({ ...d, viewingDistanceM: m }), 'distance');
  }

  protected readonly lightingOptions = computed(() => {
    const t = this.i18n.t().size;
    return [
      { value: 'normal' as SignLighting, label: t.normal },
      { value: 'dim' as SignLighting, label: t.dim },
    ];
  });

  protected setLighting(lighting: SignLighting): void {
    this.change((d) => ({ ...d, lighting }));
  }

  // --- Colours -----------------------------------------------------------

  protected readonly themeItems = computed<readonly AhColorSwatchItem[]>(() => {
    const d = this.design();
    if (!d) return [];
    const names = this.i18n.t().colours.themes;
    return TYPE_THEMES[d.type].map((theme) => {
      const look = themeOf({ ...d, theme });
      return {
        id: theme,
        name: names[theme],
        // Plain signs are white: show the paper, not the black text.
        hex: theme === 'plain' ? look.paper : look.band,
      };
    });
  });

  protected setTheme(theme: string): void {
    this.change((d) => ({ ...d, theme: theme as SignThemeId }));
  }

  protected setCustomColour(hex: string): void {
    if (!isHex(hex)) return;
    this.change((d) => ({ ...d, customColour: normalHex(hex) }), 'colour');
  }

  /** The safety colours on this sign, with the RAL shade to ask for. */
  protected readonly printColours = computed(() => {
    const d = this.design();
    const l = this.layout();
    if (!d || !l) return [];
    const used = new Set<string>();
    for (const item of l.items) {
      if ('fill' in item && typeof item.fill === 'string')
        used.add(item.fill.toUpperCase());
    }
    return Object.values(SAFETY_COLOURS).filter((c) =>
      used.has(c.hex.toUpperCase()),
    );
  });

  // --- Logo and photo ----------------------------------------------------

  protected readonly cornerOptions = computed(() => {
    const c = this.i18n.t().logo.corners;
    return (Object.keys(c) as LogoCorner[]).map((value) => ({
      value,
      label: c[value],
    }));
  });

  protected async pickImage(
    event: Event,
    which: 'logo' | 'photo',
  ): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.note.set('');
    if (file.size > MAX_IMAGE_BYTES || !file.type.startsWith('image/')) {
      this.note.set(this.i18n.t().logo.failed);
      return;
    }
    try {
      const ref = await this.store.addImage(file);
      this.change((d) =>
        which === 'logo'
          ? { ...d, logo: { ...ref, corner: d.logo?.corner ?? 'top-end' } }
          : { ...d, photo: ref },
      );
    } catch {
      this.note.set(this.i18n.t().logo.failed);
    }
  }

  protected removeImage(which: 'logo' | 'photo'): void {
    this.change((d) => ({ ...d, [which]: null }));
  }

  protected setCorner(corner: LogoCorner): void {
    this.change((d) => (d.logo ? { ...d, logo: { ...d.logo, corner } } : d));
  }

  // --- Languages ---------------------------------------------------------

  protected readonly langName = (l: Lang): string =>
    this.i18n.t().langs.names[l];

  protected readonly langMoved = (name: string, n: number): string =>
    this.i18n.t().langs.moved(name, n);

  protected readonly hiddenLangs = computed(() => {
    const d = this.design();
    return (['ar', 'fr', 'en'] as const).filter((l) => !d?.langs.includes(l));
  });

  protected setLangs(langs: readonly Lang[]): void {
    this.change((d) => ({ ...d, langs }));
  }

  protected addLang(l: Lang): void {
    this.change((d) => ({ ...d, langs: [...d.langs, l] }));
  }

  protected removeLang(l: Lang): void {
    this.change((d) =>
      d.langs.length <= 1 ? d : { ...d, langs: d.langs.filter((x) => x !== l) },
    );
    const d = this.design();
    if (d && !d.langs.includes(this.editLang()))
      this.editLang.set(d.langs[0] ?? 'ar');
  }

  // --- Export ------------------------------------------------------------

  protected readonly raster = computed(() => {
    const d = this.design();
    return d
      ? pngSize(d.widthMm, d.heightMm)
      : { dpi: 0, widthPx: 0, heightPx: 0 };
  });

  private svgText(): string | null {
    const el = this.drawing()?.element();
    return el ? svgFile(el, {}) : null;
  }

  protected async export(kind: Exclude<Exporting, ''>): Promise<void> {
    const d = this.design();
    if (!d || this.exporting()) return;
    this.exporting.set(kind);
    this.note.set('');
    try {
      if (kind === 'design') {
        const images: Record<string, string> = {};
        for (const id of [d.logo?.imageId, d.photo?.imageId]) {
          if (!id) continue;
          const url = await this.store.imageData(id);
          if (url) images[id] = url;
        }
        const json = writeSignFile(d, images);
        saveFile(
          new Blob([json], { type: 'application/json' }),
          fileName(d.name, 'sign.json'),
        );
        return;
      }
      const svg = this.svgText();
      if (!svg) throw new Error('no-drawing');
      if (kind === 'svg') {
        saveFile(
          new Blob([svg], { type: 'image/svg+xml' }),
          fileName(d.name, 'svg'),
        );
        return;
      }
      const { widthPx, heightPx } = this.raster();
      const canvas = await rasterize(svg, widthPx, heightPx);
      const blob =
        kind === 'png'
          ? await canvasBlob(canvas)
          : await pdfFile(canvas, d.widthMm, d.heightMm, d.name);
      saveFile(blob, fileName(d.name, kind));
    } catch {
      this.note.set(this.i18n.t().export.failed);
    } finally {
      this.exporting.set('');
    }
  }
}
