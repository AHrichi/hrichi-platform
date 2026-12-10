import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  DOCUMENT,
  effect,
  ElementRef,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import type { PdfDocument } from './pdf';

/** Thumbnails are drawn this wide, in CSS pixels. */
const WIDTH = 104;

/**
 * A page in miniature, for the thumbnails panel. It's drawn the first time
 * it scrolls into view, and keeps its picture after that.
 */
@Component({
  selector: 'st-pdf-thumb',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      type="button"
      class="thumb"
      [attr.aria-current]="current() ? 'page' : null"
      [attr.aria-label]="'Page ' + label() + (marked() ? ', bookmarked' : '')"
      (click)="go.emit(n())"
    >
      <canvas aria-hidden="true" #canvas></canvas>
      <span class="num st-small st-tabular" aria-hidden="true"
        >{{ label() }}{{ marked() ? ' ★' : '' }}</span
      >
    </button>
  `,
  styles: `
    :host {
      display: block;
    }

    .thumb {
      display: grid;
      gap: var(--space-1);
      justify-items: center;
      inline-size: 100%;
      padding: var(--space-1);
      border: var(--border-width-hairline) solid transparent;
      border-radius: var(--radius-md);
      background: none;
      color: var(--color-text-default);
      font: inherit;
      cursor: pointer;

      &:hover {
        background: var(--color-bg-raised);
      }

      &:focus-visible {
        outline: var(--focus-ring-width) solid var(--color-focus-ring);
        outline-offset: calc(var(--focus-ring-width) * -1);
      }

      &[aria-current='page'] {
        border-color: var(--color-accent-default);
        background: var(--color-accent-subtle);
      }
    }

    canvas {
      display: block;
      inline-size: 6.5rem;
      min-block-size: 4rem;
      border-radius: var(--radius-sm);
      background: var(--color-bg-surface);
      box-shadow: 0 0 0 var(--border-width-hairline) var(--color-border-default);
    }
  `,
})
export class PdfThumb {
  private readonly document = inject(DOCUMENT);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly doc = input.required<PdfDocument>();
  readonly n = input.required<number>();
  readonly label = input.required<string>();
  readonly current = input(false);
  readonly marked = input(false);
  readonly go = output<number>();

  private readonly canvas =
    viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly drawn = signal(false);

  constructor() {
    const view = this.document.defaultView;
    let observer: IntersectionObserver | null = null;
    if (view?.IntersectionObserver) {
      observer = new view.IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            observer?.disconnect();
            void this.draw();
          }
        },
        { rootMargin: '200px 0px' },
      );
      queueMicrotask(() => observer?.observe(this.host.nativeElement));
    }
    inject(DestroyRef).onDestroy(() => observer?.disconnect());
    // The page you're on stays in sight in the panel.
    effect(() => {
      if (!this.current()) return;
      // Only the panel scrolls, never the window, which may be reading.
      queueMicrotask(() => {
        const el = this.host.nativeElement;
        const panel = el.closest<HTMLElement>('.side');
        if (!panel) return;
        const top = el.offsetTop;
        if (top < panel.scrollTop) panel.scrollTop = top;
        else if (top + el.offsetHeight > panel.scrollTop + panel.clientHeight) {
          panel.scrollTop = top + el.offsetHeight - panel.clientHeight;
        }
      });
    });
  }

  private async draw(): Promise<void> {
    if (this.drawn()) return;
    this.drawn.set(true);
    try {
      const page = await this.doc().getPage(this.n());
      const natural = page.getViewport({ scale: 1 });
      const ratio = Math.min(
        this.document.defaultView?.devicePixelRatio || 1,
        2,
      );
      const viewport = page.getViewport({
        scale: (WIDTH / natural.width) * ratio,
      });
      const canvas = this.canvas().nativeElement;
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      await page.render({ canvas, viewport }).promise;
    } catch {
      // The book closed; the thumbnail stays blank.
    }
  }
}
