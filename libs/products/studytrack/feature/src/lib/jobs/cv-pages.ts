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
} from '@angular/core';
import {
  loadPdfJs,
  openPdf,
  type PdfDocument,
  type PdfLib,
  type PdfLoading,
} from '../library/pdf';
import { PdfPage, type PageSize } from '../library/pdf-page';

/** How large the pages can be, 1 being as wide as the view. */
export const CV_ZOOMS = [1, 1.5, 2, 3] as const;
/** A page isn't drawn wider than this at first, however wide the view is. */
const WIDEST_PX = 820;

/**
 * A CV's pages, drawn by pdf.js as the reader draws a book's (ADR-0036): a
 * phone's browser can't show a PDF inside a page by itself. The text can be
 * selected and read aloud by a screen reader, and the links work.
 */
@Component({
  selector: 'st-cv-pages',
  imports: [PdfPage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (phase() === 'error') {
      <p class="st-empty" role="alert">
        This PDF can't be shown here. Download it to open it in another app.
      </p>
    } @else {
      <span class="ah-visually-hidden" role="status">{{ said() }}</span>
      <div
        class="stage"
        role="region"
        aria-label="Pages of the CV"
        tabindex="0"
        #stage
      >
        @if (book(); as b) {
          <div class="pages">
            @for (n of b.pages; track n) {
              @defer (on viewport) {
                <st-pdf-page
                  [active]="true"
                  [lib]="b.lib"
                  [doc]="b.doc"
                  [n]="n"
                  [label]="'' + n"
                  [scale]="scale()"
                  [guess]="b.size"
                />
              } @placeholder {
                <div
                  class="blank"
                  [style.inline-size.px]="b.size.w * scale()"
                  [style.block-size.px]="b.size.h * scale()"
                ></div>
              }
            }
          </div>
        } @else {
          <p class="wait st-muted" aria-hidden="true">{{ said() }}</p>
        }
      </div>
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      min-block-size: 0;
    }

    .stage {
      flex: 1 1 auto;
      min-block-size: 0;
      overflow: auto;
      overscroll-behavior: contain;
      border-radius: var(--radius-md);
      background: var(--color-bg-raised);

      &:focus-visible {
        outline: var(--focus-ring-width) solid var(--color-focus-ring);
      }
    }

    .pages {
      display: grid;
      gap: var(--space-3);
      justify-content: safe center;
      inline-size: max-content;
      min-inline-size: 100%;
    }

    .wait {
      margin: var(--space-5);
    }

    .blank {
      background: var(--color-neutral-0);
    }
  `,
})
export class CvPages {
  private readonly document = inject(DOCUMENT);
  /** The PDF file. */
  readonly file = input.required<Blob>();
  /** Which of `CV_ZOOMS`. */
  readonly zoom = input(0);

  protected readonly phase = signal<'loading' | 'open' | 'error'>('loading');
  protected readonly book = signal<{
    readonly lib: PdfLib;
    readonly doc: PdfDocument;
    readonly pages: readonly number[];
    /** The first page's size, at scale 1. */
    readonly size: PageSize;
  } | null>(null);
  private readonly width = signal(0);
  protected readonly scale = computed(() => {
    const natural = this.book()?.size.w ?? 1;
    const fit = Math.min(this.width(), WIDEST_PX) / natural;
    return (fit || 1) * (CV_ZOOMS[this.zoom()] ?? 1);
  });
  protected readonly said = computed(() => {
    const count = this.book()?.pages.length;
    if (!count) return 'Opening the CV…';
    return count === 1 ? '1 page' : `${count} pages`;
  });

  private readonly stage = viewChild<ElementRef<HTMLElement>>('stage');
  private opening: PdfLoading | null = null;
  private loads = 0;

  constructor() {
    effect(() => {
      const file = this.file();
      void untracked(() => this.load(file));
    });
    effect((onCleanup) => {
      const stage = this.stage()?.nativeElement;
      const view = this.document.defaultView;
      if (!stage) return;
      const measure = () => this.width.set(stage.clientWidth);
      measure();
      if (!view?.ResizeObserver) return;
      const observer = new view.ResizeObserver(measure);
      observer.observe(stage);
      onCleanup(() => observer.disconnect());
    });
    inject(DestroyRef).onDestroy(() => this.close());
  }

  private close(): void {
    this.loads++;
    void this.opening?.destroy().catch(() => undefined);
    this.opening = null;
  }

  private async load(file: Blob): Promise<void> {
    this.close();
    const load = this.loads;
    this.book.set(null);
    this.phase.set('loading');
    try {
      const base = this.document.baseURI;
      const lib = await loadPdfJs(base);
      const data = await file.arrayBuffer();
      if (load !== this.loads) return;
      this.opening = openPdf(lib, base, data);
      const doc = await this.opening.promise;
      const first = (await doc.getPage(1)).getViewport({ scale: 1 });
      if (load !== this.loads) return;
      this.book.set({
        lib,
        doc,
        pages: Array.from({ length: doc.numPages }, (_, i) => i + 1),
        size: { w: first.width, h: first.height },
      });
      this.phase.set('open');
    } catch {
      if (load === this.loads) this.phase.set('error');
    }
  }
}
