import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  signal,
  viewChild,
} from '@angular/core';
import { placeBubble, raise } from './place';

const DELAY = 450;

/** The name of a control that shows no words: an arrow, a cross, an icon. */
export function hiddenName(from: EventTarget | null): {
  readonly anchor: HTMLElement;
  readonly name: string;
} | null {
  const anchor = (from as Element | null)?.closest?.<HTMLElement>(
    'button[aria-label], a[aria-label]',
  );
  // An "i" explains itself; `title` already shows a tooltip.
  if (!anchor || anchor.title || anchor.closest('ah-hint')) return null;
  const words = [...(anchor.textContent ?? '')].filter((c) => /\S/u.test(c));
  const name = anchor.getAttribute('aria-label')?.trim();
  return name && words.length <= 2 ? { anchor, name } : null;
}

/**
 * Put one on the page: every button or link that shows only an icon then
 * shows its name when the mouse rests on it, or the keyboard reaches it.
 * The name is its `aria-label`, so there is nothing to write twice, and a
 * screen reader isn't told it again. A touch screen has no hover: there,
 * such a button must be plain from its picture and its place.
 */
@Component({
  selector: 'ah-tips',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:pointerover)': 'onOver($event)',
    '(document:pointerdown)': 'hide()',
    '(document:focusin)': 'onFocus($event)',
    '(document:focusout)': 'hide()',
    '(document:keydown.escape)': 'hide()',
    '(window:scroll)': 'hide()',
  },
  template: `
    @if (tip(); as t) {
      <div #bubble popover="manual" class="tip" aria-hidden="true">
        {{ t.name }}
      </div>
    }
  `,
  styles: `
    .tip {
      position: fixed;
      inset: auto;
      max-inline-size: 16rem;
      margin: 0;
      padding: var(--space-1) var(--space-2);
      border: 0;
      border-radius: var(--radius-sm);
      background: var(--color-text-default);
      color: var(--color-bg-canvas);
      font-size: var(--font-size-200);
      pointer-events: none;
    }
  `,
})
export class Tips {
  protected readonly tip = signal<ReturnType<typeof hiddenName>>(null);
  private readonly bubble = viewChild<ElementRef<HTMLElement>>('bubble');
  private timer: ReturnType<typeof setTimeout> | undefined;
  private over: HTMLElement | null = null;

  constructor() {
    afterRenderEffect(() => {
      const bubble = this.bubble()?.nativeElement;
      const tip = this.tip();
      if (!bubble || !tip) return;
      raise(bubble);
      placeBubble(tip.anchor, bubble);
    });
  }

  protected onOver(event: PointerEvent): void {
    if (event.pointerType !== 'mouse') return;
    const found = hiddenName(event.target);
    if (found?.anchor === this.over) return;
    this.hide();
    if (!found) return;
    this.over = found.anchor;
    this.timer = setTimeout(() => this.tip.set(found), DELAY);
  }

  protected onFocus(event: FocusEvent): void {
    const found = hiddenName(event.target);
    // Only for the keyboard: a click has already said what it does.
    if (found?.anchor.matches(':focus-visible')) this.tip.set(found);
  }

  protected hide(): void {
    clearTimeout(this.timer);
    this.over = null;
    this.tip.set(null);
  }
}
