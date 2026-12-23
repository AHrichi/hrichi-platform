import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { placeBubble, raise } from './place';

let nextId = 0;
/** The one open: opening another closes it. */
const opened = new Set<Hint>();

/**
 * An "i" next to a word that may need explaining. A tap opens a short
 * explanation and another closes it, so it works on a phone; with a mouse
 * it opens on hover too. Escape, a tap elsewhere or a scroll closes it.
 *
 * For help only: what someone must know to go on belongs on the page. The
 * text is read out when it opens. Give the button a `label` that says what
 * it explains ("Licence: help").
 */
@Component({
  selector: 'ah-hint',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(keydown.escape)': 'onEscape($event)',
    '(document:pointerdown)': 'onOutside($event)',
    '(window:scroll)': 'close()',
    '(window:resize)': 'close()',
  },
  template: `
    <button
      #anchor
      type="button"
      class="dot"
      [attr.aria-label]="label()"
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
  /** What it explains, for a screen reader: "Licence: help". */
  readonly label = input.required<string>();
  readonly text = input.required<string>();
  readonly heading = input<string>();

  protected readonly id = `ah-hint-${++nextId}`;
  protected readonly open = signal(false);
  /** Opened by a tap: it stays until closed, not until the mouse leaves. */
  private pinned = false;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly anchor =
    viewChild.required<ElementRef<HTMLButtonElement>>('anchor');
  private readonly bubble = viewChild<ElementRef<HTMLElement>>('bubble');

  constructor() {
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
  }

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
    this.open.set(true);
  }
}
