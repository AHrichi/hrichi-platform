import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  DOCUMENT,
  ElementRef,
  inject,
  InjectionToken,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { placeBubble, raise } from './place';

/**
 * The button's name for a screen reader, from the word it explains. Next to
 * a field with that very word it needs one of its own; the app gives it in
 * its language: "Licence (help)".
 */
export const AH_HINT_NAME = new InjectionToken<(about: string) => string>(
  'AH_HINT_NAME',
  { providedIn: 'root', factory: () => (about) => `${about} (help)` },
);

let nextId = 0;
/** The one open: opening another closes it. */
const opened = new Set<Hint>();

/**
 * An "i" next to a word that may need explaining. A tap opens a short
 * explanation and another closes it, so it works on a phone; with a mouse
 * it opens on hover too. Escape or a tap elsewhere closes it; it follows its
 * word as the page scrolls, and goes with it.
 *
 * For help only: what someone must know to go on belongs on the page. The
 * text is read out when it opens. `label` is the word it explains.
 */
@Component({
  selector: 'ah-hint',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(keydown.escape)': 'onEscape($event)',
    '(document:pointerdown)': 'onOutside($event)',
    '(window:resize)': 'follow()',
  },
  template: `
    <button
      #anchor
      type="button"
      class="dot"
      [attr.aria-label]="name(label())"
      [attr.aria-expanded]="open()"
      [attr.aria-controls]="id"
      (click)="toggle()"
      (pointerenter)="onHover($event)"
      (pointerleave)="onLeave($event)"
    >
      <span aria-hidden="true">i</span>
    </button>
    <span role="status" class="live">
      @if (open()) {
        <span #bubble popover="manual" class="bubble" [id]="id">
          @if (heading()) {
            <strong>{{ heading() }}</strong
            >&ngsp;
          }
          <span>{{ text() }}</span>
        </span>
      }
    </span>
  `,
  styleUrl: './hint.scss',
})
export class Hint {
  /** The word it explains: the button is named after it. */
  readonly label = input.required<string>();
  readonly text = input.required<string>();
  readonly heading = input<string>();

  protected readonly name = inject(AH_HINT_NAME);
  protected readonly id = `ah-hint-${++nextId}`;
  protected readonly open = signal(false);
  /** Opened by a tap: it stays until closed, not until the mouse leaves. */
  private pinned = false;
  private readonly doc = inject(DOCUMENT);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly anchor =
    viewChild.required<ElementRef<HTMLButtonElement>>('anchor');
  private readonly bubble = viewChild<ElementRef<HTMLElement>>('bubble');

  constructor() {
    inject(DestroyRef).onDestroy(() => this.close());
    afterRenderEffect(() => {
      const bubble = this.bubble()?.nativeElement;
      this.text();
      if (!bubble) return;
      raise(bubble);
      placeBubble(this.anchor().nativeElement, bubble);
    });
  }

  close(): void {
    if (!this.open()) return;
    this.open.set(false);
    this.pinned = false;
    opened.delete(this);
    this.doc.removeEventListener('scroll', this.follow, true);
  }

  /** Stays beside its word, and closes once that is off the screen. The end
   * of a scroll often comes just after the tap that opened it. */
  protected readonly follow = (): void => {
    const bubble = this.bubble()?.nativeElement;
    if (!bubble) return;
    const anchor = this.anchor().nativeElement;
    const { top, bottom } = anchor.getBoundingClientRect();
    const height = this.doc.defaultView?.innerHeight ?? 0;
    if (bottom < 0 || top > height) {
      this.close();
    } else {
      placeBubble(anchor, bubble);
    }
  };

  protected toggle(): void {
    if (this.open() && this.pinned) {
      this.close();
      return;
    }
    this.show();
    this.pinned = true;
  }

  protected onHover(event: PointerEvent): void {
    if (event.pointerType === 'mouse') this.show();
  }

  protected onLeave(event: PointerEvent): void {
    if (event.pointerType === 'mouse' && !this.pinned) this.close();
  }

  /** Closes the hint, not the dialog it may be in. */
  protected onEscape(event: Event): void {
    if (!this.open()) return;
    event.stopPropagation();
    event.preventDefault();
    this.close();
  }

  protected onOutside(event: Event): void {
    if (!this.host.nativeElement.contains(event.target as Node)) this.close();
  }

  private show(): void {
    for (const other of [...opened]) if (other !== this) other.close();
    opened.add(this);
    // Captured: a dialog's own scroll doesn't bubble.
    this.doc.addEventListener('scroll', this.follow, true);
    this.open.set(true);
  }
}
