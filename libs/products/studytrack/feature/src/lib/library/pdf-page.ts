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
  output,
  signal,
  untracked,
  viewChild,
  ViewEncapsulation,
} from '@angular/core';
import {
  findMatches,
  type Highlight,
  type HighlightColor,
  type PdfRect,
} from '@ah/products/studytrack/domain';
import {
  linksOf,
  type PdfDocument,
  type PdfLib,
  type PdfLink,
  type PdfPageProxy,
  type PdfTextLayer,
  type PdfViewport,
  textOf,
} from './pdf';

/** A box on the drawn page, in CSS pixels from its top left corner. */
interface Box {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

interface MarkBox extends Box {
  readonly id: string;
  readonly color: HighlightColor;
  readonly first: boolean;
  readonly note: boolean;
}

interface HitBox extends Box {
  readonly current: boolean;
}

/** Links this size or more are targets of their own (WCAG 2.5.8). */
const TARGET_PX = 24;

interface LinkBox extends Box {
  readonly url: string;
  readonly dest: string | unknown[] | null;
  /** Big enough to be a link of its own, for keyboards and screen readers. */
  readonly big: boolean;
}

/** The size of a page at a scale, from a viewport or a guess. */
export interface PageSize {
  readonly w: number;
  readonly h: number;
}

/** Text selected on a page, in the page's own units. */
export interface PageSelection {
  readonly page: number;
  readonly rects: PdfRect[];
  readonly text: string;
}

function boxOf(viewport: PdfViewport, [x1, y1, x2, y2]: PdfRect): Box {
  const [ax, ay] = viewport.convertToViewportPoint(x1, y1);
  const [bx, by] = viewport.convertToViewportPoint(x2, y2);
  return {
    x: Math.min(ax, bx),
    y: Math.min(ay, by),
    w: Math.abs(bx - ax),
    h: Math.abs(by - ay),
  };
}

/**
 * One page of a book (ADR-0036), drawn only while it's near the view: the
 * canvas, then the learner's highlights, the search's matches, pdf.js's
 * text layer for selecting and reading aloud, and the page's links. Far
 * from the view it keeps its size and lets its canvas go.
 */
@Component({
  selector: 'st-pdf-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './pdf-page.scss',
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'pdf-page',
    role: 'group',
    '[attr.aria-label]': "'Page ' + label()",
    '[attr.data-page]': 'n()',
    '[style.--page-inline]': "size().w + 'px'",
    '[style.--page-block]': "size().h + 'px'",
    '[style.--total-scale-factor]': 'scale()',
  },
  template: `
    <canvas aria-hidden="true" width="0" height="0" #canvas></canvas>
    @if (!drawn()) {
      <span class="pdf-page-wait st-muted" aria-hidden="true">{{
        label()
      }}</span>
    }
    <div class="mark-layer" aria-hidden="true">
      @for (m of marks(); track $index) {
        <div
          [class]="'mark mark-' + m.color"
          [style.--x]="m.x + 'px'"
          [style.--y]="m.y + 'px'"
          [style.--w]="m.w + 'px'"
          [style.--h]="m.h + 'px'"
        >
          @if (m.first && m.note) {
            <span class="mark-note"></span>
          }
        </div>
      }
      @for (h of hits(); track $index) {
        <div
          class="hit-box"
          [class.current]="h.current"
          [style.--x]="h.x + 'px'"
          [style.--y]="h.y + 'px'"
          [style.--w]="h.w + 'px'"
          [style.--h]="h.h + 'px'"
        ></div>
      }
    </div>
    <div class="text-layer" #text></div>
    <div class="link-layer">
      @for (l of links(); track $index) {
        @if (!l.big) {
          <!-- Too small to be a target of its own: a shortcut for a pointer.
               Every link is also listed, full size, in the Contents panel. -->
          <span
            class="pdf-link"
            aria-hidden="true"
            [title]="l.url || 'Go to the linked place'"
            [style.--x]="l.x + 'px'"
            [style.--y]="l.y + 'px'"
            [style.--w]="l.w + 'px'"
            [style.--h]="l.h + 'px'"
            (click)="follow(l)"
          ></span>
        } @else if (l.url) {
          <a
            class="pdf-link"
            [href]="l.url"
            target="_blank"
            rel="noopener noreferrer"
            [title]="l.url"
            [attr.aria-label]="l.url + ' (opens in a new tab)'"
            [style.--x]="l.x + 'px'"
            [style.--y]="l.y + 'px'"
            [style.--w]="l.w + 'px'"
            [style.--h]="l.h + 'px'"
          ></a>
        } @else {
          <button
            class="pdf-link"
            type="button"
            aria-label="Go to the linked place in the book"
            [style.--x]="l.x + 'px'"
            [style.--y]="l.y + 'px'"
            [style.--w]="l.w + 'px'"
            [style.--h]="l.h + 'px'"
            (click)="follow(l)"
          ></button>
        }
      }
    </div>
  `,
})
export class PdfPage {
  private readonly document = inject(DOCUMENT);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly lib = input.required<PdfLib>();
  readonly doc = input.required<PdfDocument>();
  readonly n = input.required<number>();
  /** The book's name for this page: its label, or its number. */
  readonly label = input.required<string>();
  /** CSS pixels per PDF unit. */
  readonly scale = input.required<number>();
  /** Turned by the reader, on top of the page's own rotation. */
  readonly rotation = input(0);
  /** Draw it: it's on screen, or close. */
  readonly active = input(false);
  /** The first page's size at scale 1, until this one's is known. */
  readonly guess = input.required<PageSize>();
  readonly highlights = input<readonly Highlight[]>([]);
  readonly pattern = input<RegExp | null>(null);
  /** Which of this page's matches is the current one; -1 for none. */
  readonly current = input(-1);
  /** A link inside the book was followed. */
  readonly dest = output<string | unknown[]>();
  /** The selected match is drawn this far down the page, in pixels. */
  readonly found = output<number>();

  private readonly proxy = signal<PdfPageProxy | null>(null);
  private readonly raw = signal<readonly PdfLink[]>([]);
  private readonly viewport = computed(() => {
    const page = this.proxy();
    return page
      ? page.getViewport({
          scale: this.scale(),
          rotation: (page.rotate + this.rotation()) % 360,
        })
      : null;
  });
  protected readonly size = computed<PageSize>(() => {
    const vp = this.viewport();
    if (vp) return { w: vp.width, h: vp.height };
    const { w, h } = this.guess();
    const turned = this.rotation() % 180 !== 0;
    return {
      w: (turned ? h : w) * this.scale(),
      h: (turned ? w : h) * this.scale(),
    };
  });
  protected readonly drawn = signal(false);
  /** Counts finished text layers, so matches follow a new drawing. */
  private readonly layered = signal(0);

  protected readonly marks = computed<MarkBox[]>(() => {
    const vp = this.viewport();
    if (!vp) return [];
    return this.highlights().flatMap((h) =>
      h.rects.map((r, i) => ({
        ...boxOf(vp, r),
        id: h.id,
        color: h.color,
        first: i === 0,
        note: !!h.note.trim(),
      })),
    );
  });
  protected readonly links = computed<LinkBox[]>(() => {
    const vp = this.viewport();
    if (!vp) return [];
    return this.raw().map((l) => {
      const box = boxOf(vp, l.rect);
      return {
        ...box,
        url: l.url,
        dest: l.dest,
        big: box.w >= TARGET_PX && box.h >= TARGET_PX,
      };
    });
  });
  protected readonly hits = signal<HitBox[]>([]);

  private readonly canvas =
    viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly text = viewChild.required<ElementRef<HTMLElement>>('text');

  private layer: PdfTextLayer | null = null;
  private starts: number[] = [];
  private pageText = '';
  private renders = 0;
  private shown = '';
  private cancel: (() => void) | null = null;

  constructor() {
    // Fetch the page when it first comes near; its size and links follow.
    effect(() => {
      if (!this.active() || this.proxy()) return;
      const doc = this.doc();
      const n = this.n();
      void untracked(() => this.fetch(doc, n));
    });
    effect(() => {
      const vp = this.viewport();
      const active = this.active();
      untracked(() => {
        if (active && vp) void this.render(vp);
        else if (!active) this.release();
      });
    });
    effect(() => {
      this.layered();
      const pattern = this.pattern();
      const current = this.current();
      untracked(() => {
        const hits = this.find(pattern, current);
        this.hits.set(hits);
        // Each newly selected match is shown once, not again on a redraw.
        const hit = hits.find((h) => h.current);
        const key = `${pattern?.source}/${pattern?.flags}/${current}`;
        if (hit && key !== this.shown) {
          this.shown = key;
          this.found.emit(hit.y);
        }
        if (current < 0) this.shown = '';
      });
    });
    inject(DestroyRef).onDestroy(() => {
      this.renders++;
      this.cancel?.();
      this.proxy()?.cleanup();
    });
  }

  private async fetch(doc: PdfDocument, n: number): Promise<void> {
    try {
      const page = await doc.getPage(n);
      this.proxy.set(page);
      const annotations = await page
        .getAnnotations({ intent: 'display' })
        .catch(() => []);
      this.raw.set(linksOf(annotations));
    } catch {
      // The book closed, or the page is broken: it stays blank.
    }
  }

  private async render(vp: PdfViewport): Promise<void> {
    const page = this.proxy();
    if (!page) return;
    const render = ++this.renders;
    this.cancel?.();
    this.cancel = null;
    const canvas = this.canvas().nativeElement;
    const text = this.text().nativeElement;
    const ratio = Math.min(this.document.defaultView?.devicePixelRatio || 1, 2);
    try {
      // Drawn off screen first, so a zoom doesn't flash a blank page.
      const next = this.document.createElement('canvas');
      next.width = Math.floor(vp.width * ratio);
      next.height = Math.floor(vp.height * ratio);
      const task = page.render({
        canvas: next,
        viewport: vp,
        transform: ratio === 1 ? undefined : [ratio, 0, 0, ratio, 0, 0],
      });
      const content = await page.getTextContent();
      if (render !== this.renders) return;
      // pdf.js sizes and turns the layer itself (data-main-rotation).
      text.replaceChildren();
      const lib = this.lib();
      const layer = new lib.TextLayer({
        textContentSource: content,
        container: text,
        viewport: vp,
      });
      this.cancel = () => {
        task.cancel();
        layer.cancel();
      };
      await Promise.all([task.promise, layer.render()]);
      if (render !== this.renders) return;
      canvas.width = next.width;
      canvas.height = next.height;
      canvas.getContext('2d')?.drawImage(next, 0, 0);
      next.width = 0;
      const { text: str, starts } = textOf(content.items);
      this.layer = layer;
      this.pageText = str;
      this.starts = starts;
      this.drawn.set(true);
      this.layered.update((n) => n + 1);
    } catch {
      // A newer drawing cancelled this one.
    }
  }

  /** Lets the canvas and text go; the page keeps its size. */
  private release(): void {
    this.renders++;
    this.cancel?.();
    this.cancel = null;
    if (!this.drawn()) return;
    const canvas = this.canvas().nativeElement;
    canvas.width = 0;
    canvas.height = 0;
    this.text().nativeElement.replaceChildren();
    this.layer = null;
    this.drawn.set(false);
    this.hits.set([]);
  }

  /** The search's matches on this page, as boxes over the words. */
  private find(pattern: RegExp | null, current: number): HitBox[] {
    const layer = this.layer;
    if (!pattern || !layer) return [];
    const divs = layer.textDivs;
    const starts = this.starts;
    const origin = this.host.nativeElement.getBoundingClientRect();
    const boxes: HitBox[] = [];
    findMatches(this.pageText, pattern).forEach(([from, to], index) => {
      for (let i = 0; i < starts.length; i++) {
        const start = starts[i];
        const node = divs[i]?.firstChild;
        const length = node?.textContent?.length ?? 0;
        if (!node || start + length <= from || start >= to) continue;
        const range = this.document.createRange();
        range.setStart(node, Math.max(0, from - start));
        range.setEnd(node, Math.min(length, to - start));
        for (const r of Array.from(range.getClientRects())) {
          boxes.push({
            x: r.left - origin.left,
            y: r.top - origin.top,
            w: r.width,
            h: r.height,
            current: index === current,
          });
        }
      }
    });
    return boxes;
  }

  protected follow(link: LinkBox): void {
    if (link.url) {
      this.document.defaultView?.open(
        link.url,
        '_blank',
        'noopener,noreferrer',
      );
    } else if (link.dest) {
      this.dest.emit(link.dest);
    }
  }

  /** The text selected on this page, in the page's own units. */
  selection(range: Range): PageSelection | null {
    const vp = this.viewport();
    if (!vp) return null;
    const origin = this.host.nativeElement.getBoundingClientRect();
    const rects: PdfRect[] = [];
    for (const r of Array.from(range.getClientRects())) {
      if (
        r.width < 1 ||
        r.height < 1 ||
        r.bottom < origin.top ||
        r.top > origin.bottom ||
        r.right < origin.left ||
        r.left > origin.right
      ) {
        continue;
      }
      const [x1, y1] = vp.convertToPdfPoint(
        r.left - origin.left,
        r.top - origin.top,
      );
      const [x2, y2] = vp.convertToPdfPoint(
        r.right - origin.left,
        r.bottom - origin.top,
      );
      rects.push([x1, y1, x2, y2]);
    }
    const text = range.toString().trim();
    return rects.length && text ? { page: this.n(), rects, text } : null;
  }
}
