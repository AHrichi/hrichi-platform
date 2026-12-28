import { DOCUMENT } from '@angular/common';
import { DestroyRef, Directive, ElementRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationStart, Router, Scroll } from '@angular/router';

/** What takes longer than this to load no longer moves the page. */
const PATIENCE_MS = 5000;

/** What a reader does to move by themselves. */
const MOVES = ['wheel', 'pointerdown', 'keydown'];

/**
 * The router puts a page in its place once, as it opens: at its top, or
 * where one was ("back"). A page that asks the server for its lists is still
 * short then and grows afterwards, so the place is kept while it loads. So
 * is a section that a link names, as `/staff/venue#kits` does: it comes into
 * view once it is there. The reader's first move ends it.
 */
@Directive({ selector: 'main[ltKeepPlace]' })
export class KeepPlace {
  private readonly page =
    inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly document = inject(DOCUMENT);
  private letGo: () => void = () => undefined;

  constructor() {
    inject(Router)
      .events.pipe(takeUntilDestroyed())
      .subscribe((event) => {
        if (event instanceof NavigationStart) this.letGo();
        else if (event instanceof Scroll) this.keep(event);
      });
    inject(DestroyRef).onDestroy(() => this.letGo());
  }

  private keep({ position, anchor }: Scroll): void {
    this.letGo();
    const view = this.document.defaultView;
    if (!view || (!position && !anchor)) return;
    if (typeof ResizeObserver === 'undefined') return;

    const put = () => {
      if (position) {
        const [left, top] = position;
        view.scrollTo({ left, top, behavior: 'instant' });
      } else if (anchor) {
        this.document
          .getElementById(anchor)
          ?.scrollIntoView({ block: 'start', behavior: 'instant' });
      }
    };
    // Called at once, then each time the page grows or shrinks, before the
    // reader sees it.
    const sizes = new ResizeObserver(put);
    sizes.observe(this.page);
    const late = setTimeout(() => this.letGo(), PATIENCE_MS);
    const reader = new AbortController();
    for (const move of MOVES) {
      view.addEventListener(move, () => this.letGo(), {
        capture: true,
        passive: true,
        signal: reader.signal,
      });
    }
    this.letGo = () => {
      sizes.disconnect();
      clearTimeout(late);
      reader.abort();
    };
  }
}
