import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  DOCUMENT,
  effect,
  ElementRef,
  inject,
  input,
  signal,
  untracked,
  viewChild,
  viewChildren,
  ViewEncapsulation,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  currentSkill,
  findMaterial,
  HIGHLIGHT_COLORS,
  type Highlight,
  type HighlightColor,
  isPage,
  isSafeUrl,
  MATERIAL_TYPES,
  materialSkill,
  marksMarkdown,
  MAX_NOTE,
  pageFromInput,
  pageName,
  PASSAGE_BYTES,
  sectionPages,
  sectionText,
} from '@ah/products/studytrack/domain';
import { AhButton, AhModal, AhSegmentedControl } from '@ah/ui';
import { StudyActions } from '../state/study-actions';
import { StudyStore } from '../state/study-store';
import { F } from '../ui/format';
import {
  linesOf,
  linksOf,
  loadPdfJs,
  openPdf,
  type PdfDocument,
  type PdfLib,
  type PdfLoading,
} from './pdf';
import { PdfPage, type PageSelection, type PageSize } from './pdf-page';
import { PdfPick } from './pdf-pick';
import { PdfThumb } from './pdf-thumb';
import { ReaderIcon } from './reader-icon';
import { ReaderMarks } from './reader-marks';
import { ReaderSearch, type SearchHit } from './reader-search';
import { ReaderSpeech } from './reader-speech';
import { StudyFiles } from './study-files';
import { StudyLmLinks } from './study-lm';
import { StudyPanel } from './study-panel';
import { StudySession } from './study-session';
import { provideTutor, Tutor } from './tutor';
import { type PassageSource, TutorPanel } from './tutor-panel';

/** Wait this long on a page before remembering it, so flicking through doesn't sync each one. */
const SAVE_MS = 1200;
/** The reader's choices, kept on this device. */
const PREFS_KEY = 'studytrack:reader';
const MIN_ZOOM = 0.25;
const MAX_ZOOM = 5;
const ZOOM_STEP = 1.2;
/** A swipe turns the page past this many pixels sideways. */
const SWIPE_PX = 60;
/** Space around and between pages on a wide screen, in pixels; none on a phone. */
const GUTTER = 16;
/** Below this width the pages run edge to edge, like a reading app. */
const EDGE_PX = 600;
/** How far the pages scroll before the bars step aside. */
const HIDE_PX = 48;
/** A tap waits this long, so a double tap can select a word instead. */
const TAP_MS = 220;
/** 100% is a PDF point at 96 dpi: 1.25 CSS pixels... close enough to print size. */
const PRINT = 1.25;

type Phase = 'loading' | 'none' | 'open' | 'error';
export type Fit = 'width' | 'page' | 'free';
export type Layout = 'scroll' | 'page';
export type Spread = 'one' | 'two';
export type Theme = 'paper' | 'sepia' | 'night';
type Panel =
  'pages' | 'contents' | 'search' | 'notes' | 'explain' | 'view' | 'study';

export interface ReaderPrefs {
  zoom: number;
  fit: Fit;
  layout: Layout;
  spread: Spread;
  theme: Theme;
  rate: number;
}

const DEFAULT_PREFS: ReaderPrefs = {
  zoom: 1,
  fit: 'width',
  layout: 'scroll',
  spread: 'one',
  theme: 'paper',
  rate: 1,
};

/** The saved choices, checked: anything odd falls back to the default. */
export function readPrefs(raw: string | null): ReaderPrefs {
  try {
    const v = JSON.parse(raw ?? 'null') as Partial<ReaderPrefs> | null;
    if (!v || typeof v !== 'object') return DEFAULT_PREFS;
    const zoom = Number(v.zoom);
    const rate = Number(v.rate);
    return {
      zoom:
        Number.isFinite(zoom) && zoom >= MIN_ZOOM && zoom <= MAX_ZOOM
          ? zoom
          : 1,
      fit: v.fit === 'page' || v.fit === 'free' ? v.fit : 'width',
      layout: v.layout === 'page' ? 'page' : 'scroll',
      spread: v.spread === 'two' ? 'two' : 'one',
      theme: v.theme === 'sepia' || v.theme === 'night' ? v.theme : 'paper',
      rate: [0.75, 1, 1.25, 1.5, 2].includes(rate) ? rate : 1,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

/** A heading of the book's outline, flattened. */
interface OutlineEntry {
  readonly title: string;
  readonly depth: number;
  readonly dest: string | unknown[] | null;
  readonly url: string | null;
}

/**
 * The heading a page is under: of the headings that start on or before it,
 * the one starting latest, and the last listed of those on the same page.
 * -1 before the first heading, or when the pages aren't known.
 */
export function sectionAt(
  starts: readonly (number | null)[],
  page: number,
): number {
  let best = -1;
  let bestPage = 0;
  starts.forEach((start, i) => {
    if (start !== null && start <= page && start >= bestPage) {
      best = i;
      bestPage = start;
    }
  });
  return best;
}

/** Flattens pdf.js's outline tree, four levels and 400 headings at most. */
function flatten(
  items: readonly {
    title: string;
    dest: string | unknown[] | null;
    url: string | null;
    items: readonly unknown[];
  }[],
  depth = 0,
  out: OutlineEntry[] = [],
): OutlineEntry[] {
  for (const item of items) {
    if (out.length >= 400) break;
    out.push({
      title: (item.title || 'Untitled').trim().slice(0, 160),
      depth,
      dest: item.dest,
      url: item.url && isSafeUrl(item.url) ? item.url : null,
    });
    if (depth < 3 && item.items?.length) {
      flatten(item.items as typeof items, depth + 1, out);
    }
  }
  return out;
}

/** A link on the page you're on, for the Contents panel. */
interface PageLink {
  readonly url: string;
  readonly dest: string | unknown[] | null;
  /** The page a link in the book goes to, once known. */
  readonly to: number | null;
}

/** Text selected on a page, and where to show its tools. */
interface Selected extends PageSelection {
  readonly x: number;
  readonly y: number;
  readonly below: boolean;
}

/**
 * A book's PDF, read inside Study Track (ADR-0036). pdf.js draws the pages,
 * continuously or one at a time, one or two across, and only those near
 * the view. Around them: thumbnails, the book's contents, search across the
 * book, highlights with notes and bookmarks (kept on the device with the
 * book), reading themes, rotation, read aloud and full screen. The page
 * you're on syncs; the study session times the reading.
 */
@Component({
  selector: 'st-read',
  imports: [
    AhButton,
    AhModal,
    AhSegmentedControl,
    PdfPage,
    PdfPick,
    PdfThumb,
    ReaderIcon,
    RouterLink,
    StudyPanel,
    TutorPanel,
  ],
  providers: [ReaderSearch, ReaderSpeech, provideTutor()],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './read-screen.html',
  styleUrl: './read-screen.scss',
  encapsulation: ViewEncapsulation.None,
  host: {
    '(document:keydown)': 'key($event)',
    // A tap on the pages shows or hides the bars; Escape does it by key.
    '(click)': 'tapped($event)',
    '(document:fullscreenchange)': 'fullscreenChanged()',
    '(document:selectionchange)': 'selectionChanged()',
    // Leaving or hiding the tab keeps the page at once, not after the wait.
    '(window:pagehide)': 'keepPage()',
    '(document:visibilitychange)': 'keepPage()',
  },
})
export class ReadScreen {
  protected readonly store = inject(StudyStore);
  private readonly actions = inject(StudyActions);
  protected readonly files = inject(StudyFiles);
  protected readonly marks = inject(ReaderMarks);
  protected readonly search = inject(ReaderSearch);
  protected readonly speech = inject(ReaderSpeech);
  private readonly links = inject(StudyLmLinks);
  protected readonly session = inject(StudySession);
  private readonly tutor = inject(Tutor);
  private readonly document = inject(DOCUMENT);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly f = F;
  protected readonly types = MATERIAL_TYPES;
  protected readonly colors = HIGHLIGHT_COLORS;
  /** The material's id, from the route. */
  readonly id = input.required<string>();

  protected readonly material = computed(() =>
    findMaterial(this.store.state(), this.id()),
  );
  protected readonly skill = computed(() =>
    materialSkill(
      this.store.state(),
      this.material() ?? { skills: [] },
      currentSkill(this.store.model()),
    ),
  );

  // The book
  protected readonly phase = signal<Phase>('loading');
  protected readonly fileName = signal('');
  protected readonly lib = signal<PdfLib | null>(null);
  protected readonly doc = signal<PdfDocument | null>(null);
  protected readonly pages = signal(0);
  protected readonly page = signal(1);
  protected readonly labels = signal<readonly string[] | null>(null);
  /** The first page's size at scale 1: every page's until it's drawn. */
  protected readonly guess = signal<PageSize>({ w: 612, h: 792 });
  protected readonly outline = signal<readonly OutlineEntry[]>([]);
  protected readonly percent = computed(() =>
    this.pages() ? Math.round((this.page() / this.pages()) * 100) : 0,
  );
  protected readonly studyLm = computed(() => {
    const m = this.material();
    return m
      ? this.links.forSkill(this.skill(), { current: m, page: this.page() })
      : '';
  });

  // How it's shown
  private readonly prefs = readPrefs(
    this.storage()?.getItem(PREFS_KEY) ?? null,
  );
  protected readonly zoom = signal(this.prefs.zoom);
  protected readonly fit = signal<Fit>(this.prefs.fit);
  protected readonly layout = signal<Layout>(this.prefs.layout);
  protected readonly spread = signal<Spread>(this.prefs.spread);
  protected readonly theme = signal<Theme>(this.prefs.theme);
  protected readonly rotation = signal(0);
  private readonly width = signal(0);
  private readonly height = signal(0);
  protected readonly layouts = [
    { value: 'scroll' as Layout, label: 'Scroll' },
    { value: 'page' as Layout, label: 'Page by page' },
  ];
  protected readonly spreads = [
    { value: 'one' as Spread, label: 'One page' },
    { value: 'two' as Spread, label: 'Two pages' },
  ];
  protected readonly fits = [
    { value: 'width' as Fit, label: 'Width' },
    { value: 'page' as Fit, label: 'Whole page' },
    { value: 'free' as Fit, label: 'Free' },
  ];
  protected readonly themes = [
    { value: 'paper' as Theme, label: 'Paper' },
    { value: 'sepia' as Theme, label: 'Sepia' },
    { value: 'night' as Theme, label: 'Night' },
  ];
  protected readonly rates = [0.75, 1, 1.25, 1.5, 2];

  /** Space around the pages: none on a phone, where they fill the width. */
  protected readonly gutter = computed(() =>
    this.width() && this.width() < EDGE_PX ? 0 : GUTTER,
  );
  /** Space between pages: a thin line on a phone. */
  protected readonly gap = computed(() => this.gutter() || 4);
  /** CSS pixels per PDF unit: the fit, times the zoom. */
  protected readonly scale = computed(() => {
    const { w, h } = this.guess();
    const turned = this.rotation() % 180 !== 0;
    const pw = turned ? h : w;
    const ph = turned ? w : h;
    const across = this.spread() === 'two' ? 2 : 1;
    const pad = this.gutter();
    const gap = this.gap();
    const width = (this.width() || 800) - pad * 2 - gap * (across - 1);
    const height = (this.height() || 1000) - pad * 2;
    const byWidth = Math.max(width / across, 120) / pw;
    const byPage = Math.min(byWidth, Math.max(height, 120) / ph);
    const fit = this.fit();
    if (fit === 'free') return this.zoom() * PRINT;
    return (fit === 'page' ? byPage : byWidth) * this.zoom();
  });
  protected readonly zoomText = computed(
    () => `${Math.round((this.scale() / PRINT) * 100)}%`,
  );
  /** Every page's number, for the thumbnails. */
  protected readonly allPages = computed(() =>
    Array.from({ length: this.pages() }, (_, i) => i + 1),
  );
  /** The pages laid out: all of them when scrolling, else the spread shown. */
  protected readonly shown = computed(() => {
    const pages = this.pages();
    if (!pages) return [];
    if (this.layout() === 'scroll') return this.allPages();
    const page = this.page();
    if (this.spread() === 'one') return [page];
    const first = page % 2 === 1 ? page : page - 1;
    return first + 1 <= pages ? [first, first + 1] : [first];
  });

  // Around it
  /** The bars over the page, shown by a tap and put away by reading on. */
  protected readonly chrome = signal(true);
  /** The page the slider is being dragged to, before it's let go. */
  protected readonly scrubbing = signal<number | null>(null);
  /** The page each heading of the contents starts on, once known. */
  private readonly outlinePages = signal<readonly (number | null)[]>([]);
  /** The heading you're reading under: the last one started by this page. */
  protected readonly sectionIndex = computed(() =>
    sectionAt(this.outlinePages(), this.page()),
  );
  protected readonly section = computed(
    () => this.outline()[this.sectionIndex()]?.title ?? '',
  );
  protected readonly panel = signal<Panel | null>(null);
  protected readonly panelTitles: Record<Panel, string> = {
    pages: 'Pages',
    contents: 'Contents',
    search: 'Search the book',
    notes: 'Notes and bookmarks',
    explain: 'Explain',
    view: 'Reading settings',
    study: 'Study session',
  };
  /**
   * The links on the page you're on, listed full size in Contents: on a
   * small page they're too small to be targets of their own.
   */
  protected readonly pageLinks = signal<readonly PageLink[]>([]);
  protected readonly back = signal<readonly number[]>([]);
  protected readonly selected = signal<Selected | null>(null);
  /** The highlight whose note is being written. */
  protected readonly editing = signal<string | null>(null);
  protected readonly colorFilter = signal<HighlightColor | ''>('');
  protected readonly shownHighlights = computed(() => {
    const color = this.colorFilter();
    const all = this.marks.highlights();
    return color ? all.filter((h) => h.color === color) : all;
  });
  protected readonly bookmarkedHere = computed(() =>
    this.marks.bookmarked().has(this.page()),
  );
  /** What Explain offers without a selection. */
  protected readonly sources = computed<readonly PassageSource[]>(() => {
    const section = this.section();
    return [
      { id: 'page', label: `This page (p. ${this.labelOf(this.page())})` },
      ...(section ? [{ id: 'section', label: 'This section' }] : []),
    ];
  });
  /** The highlight that keeps the answers about the passage, once saved. */
  private kept: string | null = null;
  protected readonly help = signal(false);
  protected readonly canFullscreen = !!this.document.fullscreenEnabled;
  protected readonly fullscreen = signal(false);

  private readonly stage = viewChild<ElementRef<HTMLElement>>('stage');
  private readonly pageViews = viewChildren(PdfPage);
  private readonly topBar = viewChild<ElementRef<HTMLElement>>('topbar');
  private readonly bottomBar = viewChild<ElementRef<HTMLElement>>('bottombar');
  /** The bars' heights: a drawer on a wide screen sits between them. */
  protected readonly barTop = signal(0);
  protected readonly barBottom = signal(0);

  private opening: PdfLoading | null = null;
  private loads = 0;
  private saveTimer: ReturnType<typeof setTimeout> | undefined;
  /** Where to scroll once the pages are laid out. */
  private pending: number | null = null;
  /** Where the view is within its page, to keep it there through a zoom. */
  private anchor = { page: 1, frac: 0 };
  private tracking = 0;
  private swipe: { x: number; y: number } | null = null;
  private pinch: { distance: number; zoom: number } | null = null;
  private readonly pointers = new Map<number, { x: number; y: number }>();
  /** Where a press on the page began, to tell a tap from a drag. */
  private down: { x: number; y: number } | null = null;
  private tapTimer: ReturnType<typeof setTimeout> | undefined;
  /** Scrolls the reader makes itself don't put the bars away. */
  private quietUntil = 0;
  /** Where the pages were when the bars were last shown. */
  private chromeAt = 0;

  constructor() {
    this.speech.rate.set(this.prefs.rate);
    effect(() => {
      const id = this.id();
      untracked(() => void this.load(id));
    });
    effect(() => {
      if (this.phase() !== 'open') return;
      const page = this.page();
      const id = untracked(this.id);
      untracked(() => this.session.setPage(id, page));
      clearTimeout(this.saveTimer);
      this.saveTimer = setTimeout(
        () => this.actions.setPage(id, page),
        SAVE_MS,
      );
    });
    effect(() => {
      const prefs: ReaderPrefs = {
        zoom: this.zoom(),
        fit: this.fit(),
        layout: this.layout(),
        spread: this.spread(),
        theme: this.theme(),
        rate: this.speech.rate(),
      };
      try {
        this.storage()?.setItem(PREFS_KEY, JSON.stringify(prefs));
      } catch {
        // Storage refused: the choices last as long as the page.
      }
    });
    // The open Contents panel lists the page's links.
    effect(() => {
      const doc = this.doc();
      const n = this.page();
      if (!doc || this.panel() !== 'contents') return;
      untracked(() => void this.listLinks(doc, n));
    });
    // Once laid out, and after each zoom or layout change, the view stays

    // on its page.
    afterRenderEffect(() => {
      this.scale();
      this.layout();
      this.spread();
      const count = this.pageViews().length;
      untracked(() => {
        if (!count) return;
        if (this.pending !== null) {
          const page = this.pending;
          this.pending = null;
          this.scrollTo(page, 0);
        } else if (this.layout() === 'scroll') {
          this.scrollTo(this.anchor.page, this.anchor.frac);
        }
      });
    });
    // The pages fit the stage, and follow it when it changes.
    let observer: ResizeObserver | null = null;
    effect(() => {
      const stage = this.stage()?.nativeElement;
      observer?.disconnect();
      if (!stage) return;
      const view = this.document.defaultView;
      if (!view?.ResizeObserver) {
        this.width.set(stage.clientWidth || 800);
        this.height.set(stage.clientHeight || 1000);
        return;
      }
      observer ??= new view.ResizeObserver(() => this.measure());
      observer.observe(stage);
    });
    let bars: ResizeObserver | null = null;
    effect(() => {
      const top = this.topBar()?.nativeElement;
      const bottom = this.bottomBar()?.nativeElement;
      bars?.disconnect();
      const view = this.document.defaultView;
      if (!view?.ResizeObserver) return;
      bars ??= new view.ResizeObserver(() => {
        this.barTop.set(this.topBar()?.nativeElement.offsetHeight ?? 0);
        this.barBottom.set(this.bottomBar()?.nativeElement.offsetHeight ?? 0);
      });
      if (top) bars.observe(top);
      if (bottom) bars.observe(bottom);
    });
    this.destroyRef.onDestroy(() => {
      observer?.disconnect();
      bars?.disconnect();
      clearTimeout(this.saveTimer);
      clearTimeout(this.tapTimer);
      cancelAnimationFrame(this.tracking);
      if (this.phase() === 'open') this.actions.setPage(this.id(), this.page());
      if (this.document.fullscreenElement === this.host.nativeElement) {
        void this.document.exitFullscreen?.().catch(() => undefined);
      }
      this.search.use(null);
      void this.close();
    });
  }

  protected keepPage(): void {
    if (this.phase() !== 'open') return;
    clearTimeout(this.saveTimer);
    this.actions.setPage(this.id(), this.page());
  }

  private storage(): Storage | null {
    try {
      return this.document.defaultView?.localStorage ?? null;
    } catch {
      return null;
    }
  }

  /** A page's name for people: "iv (6)", or just "6". */
  protected nameOf(n: number): string {
    return pageName(n, this.labels());
  }

  /** The page's own label alone, for tight places. */
  protected labelOf(n: number): string {
    return this.labels()?.[n - 1] || String(n);
  }

  /** Closes the open PDF, or the one still opening. */
  private close(): Promise<void> {
    const opening = this.opening;
    this.opening = null;
    this.doc.set(null);
    return opening
      ? opening.destroy().catch(() => undefined)
      : Promise.resolve();
  }

  private measure(): void {
    const stage = this.stage()?.nativeElement;
    if (stage?.clientWidth) this.width.set(stage.clientWidth);
    if (stage?.clientHeight) this.height.set(stage.clientHeight);
  }

  private async load(id: string): Promise<void> {
    const load = ++this.loads;
    this.phase.set('loading');
    this.outline.set([]);
    this.outlinePages.set([]);
    this.chrome.set(true);
    this.labels.set(null);
    this.back.set([]);
    this.selected.set(null);
    this.speech.stop();
    this.search.use(null);
    this.kept = null;
    this.tutor.clear();
    const m = this.material();
    if (m) {
      this.tutor.material.set({
        title: m.title,
        skill: F.skill(this.skill()),
      });
    }
    await this.close();
    void this.marks.open(id);
    try {
      const stored = await this.files.get(id);
      if (load !== this.loads) return;
      if (!stored) {
        this.phase.set('none');
        return;
      }
      this.fileName.set(stored.name);
      const base = this.document.baseURI;
      const lib = this.lib() ?? (await loadPdfJs(base));
      this.lib.set(lib);
      const data = await stored.blob.arrayBuffer();
      if (load !== this.loads) return;
      const opening = openPdf(lib, base, data);
      this.opening = opening;
      const doc = await opening.promise;
      if (load !== this.loads) return;
      const first = await doc.getPage(1);
      const natural = first.getViewport({ scale: 1 });
      this.guess.set({ w: natural.width, h: natural.height });
      this.labels.set(await doc.getPageLabels().catch(() => null));
      if (load !== this.loads) return;
      this.doc.set(doc);
      this.search.use(doc);
      this.pages.set(doc.numPages);
      const saved = this.store.state().pl[id];
      const page = isPage(saved) && saved <= doc.numPages ? saved : 1;
      this.page.set(page);
      this.anchor = { page, frac: 0 };
      this.pending = page;
      this.phase.set('open');
      // Opening a book starts timing it, unless something else is timed.
      if (m) this.session.start(m, 'read', page);
      void doc
        .getOutline()
        .then((items) => {
          if (load !== this.loads || !items) return;
          const entries = flatten(items);
          this.outline.set(entries);
          void this.placeOutline(load, entries);
        })
        .catch(() => undefined);
    } catch {
      if (load === this.loads) this.phase.set('error');
    }
  }

  /** Pages near the view are drawn; the rest keep their place. */
  protected isActive(n: number): boolean {
    if (this.layout() === 'page') return true;
    const reach = this.spread() === 'two' ? 3 : 2;
    return Math.abs(n - this.page()) <= reach;
  }

  protected highlightsOn(n: number): readonly Highlight[] {
    return this.marks.byPage().get(n) ?? [];
  }

  private element(n: number): HTMLElement | null {
    return (
      this.stage()?.nativeElement.querySelector<HTMLElement>(
        `st-pdf-page[data-page="${n}"]`,
      ) ?? null
    );
  }

  /** Scrolls the stage to a page, `frac` of the way down it. */
  private scrollTo(n: number, frac: number): void {
    const stage = this.stage()?.nativeElement;
    const el = this.element(n);
    if (!stage || !el) return;
    this.quietUntil = performance.now() + 400;
    stage.scrollTop = Math.max(
      0,
      el.offsetTop - this.gutter() + el.offsetHeight * frac,
    );
    // Reading on is measured from where the reader put you.
    this.chromeAt = stage.scrollTop;
  }

  /** While scrolling, the page at the top third of the view is the one you're on. */
  protected scrolled(): void {
    this.readOn();
    if (this.layout() !== 'scroll') return;
    cancelAnimationFrame(this.tracking);
    this.tracking = requestAnimationFrame(() => {
      const stage = this.stage()?.nativeElement;
      if (!stage) return;
      const line = stage.scrollTop + stage.clientHeight / 3;
      let current = 1;
      for (const el of Array.from(
        stage.querySelectorAll<HTMLElement>('st-pdf-page'),
      )) {
        if (el.offsetTop > line) break;
        current = Number(el.dataset['page']) || current;
      }
      const el = this.element(current);
      if (el) {
        this.anchor = {
          page: current,
          frac: Math.max(
            0,
            (stage.scrollTop + this.gutter() - el.offsetTop) /
              (el.offsetHeight || 1),
          ),
        };
      }
      if (current !== this.page()) this.page.set(current);
    });
  }

  // The bars

  protected setChrome(on: boolean): void {
    this.chrome.set(on);
    if (on) this.chromeAt = this.stage()?.nativeElement.scrollTop ?? 0;
  }

  /** Reading on, by scrolling the pages, puts the bars away. */
  private readOn(): void {
    const stage = this.stage()?.nativeElement;
    if (!stage || !this.chrome()) return;
    // The reader's own scrolls, and reading with a panel open or text
    // selected, move the mark rather than put the bars away.
    if (
      this.panel() ||
      this.selected() ||
      performance.now() < this.quietUntil
    ) {
      this.chromeAt = stage.scrollTop;
      return;
    }
    if (Math.abs(stage.scrollTop - this.chromeAt) < HIDE_PX) return;
    this.chrome.set(false);
    this.closeMenus();
  }

  /**
   * A tap on the page shows or hides the bars, or closes an open panel.
   * Page by page, a tap near either edge turns the page instead.
   */
  protected tapped(event: MouseEvent): void {
    const down = this.down;
    this.down = null;
    if (
      down &&
      Math.hypot(event.clientX - down.x, event.clientY - down.y) > 10
    ) {
      return;
    }
    const target = event.target;
    const stage = this.stage()?.nativeElement;
    if (
      !(target instanceof Element) ||
      !stage?.contains(target) ||
      target.closest('a, button, input, select, textarea, label, .pdf-link')
    ) {
      return;
    }
    clearTimeout(this.tapTimer);
    // The first tap of a double tap waits; the second selects a word.
    if (event.detail > 1) return;
    const x = event.clientX;
    this.tapTimer = setTimeout(() => {
      const selection = this.document.getSelection();
      if (selection && !selection.isCollapsed) return;
      if (this.panel()) {
        this.panel.set(null);
        return;
      }
      if (this.layout() === 'page') {
        const box = stage.getBoundingClientRect();
        const at = (x - box.left) / (box.width || 1);
        const rtl = this.document.documentElement.dir === 'rtl';
        if (at < 0.25 || at > 0.75) {
          this.turn(at > 0.75 !== rtl ? 1 : -1);
          return;
        }
      }
      this.closeMenus();
      this.setChrome(!this.chrome());
    }, TAP_MS);
  }

  /** Closes the bar's drop-down menus. */
  protected closeMenus(): void {
    for (const menu of Array.from(
      this.host.nativeElement.querySelectorAll<HTMLDetailsElement>(
        'details[open]',
      ),
    )) {
      menu.open = false;
    }
  }

  /** Opens a panel from the More menu. */
  protected openPanel(panel: Panel): void {
    this.closeMenus();
    this.setChrome(true);
    this.panel.set(panel);
  }

  /** The slider shows where it would go; letting go goes there. */
  protected scrub(event: Event): void {
    this.scrubbing.set(Number((event.target as HTMLInputElement).value));
  }

  protected scrubbed(event: Event): void {
    const page = Number((event.target as HTMLInputElement).value);
    this.scrubbing.set(null);
    if (Number.isFinite(page)) this.go(page, true);
  }

  /** Finds the page each heading of the contents starts on. */
  private async placeOutline(
    load: number,
    entries: readonly OutlineEntry[],
  ): Promise<void> {
    const pages = await Promise.all(
      entries.map((e) => (e.dest ? this.destPage(e.dest) : null)),
    );
    if (load === this.loads) this.outlinePages.set(pages);
  }

  /**
   * Goes to a page. Following a link, the contents or a typed page keeps
   * the page you left, for Back.
   */
  protected go(page: number, remember = false): void {
    const pages = this.pages();
    if (!pages) return;
    const to = Math.min(pages, Math.max(1, Math.round(page)));
    if (remember && to !== this.page()) {
      this.back.update((stack) => [...stack.slice(-19), this.page()]);
    }
    this.page.set(to);
    this.anchor = { page: to, frac: 0 };
    this.pending = null;
    if (this.layout() === 'scroll') {
      this.scrollTo(to, 0);
    } else {
      this.stage()?.nativeElement.scrollTo({ top: 0 });
    }
  }

  protected goBack(): void {
    const stack = this.back();
    const to = stack.at(-1);
    if (to === undefined) return;
    this.back.set(stack.slice(0, -1));
    this.go(to);
  }

  /** Steps a page, or a spread when two pages show. */
  protected turn(by: 1 | -1): void {
    const step = this.layout() === 'page' && this.spread() === 'two' ? 2 : 1;
    this.go(this.page() + by * step);
  }

  protected goTo(event: Event): void {
    const field = event.target as HTMLInputElement;
    const page = pageFromInput(field.value, this.pages(), this.labels());
    if (page) this.go(page, true);
    field.value = this.labelOf(this.page());
  }

  /** Where a destination in the book points. */
  private async destPage(dest: string | unknown[]): Promise<number | null> {
    const doc = this.doc();
    if (!doc) return null;
    try {
      const explicit =
        typeof dest === 'string' ? await doc.getDestination(dest) : dest;
      const ref = Array.isArray(explicit) ? explicit[0] : null;
      if (Number.isInteger(ref)) return (ref as number) + 1;
      if (ref && typeof ref === 'object') {
        return (
          (await doc.getPageIndex(
            ref as Parameters<PdfDocument['getPageIndex']>[0],
          )) + 1
        );
      }
    } catch {
      // A broken destination goes nowhere.
    }
    return null;
  }

  private async listLinks(doc: PdfDocument, n: number): Promise<void> {
    try {
      const page = await doc.getPage(n);
      const links = linksOf(await page.getAnnotations({ intent: 'display' }));
      const listed = await Promise.all(
        links.slice(0, 50).map(async (l) => ({
          url: l.url,
          dest: l.dest,
          to: l.url || !l.dest ? null : await this.destPage(l.dest),
        })),
      );
      if (this.doc() === doc && this.page() === n) this.pageLinks.set(listed);
    } catch {
      if (this.doc() === doc) this.pageLinks.set([]);
    }
  }

  protected async goDest(dest: string | unknown[] | null): Promise<void> {
    if (!dest) return;
    const page = await this.destPage(dest);
    if (page) this.go(page, true);
  }

  // Zoom and view

  protected zoomBy(times: number): void {
    // From a fit, the zoom starts at that fit's size.
    const current = this.scale() / PRINT;
    this.fit.set('free');
    this.zoom.set(
      Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, +(current * times).toFixed(3))),
    );
  }

  protected setFit(fit: Fit): void {
    if (fit !== 'free') this.zoom.set(1);
    else this.zoom.set(+(this.scale() / PRINT).toFixed(3));
    this.fit.set(fit);
  }

  protected rotate(by: 90 | -90): void {
    this.rotation.update((r) => (r + by + 360) % 360);
  }

  protected setRate(event: Event): void {
    this.speech.rate.set(Number((event.target as HTMLSelectElement).value));
  }

  protected toggle(panel: Panel): void {
    this.closeMenus();
    this.setChrome(true);
    this.panel.update((open) => (open === panel ? null : panel));
  }

  protected async toggleFullscreen(): Promise<void> {
    try {
      if (this.document.fullscreenElement) {
        await this.document.exitFullscreen();
      } else {
        await this.host.nativeElement.requestFullscreen();
      }
    } catch {
      // The browser refused; the reader stays as it is.
    }
  }

  protected fullscreenChanged(): void {
    this.fullscreen.set(
      this.document.fullscreenElement === this.host.nativeElement,
    );
  }

  // Search

  protected setQuery(event: Event): void {
    this.search.query.set((event.target as HTMLInputElement).value);
  }

  protected setOption(option: 'matchCase' | 'wholeWord', event: Event): void {
    this.search[option].set((event.target as HTMLInputElement).checked);
    if (this.search.pattern()) void this.find();
  }

  protected async find(event?: Event): Promise<void> {
    event?.preventDefault();
    await this.search.run(this.page());
    const hit = this.search.selected();
    if (hit) this.showHit(hit);
  }

  /** Enter finds, or steps to the next match; Shift+Enter to the one before. */
  protected searchKey(event: KeyboardEvent): void {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    if (!this.search.pattern()) {
      void this.find();
      return;
    }
    this.stepMatch(event.shiftKey ? -1 : 1);
  }

  protected stepMatch(by: 1 | -1): void {
    const hit = this.search.step(by);
    if (hit) this.showHit(hit);
  }

  protected pickHit(hit: SearchHit): void {
    this.search.select(hit);
    this.showHit(hit);
  }

  private showHit(hit: SearchHit): void {
    if (!this.shown().includes(hit.page) || hit.page !== this.page()) {
      this.go(hit.page);
    }
    // The list follows the selected match.
    setTimeout(() => {
      const host = this.host.nativeElement;
      const item = host.querySelector<HTMLElement>(
        '.hits [aria-current="true"]',
      );
      const panel = host.querySelector<HTMLElement>('.side');
      if (!item || !panel) return;
      // Only the panel scrolls, never the window.
      const top =
        item.getBoundingClientRect().top - panel.getBoundingClientRect().top;
      if (top < 0 || top + item.offsetHeight > panel.clientHeight) {
        panel.scrollTop += top - panel.clientHeight / 3;
      }
    });
  }

  /** A page drew the selected match: bring it into view. */
  protected foundAt(n: number, y: number): void {
    const stage = this.stage()?.nativeElement;
    const el = this.element(n);
    if (!stage || !el) return;
    const top = el.offsetTop + y;
    if (
      top < stage.scrollTop ||
      top > stage.scrollTop + stage.clientHeight - 40
    ) {
      stage.scrollTop = Math.max(0, top - stage.clientHeight / 3);
    }
  }

  // Highlights, notes and bookmarks

  /** Text selected on a page gets its tools beside it. */
  protected selectionChanged(): void {
    const selection = this.document.getSelection();
    if (!selection || selection.isCollapsed || !selection.rangeCount) {
      this.selected.set(null);
      return;
    }
    const range = selection.getRangeAt(0);
    const start =
      range.startContainer instanceof Element
        ? range.startContainer
        : range.startContainer.parentElement;
    const pageEl = start?.closest('st-pdf-page');
    if (!pageEl || !this.stage()?.nativeElement.contains(pageEl)) {
      this.selected.set(null);
      return;
    }
    const n = Number(pageEl.getAttribute('data-page'));
    const view = this.pageViews().find((v) => v.n() === n);
    const picked = view?.selection(range);
    if (!picked) {
      this.selected.set(null);
      return;
    }
    const box = range.getBoundingClientRect();
    const root = this.document.documentElement;
    const width = root.clientWidth;
    const height = root.clientHeight;
    const below = box.top < 72;
    // The tools stay inside the window, however far the selection runs.
    const center = Math.min(
      Math.max(box.left + box.width / 2, 150),
      Math.max(width - 150, 150),
    );
    const y = below ? box.bottom : box.top;
    this.selected.set({
      ...picked,
      // From the inline start, as the toolbar is placed.
      x: root.dir === 'rtl' ? width - center : center,
      y: below ? Math.min(y, height - 64) : Math.max(Math.min(y, height), 72),
      below,
    });
  }

  protected highlight(color: HighlightColor, withNote = false): void {
    const s = this.selected();
    if (!s) return;
    const h = this.marks.highlight(s.page, color, s.rects, s.text);
    this.document.getSelection()?.removeAllRanges();
    this.selected.set(null);
    if (h && withNote) {
      this.panel.set('notes');
      this.colorFilter.set('');
      this.editing.set(h.id);
      queueMicrotask(() =>
        this.document.getElementById(`note-${h.id}`)?.focus(),
      );
    }
  }

  protected async copySelection(): Promise<void> {
    const s = this.selected();
    if (!s) return;
    try {
      await this.document.defaultView?.navigator.clipboard.writeText(s.text);
      this.store.say('Copied');
    } catch {
      this.store.say("Couldn't copy; use your browser's copy instead");
    }
  }

  // Explain (ADR-0053)

  /** The selected text goes to Explain. */
  protected explainSelection(): void {
    const s = this.selected();
    if (!s) return;
    this.explain(s.text, `p. ${this.nameOf(s.page)}`, {
      page: s.page,
      rects: s.rects,
      text: s.text,
    });
    this.document.getSelection()?.removeAllRanges();
    this.selected.set(null);
  }

  /** The page, or the section it is in, goes to Explain. */
  protected async explainSource(id: string): Promise<void> {
    const doc = this.doc();
    if (!doc) return;
    const page = this.page();
    try {
      if (id !== 'section') {
        const text = await this.lines(doc, page);
        if (this.doc() === doc) this.explain(text, `p. ${this.nameOf(page)}`);
        return;
      }
      const starts = this.outlinePages();
      const at = this.sectionIndex();
      const range = sectionPages(starts, at, doc.numPages);
      if (!range) return;
      const texts: string[] = [];
      let size = 0;
      let n = range.from;
      // No use reading past what can be sent.
      for (; n <= range.to && size <= PASSAGE_BYTES * 2; n++) {
        const text = await this.lines(doc, n);
        texts.push(text);
        size += text.length;
      }
      if (this.doc() !== doc) return;
      const outline = this.outline();
      const title = outline[at]?.title ?? '';
      const whole = n > range.to;
      const next = range.next === null ? null : outline[range.next].title;
      const last = this.labelOf(n - 1);
      const first = this.labelOf(range.from);
      this.explain(
        sectionText(texts, title, whole ? next : null),
        `${title}, ${n - 1 > range.from ? `pp. ${first}–${last}` : `p. ${first}`}`,
      );
    } catch {
      this.store.say("Couldn't read the text of this page");
    }
  }

  private explain(
    text: string,
    from: string,
    mark: Parameters<Tutor['take']>[2] = null,
  ): void {
    if (!this.tutor.take(text, from, mark)) {
      this.store.say('No text here to explain: a scanned page is a picture');
      return;
    }
    this.kept = null;
    this.setChrome(true);
    this.panel.set('explain');
  }

  private async lines(doc: PdfDocument, n: number): Promise<string> {
    const page = await doc.getPage(n);
    return linesOf((await page.getTextContent()).items);
  }

  /** Keeps an answer as the note of the text it explains. */
  protected keepAnswer(answer: string): void {
    const mark = this.tutor.passage()?.mark;
    if (!mark) return;
    const kept = this.marks.highlights().find((h) => h.id === this.kept);
    const note = kept?.note ? `${kept.note}\n\n${answer}` : answer;
    if (note.length > MAX_NOTE) {
      this.store.say('That note is full. Copy the answer instead');
      return;
    }
    const h =
      kept ?? this.marks.highlight(mark.page, 'yellow', mark.rects, mark.text);
    if (!h) return;
    this.kept = h.id;
    this.marks.updateHighlight(h.id, { note });
    this.store.say(`Saved as a note on p. ${this.labelOf(mark.page)}`);
  }

  protected note(h: Highlight, event: Event): void {
    this.marks.updateHighlight(h.id, {
      note: (event.target as HTMLTextAreaElement).value,
    });
  }

  protected recolor(h: Highlight, color: HighlightColor): void {
    this.marks.updateHighlight(h.id, { color });
  }

  protected removeHighlight(h: Highlight): void {
    this.marks.removeHighlight(h.id);
    this.store.say(`Highlight on p. ${this.labelOf(h.page)} removed`);
  }

  protected toggleBookmark(): void {
    const on = this.marks.toggleBookmark(this.page());
    this.store.say(
      on
        ? `Bookmarked p. ${this.labelOf(this.page())}`
        : `Bookmark on p. ${this.labelOf(this.page())} removed`,
    );
  }

  protected renameBookmark(id: string, event: Event): void {
    this.marks.renameBookmark(id, (event.target as HTMLInputElement).value);
  }

  protected setColorFilter(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.colorFilter.set(
      HIGHLIGHT_COLORS.includes(value as HighlightColor)
        ? (value as HighlightColor)
        : '',
    );
  }

  private markdown(): string {
    return marksMarkdown(
      this.material()?.title ?? this.fileName(),
      {
        highlights: this.marks.highlights(),
        bookmarks: this.marks.bookmarks(),
      },
      this.labels(),
    );
  }

  protected async copyMarks(): Promise<void> {
    try {
      await this.document.defaultView?.navigator.clipboard.writeText(
        this.markdown(),
      );
      this.store.say('Notes copied as Markdown');
    } catch {
      this.store.say("Couldn't copy; download them instead");
    }
  }

  protected downloadMarks(): void {
    const view = this.document.defaultView;
    if (!view) return;
    const url = view.URL.createObjectURL(
      new Blob([this.markdown()], { type: 'text/markdown' }),
    );
    const name =
      (this.material()?.title ?? 'Book')
        .replace(/[^\w\- ]+/g, '')
        .trim()
        .slice(0, 80) || 'Book';
    const link = this.document.createElement('a');
    link.href = url;
    link.download = `${name} - notes.md`;
    link.click();
    setTimeout(() => view.URL.revokeObjectURL(url), 1000);
  }

  // Read aloud

  protected readAloud(): void {
    if (this.speech.speaking()) {
      this.speech.stop();
      return;
    }
    const doc = this.doc();
    if (!doc) return;
    void this.speech.start(
      this.page(),
      doc.numPages,
      (n) => this.search.text(doc, n),
      (n) => this.go(n),
    );
  }

  // Touch and wheel

  protected pointerDown(event: PointerEvent): void {
    this.down = { x: event.clientX, y: event.clientY };
    if (event.pointerType !== 'touch') return;
    this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (this.pointers.size === 1) {
      this.swipe = { x: event.clientX, y: event.clientY };
    } else if (this.pointers.size === 2) {
      this.swipe = null;
      this.pinch = { distance: this.fingers(), zoom: this.scale() / PRINT };
    }
  }

  protected pointerMove(event: PointerEvent): void {
    if (!this.pointers.has(event.pointerId)) return;
    this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const pinch = this.pinch;
    if (!pinch || this.pointers.size !== 2 || !pinch.distance) return;
    const zoom = Math.min(
      MAX_ZOOM,
      Math.max(MIN_ZOOM, (pinch.zoom * this.fingers()) / pinch.distance),
    );
    const now = this.scale() / PRINT;
    if (Math.abs(zoom - now) / now > 0.06) {
      this.fit.set('free');
      this.zoom.set(+zoom.toFixed(3));
    }
  }

  protected pointerUp(event: PointerEvent): void {
    this.pointers.delete(event.pointerId);
    if (this.pointers.size < 2) this.pinch = null;
    const start = this.swipe;
    this.swipe = null;
    const stage = this.stage()?.nativeElement;
    // Page by page, and not zoomed past the width, a sideways swipe turns.
    if (
      !start ||
      event.type !== 'pointerup' ||
      this.layout() !== 'page' ||
      !stage ||
      stage.scrollWidth > stage.clientWidth + 1
    ) {
      return;
    }
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) < SWIPE_PX || Math.abs(dy) > Math.abs(dx) / 2) return;
    this.turn(dx < 0 ? 1 : -1);
  }

  /** The distance between two fingers on the page. */
  private fingers(): number {
    const [a, b] = Array.from(this.pointers.values());
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  }

  /** Ctrl and the wheel (or a trackpad pinch) zoom. */
  protected wheel(event: WheelEvent): void {
    if (!event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    this.zoomBy(Math.exp(-event.deltaY * 0.0025));
  }

  // Keys

  /** The reader's keys; `?` lists them. Never inside form fields. */
  protected key(event: KeyboardEvent): void {
    if (this.phase() !== 'open') return;
    const target = event.target;
    const typing =
      target instanceof Element &&
      !!target.closest('input, select, textarea, [contenteditable], dialog');
    // Ctrl+F opens the book's search rather than the browser's.
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f') {
      event.preventDefault();
      this.closeMenus();
      this.setChrome(true);
      this.panel.set('search');
      setTimeout(() => this.document.getElementById('read-query')?.focus());
      return;
    }
    if (event.key === 'F3' && this.search.pattern()) {
      event.preventDefault();
      this.stepMatch(event.shiftKey ? -1 : 1);
      return;
    }
    if (event.altKey && event.key === 'ArrowLeft' && this.back().length) {
      event.preventDefault();
      this.goBack();
      return;
    }
    if (typing || event.metaKey || event.ctrlKey || event.altKey) return;
    // Escape clears a selection, closes a panel, or shows and hides the bars.
    if (event.key === 'Escape') {
      if (this.selected()) {
        this.document.getSelection()?.removeAllRanges();
        this.selected.set(null);
      } else if (this.host.nativeElement.querySelector('details[open]')) {
        this.closeMenus();
      } else if (this.panel()) {
        this.panel.set(null);
      } else {
        this.setChrome(!this.chrome());
      }
      return;
    }
    const actions: Record<string, () => void> = {
      '+': () => this.zoomBy(ZOOM_STEP),
      '=': () => this.zoomBy(ZOOM_STEP),
      '-': () => this.zoomBy(1 / ZOOM_STEP),
      _: () => this.zoomBy(1 / ZOOM_STEP),
      '0': () => this.setFit('width'),
      b: () => this.toggleBookmark(),
      r: () => this.rotate(90),
      t: () => this.toggle('pages'),
      n: () => this.toggle('notes'),
      e: () => this.toggle('explain'),
      '?': () => this.help.set(true),
      Home: () => this.go(1),
      End: () => this.go(this.pages()),
    };
    const action = actions[event.key];
    if (action) {
      event.preventDefault();
      action();
      return;
    }
    // Zoomed in past the width, the arrows scroll the page sideways instead.
    const stage = this.stage()?.nativeElement;
    if (
      stage &&
      target instanceof Node &&
      stage.contains(target) &&
      stage.scrollWidth > stage.clientWidth
    ) {
      return;
    }
    const byPage = this.layout() === 'page';
    const step =
      event.key === 'ArrowRight' || (byPage && event.key === 'PageDown')
        ? 1
        : event.key === 'ArrowLeft' || (byPage && event.key === 'PageUp')
          ? -1
          : 0;
    if (!step) return;
    event.preventDefault();
    this.turn(step);
  }

  protected async removePdf(): Promise<void> {
    const m = this.material();
    if (!m) return;
    await this.files.remove(m.id);
    this.store.say(`Removed the PDF of ${m.title} from this device`);
    void this.load(m.id);
  }

  protected reload(): void {
    void this.load(this.id());
  }
}
