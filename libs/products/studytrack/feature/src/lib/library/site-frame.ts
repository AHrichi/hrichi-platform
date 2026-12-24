import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DOCUMENT,
  effect,
  ElementRef,
  inject,
  Injector,
  input,
  model,
  untracked,
  viewChild,
} from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { siteAddress } from '@ah/products/studytrack/domain';
import { studyLmBase } from './pdf';

/** Where a framed page stands, as far as the app can tell. */
export type FrameState = 'loading' | 'slow' | 'shown';

/** With nothing from the site by then, the learner is told it's slow. */
const SLOW_MS = 10_000;
/** How often to look whether the site has answered. */
const LOOK_MS = 250;
/** Once it has, how long its page may take to draw. */
const DRAW_MS = 2_000;

/**
 * A website inside Study Track (ADR-0060). With the Watch view's player it
 * is the only place that hands a frame an address, so the address is
 * checked here: https, or StudyLM's own.
 *
 * The site keeps to itself: it can run, save its own data and open new
 * tabs, but it can't take the app's page elsewhere. The app can't look
 * into it either: not at its text, nor at which of its pages is open, nor
 * whether it refused to show.
 */
@Component({
  selector: 'st-site-frame',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (page of pages(); track page) {
      <iframe
        [src]="page.src"
        [title]="name()"
        sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads allow-modals allow-storage-access-by-user-activation"
        allow="fullscreen; clipboard-write; picture-in-picture"
        referrerpolicy="no-referrer"
        (load)="arrived()"
        #frame
      ></iframe>
    }
  `,
  styles: `
    :host {
      display: block;
      min-block-size: 0;
    }

    // A page with no background of its own is drawn on the browser's, as in
    // a tab, not on the app's.
    iframe {
      display: block;
      inline-size: 100%;
      block-size: 100%;
      border: 0;
      background: Canvas;
    }
  `,
})
export class SiteFrame {
  private readonly sanitizer = inject(DomSanitizer);
  private readonly document = inject(DOCUMENT);
  readonly address = input.required<string>();
  /** What the frame holds, for a screen reader. */
  readonly name = input.required<string>();
  /** Another number opens the first page again. */
  readonly again = input(0);
  /** On screen, or only kept loaded. */
  readonly shown = input(true);
  readonly state = model<FrameState>('loading');

  /**
   * The page to load, as a list of one: a new address or a new start makes
   * a new frame. Changing the old one's address instead would leave a step
   * in the browser's history for every restart.
   */
  protected readonly pages = computed(() => {
    this.again();
    const address = this.address();
    const checked = siteAddress(address) ?? this.studyLm(address);
    return checked
      ? [{ src: this.sanitizer.bypassSecurityTrustResourceUrl(checked) }]
      : [];
  });

  private readonly frame = viewChild<ElementRef<HTMLIFrameElement>>('frame');

  constructor() {
    const injector = inject(Injector);
    // Back on screen, once the view before it is gone.
    effect(() => {
      if (!this.shown() || untracked(this.state) !== 'shown') return;
      afterNextRender(() => this.takeFocus(), { injector });
    });
    effect((onCleanup) => {
      const any = this.pages().length > 0;
      untracked(() => this.state.set('loading'));
      if (!any) return;
      // A page that waits for its adverts and trackers is "loading" for a
      // minute after it can be read, so its load event isn't waited for.
      let answered = 0;
      const look = setInterval(() => {
        if (this.state() === 'shown') return clearInterval(look);
        if (!this.answered()) return;
        answered += LOOK_MS;
        if (answered >= DRAW_MS) this.arrived();
      }, LOOK_MS);
      const slow = setTimeout(
        () =>
          this.state.update((s) =>
            s === 'loading' && !this.answered() ? 'slow' : s,
          ),
        SLOW_MS,
      );
      onCleanup(() => {
        clearInterval(look);
        clearTimeout(slow);
      });
    });
  }

  /**
   * The site's page has replaced the blank one every frame starts with,
   * the only page in it that this app may look at.
   */
  private answered(): boolean {
    return this.frame()?.nativeElement.contentDocument === null;
  }

  /** The site's first page is there, or the browser's word that it isn't. */
  protected arrived(): void {
    if (this.state() === 'shown' || !this.answered()) return;
    this.state.set('shown');
    if (this.shown()) this.takeFocus();
  }

  /** As after following any link, the arrow keys scroll the page. */
  private takeFocus(): void {
    const { activeElement, body } = this.document;
    // Nothing has the focus, or something on the view that just went out of
    // sight still does.
    if (
      activeElement === null ||
      activeElement === body ||
      activeElement.checkVisibility?.({ visibilityProperty: true }) === false
    ) {
      this.frame()?.nativeElement.focus({ preventScroll: true });
    }
  }

  /** StudyLM's address, on localhost too when Study Track runs there. */
  private studyLm(address: string): string | null {
    const base = studyLmBase(this.document.defaultView?.location);
    return address.startsWith(`${base}/`) ? address : null;
  }
}
