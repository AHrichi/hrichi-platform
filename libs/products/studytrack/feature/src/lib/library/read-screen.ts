import {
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
  ViewEncapsulation,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  allMaterials,
  isPage,
  isSafeUrl,
  MATERIAL_TYPES,
} from '@ah/products/studytrack/domain';
import { AhButton } from '@ah/ui';
import { StudyActions } from '../state/study-actions';
import { StudyStore } from '../state/study-store';
import { F } from '../ui/format';
import {
  loadPdfJs,
  openPdf,
  type PdfDocument,
  type PdfLib,
  type PdfLoading,
} from './pdf';
import { PdfPick } from './pdf-pick';
import { StudyLmLinks } from './study-lm';
import { StudyPanel } from './study-panel';
import { StudySession } from './study-session';
import { StudyFiles } from './study-files';

const ZOOMS = [0.5, 0.75, 1, 1.25, 1.5, 2, 3] as const;
/** Wait this long on a page before remembering it, so flicking through doesn't sync each one. */
const SAVE_MS = 1200;
/** The reader's zoom, kept on this device. */
const VIEW_KEY = 'studytrack:reader';
/** A search stops listing matches here. */
const MAX_HITS = 200;
/** A swipe turns the page past this many pixels sideways. */
const SWIPE_PX = 60;

type Phase = 'loading' | 'none' | 'open' | 'error';
type Fit = 'width' | 'page';
type Panel = 'contents' | 'search' | null;

/** A heading of the book's outline, flattened. */
interface OutlineEntry {
  readonly title: string;
  readonly depth: number;
  readonly dest: string | unknown[] | null;
  readonly url: string | null;
}

/** A search match: its page and the words around it. */
interface Hit {
  readonly page: number;
  readonly before: string;
  readonly match: string;
  readonly after: string;
}

interface SavedView {
  zoom: number;
  fit: Fit;
}

function readView(storage: Storage | undefined): SavedView {
  const fallback: SavedView = { zoom: ZOOMS.indexOf(1), fit: 'width' };
  try {
    const v = JSON.parse(
      storage?.getItem(VIEW_KEY) ?? 'null',
    ) as Partial<SavedView> | null;
    if (!v) return fallback;
    const zoom = v.zoom ?? -1;
    return {
      zoom:
        Number.isInteger(zoom) && zoom >= 0 && zoom < ZOOMS.length
          ? zoom
          : fallback.zoom,
      fit: v.fit === 'page' ? 'page' : 'width',
    };
  } catch {
    return fallback;
  }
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

/**
 * A book's PDF, read inside Study Track (ADR-0036): pdf.js draws each page
 * on a canvas with its text layer on top, so text can be selected and read
 * aloud, and its links on top of that. The contents and a search across
 * the book sit beside it. The page you're on syncs; the study session
 * times the reading and logs the pages.
 */
@Component({
  selector: 'st-read',
  imports: [AhButton, PdfPick, RouterLink, StudyPanel],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './read-screen.html',
  styleUrl: './read-screen.scss',
  encapsulation: ViewEncapsulation.None,
  host: {
    '(document:keydown)': 'key($event)',
    '(document:fullscreenchange)': 'fullscreenChanged()',
  },
})
export class ReadScreen {
  protected readonly store = inject(StudyStore);
  private readonly actions = inject(StudyActions);
  protected readonly files = inject(StudyFiles);
  private readonly links = inject(StudyLmLinks);
  private readonly session = inject(StudySession);
  private readonly document = inject(DOCUMENT);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly f = F;
  protected readonly types = MATERIAL_TYPES;
  /** The material's id, from the route. */
  readonly id = input.required<string>();

  protected readonly material = computed(
    () =>
      allMaterials(this.store.state()).find((m) => m.id === this.id()) ?? null,
  );
  protected readonly skill = computed(() => this.material()?.skills[0] ?? 1);

  protected readonly phase = signal<Phase>('loading');
  protected readonly fileName = signal('');
  protected readonly pages = signal(0);
  protected readonly page = signal(1);
  protected readonly percent = computed(() =>
    this.pages() ? Math.round((this.page() / this.pages()) * 100) : 0,
  );
  protected readonly studyLm = computed(() => {
    const m = this.material();
    return m
      ? this.links.forSkill(m.skills[0], { current: m, page: this.page() })
      : '';
  });

  private readonly saved = readView(this.document.defaultView?.localStorage);
  private readonly zoomAt = signal(this.saved.zoom);
  protected readonly fitMode = signal<Fit>(this.saved.fit);
  protected readonly zoom = computed(() => ZOOMS[this.zoomAt()]);
  protected readonly canZoomOut = computed(() => this.zoomAt() > 0);
  protected readonly canZoomIn = computed(
    () => this.zoomAt() < ZOOMS.length - 1,
  );
  private readonly width = signal(0);
  private readonly height = signal(0);

  protected readonly panel = signal<Panel>(null);
  protected readonly outline = signal<readonly OutlineEntry[]>([]);
  protected readonly query = signal('');
  /** The words the last search looked for, highlighted on the page. */
  protected readonly searched = signal('');
  protected readonly hits = signal<readonly Hit[]>([]);
  protected readonly searching = signal(false);
  protected readonly searchedPages = signal(0);
  protected readonly hitPages = computed(
    () => new Set(this.hits().map((h) => h.page)).size,
  );
  protected readonly canFullscreen = !!this.document.fullscreenEnabled;
  protected readonly fullscreen = signal(false);
  /** Counts finished renders, so highlights follow a new page. */
  private readonly drawn = signal(0);

  private readonly stage = viewChild<ElementRef<HTMLElement>>('stage');
  private readonly sheet = viewChild<ElementRef<HTMLElement>>('sheet');
  private readonly canvas = viewChild<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly text = viewChild<ElementRef<HTMLElement>>('text');
  private readonly linkLayer = viewChild<ElementRef<HTMLElement>>('links');

  private lib: PdfLib | null = null;
  private doc: PdfDocument | null = null;
  private opening: PdfLoading | null = null;
  private loads = 0;
  private renders = 0;
  private searches = 0;
  private cancelRender: (() => void) | null = null;
  private saveTimer: ReturnType<typeof setTimeout> | undefined;
  /** Each page's text, read once for searching. */
  private texts: (string | undefined)[] = [];
  private swipe: { x: number; y: number } | null = null;

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => void this.load(id));
    });
    effect(() => {
      if (this.phase() !== 'open') return;
      const page = this.page();
      const zoom = this.zoom();
      const fit = this.fitMode();
      const width = this.width();
      const height = this.height();
      if (!this.canvas()) return;
      untracked(() => void this.render(page, zoom, fit, width, height));
    });
    effect(() => {
      if (this.phase() !== 'open') return;
      const page = this.page();
      const id = untracked(this.id);
      // The study session notes the pages read.
      untracked(() => this.session.setPage(id, page));
      clearTimeout(this.saveTimer);
      this.saveTimer = setTimeout(
        () => this.actions.setPage(id, page),
        SAVE_MS,
      );
    });
    effect(() => {
      this.drawn();
      const words = this.searched();
      untracked(() => this.highlight(words));
    });
    effect(() => {
      const view: SavedView = { zoom: this.zoomAt(), fit: this.fitMode() };
      try {
        this.document.defaultView?.localStorage.setItem(
          VIEW_KEY,
          JSON.stringify(view),
        );
      } catch {
        // Storage refused: the zoom lasts as long as the page.
      }
    });
    // The page fits the stage, and follows it when it changes.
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
    this.destroyRef.onDestroy(() => {
      observer?.disconnect();
      clearTimeout(this.saveTimer);
      this.searches++;
      if (this.phase() === 'open') this.actions.setPage(this.id(), this.page());
      this.cancelRender?.();
      if (this.document.fullscreenElement === this.host.nativeElement) {
        void this.document.exitFullscreen?.().catch(() => undefined);
      }
      void this.close();
    });
  }

  /** Closes the open PDF, or the one still opening. */
  private close(): Promise<void> {
    const opening = this.opening;
    this.opening = null;
    this.doc = null;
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
    this.searches++;
    this.phase.set('loading');
    this.outline.set([]);
    this.hits.set([]);
    this.searched.set('');
    this.texts = [];
    void this.close();
    try {
      const stored = await this.files.get(id);
      if (load !== this.loads) return;
      if (!stored) {
        this.phase.set('none');
        return;
      }
      this.fileName.set(stored.name);
      const base = this.document.baseURI;
      this.lib ??= await loadPdfJs(base);
      const data = await stored.blob.arrayBuffer();
      if (load !== this.loads) return;
      const opening = openPdf(this.lib, base, data);
      this.opening = opening;
      const doc = await opening.promise;
      if (load !== this.loads) return;
      this.doc = doc;
      this.pages.set(doc.numPages);
      const saved = this.store.state().pl[id];
      const page = isPage(saved) && saved <= doc.numPages ? saved : 1;
      this.page.set(page);
      this.phase.set('open');
      // Opening a book starts timing it, unless something else is timed.
      const m = this.material();
      if (m) this.session.start(m, 'read', page);
      void doc
        .getOutline()
        .then((items) => {
          if (load === this.loads && items) this.outline.set(flatten(items));
        })
        .catch(() => undefined);
    } catch {
      if (load === this.loads) this.phase.set('error');
    }
  }

  private async render(
    n: number,
    zoom: number,
    fit: Fit,
    width: number,
    height: number,
  ): Promise<void> {
    const doc = this.doc;
    const lib = this.lib;
    const canvas = this.canvas()?.nativeElement;
    const text = this.text()?.nativeElement;
    const links = this.linkLayer()?.nativeElement;
    const sheet = this.sheet()?.nativeElement;
    if (!doc || !lib || !canvas || !text || !links || !sheet) return;
    const render = ++this.renders;
    this.cancelRender?.();
    this.cancelRender = null;
    try {
      const page = await doc.getPage(n);
      if (render !== this.renders) return;
      const natural = page.getViewport({ scale: 1 });
      const byWidth = (width || 800) / natural.width;
      const byHeight = (height || 1000) / natural.height;
      const base = fit === 'page' ? Math.min(byWidth, byHeight) : byWidth;
      const scale = base * zoom;
      const viewport = page.getViewport({ scale });
      const ratio = this.document.defaultView?.devicePixelRatio || 1;
      canvas.width = Math.floor(viewport.width * ratio);
      canvas.height = Math.floor(viewport.height * ratio);
      sheet.style.setProperty('--page-inline', `${viewport.width}px`);
      sheet.style.setProperty('--page-block', `${viewport.height}px`);
      sheet.style.setProperty('--total-scale-factor', String(scale));
      const task = page.render({
        canvas,
        viewport,
        transform: ratio === 1 ? undefined : [ratio, 0, 0, ratio, 0, 0],
      });
      text.replaceChildren();
      links.replaceChildren();
      const layer = new lib.TextLayer({
        textContentSource: page.streamTextContent(),
        container: text,
        viewport,
      });
      // A newer render stops both, so their spans never land twice.
      this.cancelRender = () => {
        task.cancel();
        layer.cancel();
      };
      const annotations = page
        .getAnnotations({ intent: 'display' })
        .catch(() => []);
      await Promise.all([task.promise, layer.render()]);
      if (render !== this.renders) return;
      this.placeLinks(links, await annotations, viewport);
      this.drawn.update((d) => d + 1);
    } catch {
      // A newer render cancelled this one, or the page failed: the next
      // turn draws again.
    }
  }

  /**
   * The page's links, over the canvas: a web address opens in a new tab,
   * a link inside the book turns to its page. Built element by element.
   */
  private placeLinks(
    layer: HTMLElement,
    annotations: readonly Record<string, unknown>[],
    viewport: { convertToViewportPoint(x: number, y: number): number[] },
  ): void {
    const doc = this.document;
    for (const a of annotations.slice(0, 300)) {
      if (a['subtype'] !== 'Link' || !Array.isArray(a['rect'])) continue;
      const [x1, y1, x2, y2] = a['rect'] as number[];
      const [ax, ay] = viewport.convertToViewportPoint(x1, y1);
      const [bx, by] = viewport.convertToViewportPoint(x2, y2);
      const url = typeof a['url'] === 'string' ? a['url'] : '';
      const dest = a['dest'] as string | unknown[] | undefined;
      let el: HTMLElement;
      if (url && isSafeUrl(url)) {
        const link = doc.createElement('a');
        link.href = url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.setAttribute('aria-label', `${url} (opens in a new tab)`);
        link.title = url;
        el = link;
      } else if (dest) {
        const button = doc.createElement('button');
        button.type = 'button';
        button.setAttribute('aria-label', 'Go to the linked place in the book');
        button.addEventListener('click', () => void this.goDest(dest));
        el = button;
      } else {
        continue;
      }
      el.className = 'pdf-link';
      el.style.setProperty('--x', `${Math.min(ax, bx)}px`);
      el.style.setProperty('--y', `${Math.min(ay, by)}px`);
      el.style.setProperty('--w', `${Math.abs(bx - ax)}px`);
      el.style.setProperty('--h', `${Math.abs(by - ay)}px`);
      layer.append(el);
    }
  }

  /** Marks the text layer's spans that hold the searched words. */
  private highlight(words: string): void {
    const text = this.text()?.nativeElement;
    if (!text) return;
    const q = words.toLowerCase();
    for (const span of Array.from(text.querySelectorAll('span'))) {
      span.classList.toggle(
        'hit',
        !!q && (span.textContent ?? '').toLowerCase().includes(q),
      );
    }
  }

  /** The page a destination in the book points to. */
  private async destPage(dest: string | unknown[]): Promise<number | null> {
    const doc = this.doc;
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

  protected async goDest(dest: string | unknown[] | null): Promise<void> {
    if (!dest) return;
    const page = await this.destPage(dest);
    if (page) this.go(page);
  }

  protected go(page: number): void {
    const pages = this.pages();
    if (!pages) return;
    this.page.set(Math.min(pages, Math.max(1, Math.round(page))));
    this.stage()?.nativeElement.scrollTo({ top: 0 });
  }

  protected goTo(event: Event): void {
    const field = event.target as HTMLInputElement;
    const page = Number(field.value);
    if (Number.isFinite(page) && page >= 1) this.go(page);
    field.value = String(this.page());
  }

  protected zoomBy(step: number): void {
    this.zoomAt.update((at) =>
      Math.min(ZOOMS.length - 1, Math.max(0, at + step)),
    );
  }

  /** Fits the page's width, or the whole page, at 100%. */
  protected fit(mode: Fit): void {
    this.fitMode.set(mode);
    this.zoomAt.set(ZOOMS.indexOf(1));
  }

  protected toggle(panel: Exclude<Panel, null>): void {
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

  protected setQuery(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
  }

  /** Reads the book page by page and lists where the words are. */
  protected async search(event?: Event): Promise<void> {
    event?.preventDefault();
    const doc = this.doc;
    const words = this.query().trim().replace(/\s+/g, ' ');
    const search = ++this.searches;
    this.hits.set([]);
    this.searchedPages.set(0);
    this.searched.set(words.length >= 2 ? words : '');
    if (!doc || words.length < 2) return;
    const q = words.toLowerCase();
    const found: Hit[] = [];
    this.searching.set(true);
    try {
      for (let n = 1; n <= doc.numPages && found.length < MAX_HITS; n++) {
        const text = await this.pageText(doc, n);
        if (search !== this.searches) return;
        const lower = text.toLowerCase();
        let at = lower.indexOf(q);
        while (at >= 0 && found.length < MAX_HITS) {
          const start = Math.max(0, at - 40);
          const end = Math.min(text.length, at + q.length + 40);
          found.push({
            page: n,
            before: (start > 0 ? '…' : '') + text.slice(start, at),
            match: text.slice(at, at + q.length),
            after:
              text.slice(at + q.length, end) + (end < text.length ? '…' : ''),
          });
          at = lower.indexOf(q, at + q.length);
        }
        if (n % 10 === 0 || n === doc.numPages) {
          this.hits.set([...found]);
          this.searchedPages.set(n);
        }
      }
      this.hits.set(found);
      this.searchedPages.set(doc.numPages);
    } catch {
      // The book closed mid-search.
    } finally {
      if (search === this.searches) this.searching.set(false);
    }
  }

  private async pageText(doc: PdfDocument, n: number): Promise<string> {
    const cached = this.texts[n];
    if (cached !== undefined) return cached;
    const page = await doc.getPage(n);
    const content = await page.getTextContent();
    const text = content.items
      .map((item) => ('str' in item ? item.str + (item.hasEOL ? ' ' : '') : ''))
      .join('')
      .replace(/\s+/g, ' ');
    this.texts[n] = text;
    return text;
  }

  protected clearSearch(): void {
    this.searches++;
    this.query.set('');
    this.searched.set('');
    this.hits.set([]);
    this.searching.set(false);
    this.searchedPages.set(0);
  }

  /** Swipes turn the page on a touch screen, when the page isn't zoomed in. */
  protected swipeStart(event: PointerEvent): void {
    this.swipe =
      event.pointerType === 'touch'
        ? { x: event.clientX, y: event.clientY }
        : null;
  }

  protected swipeCancel(): void {
    this.swipe = null;
  }

  protected swipeEnd(event: PointerEvent): void {
    const start = this.swipe;
    this.swipe = null;
    const stage = this.stage()?.nativeElement;
    if (!start || !stage || stage.scrollWidth > stage.clientWidth + 1) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) < SWIPE_PX || Math.abs(dy) > Math.abs(dx) / 2) return;
    this.go(this.page() + (dx < 0 ? 1 : -1));
  }

  /**
   * Arrow keys and Page Up / Down turn pages, Home and End go to the ends,
   * + and - zoom and 0 fits the width; never inside form fields.
   */
  protected key(event: KeyboardEvent): void {
    if (this.phase() !== 'open') return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const target = event.target;
    if (
      target instanceof Element &&
      target.closest('input, select, textarea, [contenteditable]')
    ) {
      return;
    }
    const zoom =
      event.key === '+' || event.key === '='
        ? 1
        : event.key === '-' || event.key === '_'
          ? -1
          : 0;
    if (zoom) {
      event.preventDefault();
      this.zoomBy(zoom);
      return;
    }
    if (event.key === '0') {
      event.preventDefault();
      this.fit('width');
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
    const to =
      event.key === 'ArrowRight' || event.key === 'PageDown'
        ? this.page() + 1
        : event.key === 'ArrowLeft' || event.key === 'PageUp'
          ? this.page() - 1
          : event.key === 'Home'
            ? 1
            : event.key === 'End'
              ? this.pages()
              : 0;
    if (!to) return;
    event.preventDefault();
    this.go(to);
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
