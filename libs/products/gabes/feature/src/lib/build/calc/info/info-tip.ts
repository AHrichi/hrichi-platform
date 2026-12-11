import {
  ChangeDetectionStrategy,
  Component,
  type ElementRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { BuildI18n } from '../../build-i18n';
import { type MeasurePic, MeasurePicture } from './measure-pic';

let nextId = 0;

/** Width of the explanation, px (20rem). */
const TIP_WIDTH = 320;

/**
 * An ⓘ that opens a plain explanation: what a value or a word means, how
 * to measure it or where to find it, and a drawing of the measurement. It
 * sits above every panel (a native popover), opens under its button on
 * the reading side, and closes on Escape, a tap elsewhere or a scroll.
 */
@Component({
  selector: 'ga-info-tip',
  imports: [MeasurePicture],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(window:scroll)': 'close()' },
  template: `
    <button
      #button
      type="button"
      class="info"
      [class.is-open]="open()"
      [class.word]="!!word()"
      [attr.popovertarget]="id"
      [attr.aria-label]="i18n.t().calc.info.about(title())"
      [attr.aria-expanded]="open()"
    >
      @if (word(); as w) {
        <span>{{ w }}</span>
      }
      <span class="i" aria-hidden="true">i</span>
    </button>
    <div
      #tip
      class="tip"
      popover="auto"
      role="dialog"
      [id]="id"
      [attr.aria-label]="title()"
      [attr.dir]="i18n.lang() === 'ar' ? 'rtl' : 'ltr'"
      [attr.lang]="i18n.lang()"
      (beforetoggle)="place($event)"
      (toggle)="open.set($any($event).newState === 'open')"
    >
      <div class="tip-head">
        @if (tag(); as t) {
          <span class="tag">{{ t }}</span>
        }
        <strong>{{ title() }}</strong>
        <button
          type="button"
          class="close"
          [attr.popovertarget]="id"
          popovertargetaction="hide"
          [attr.aria-label]="i18n.t().calc.info.close"
        >
          ×
        </button>
      </div>
      <p>{{ what() }}</p>
      @if (picture(); as pic) {
        <ga-measure-pic [pic]="pic" [label]="how() ?? title()" />
      }
      @if (how(); as h) {
        <p class="how">{{ h }}</p>
      }
    </div>
  `,
  styles: `
    :host {
      display: inline-flex;
    }
    .info {
      display: inline-flex;
      gap: var(--space-1);
      align-items: center;
      min-block-size: 2rem;
      min-inline-size: 2rem;
      justify-content: center;
      padding: 0;
      border: 0;
      background: none;
      color: var(--color-accent-default);
      font: inherit;
      cursor: pointer;

      &.word {
        padding-inline: var(--space-2);
        border: 1px solid var(--color-border-default);
        border-radius: var(--radius-pill);
        color: var(--color-text-default);
        font-size: var(--font-size-100);
      }
    }
    .i {
      display: grid;
      place-items: center;
      inline-size: 1.25rem;
      block-size: 1.25rem;
      border: 1.5px solid currentcolor;
      border-radius: 50%;
      color: var(--color-accent-default);
      font-family: var(--font-family-sans);
      font-size: var(--font-size-100);
      font-style: italic;
      font-weight: var(--font-weight-bold);
      line-height: 1;
    }
    .info.is-open .i,
    .info:hover .i {
      background: var(--color-accent-default);
      color: var(--color-accent-on);
    }
    .tip {
      position: fixed;
      inset: auto;
      margin: 0;
      inline-size: min(20rem, calc(100vw - 16px));
      overflow: auto;
      padding: var(--space-3) var(--space-4);
      border: 1px solid var(--color-border-default);
      border-radius: var(--radius-md);
      background: var(--color-bg-raised);
      color: var(--color-text-default);
      box-shadow: var(--shadow-overlay);
      font-size: var(--font-size-200);
      text-align: start;

      p {
        margin: var(--space-2) 0;
      }
    }
    .tip-head {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
      align-items: center;

      strong {
        flex: 1;
      }
    }
    .tag {
      padding-inline: var(--space-2);
      border-radius: var(--radius-pill);
      background: var(--color-accent-subtle);
      color: var(--color-text-default);
      font-size: var(--font-size-100);
    }
    .close {
      min-inline-size: 2rem;
      min-block-size: 2rem;
      border: 0;
      background: none;
      color: var(--color-text-muted);
      font-size: 1.25rem;
      cursor: pointer;
    }
    .how {
      color: var(--color-text-muted);
    }
    ga-measure-pic {
      margin-block: var(--space-2);
      padding: var(--space-2);
      border-radius: var(--radius-sm);
      background: var(--color-bg-surface);
    }
  `,
})
export class InfoTip {
  readonly title = input.required<string>();
  readonly what = input.required<string>();
  readonly how = input<string | null>(null);
  readonly picture = input<MeasurePic | null>(null);
  /** Where the value comes from (site, datasheet…), as a small tag. */
  readonly tag = input<string | null>(null);
  /** Shown on the button with the ⓘ, for a word in a list of terms. */
  readonly word = input<string | null>(null);

  protected readonly i18n = inject(BuildI18n);
  protected readonly id = `ga-info-${nextId++}`;
  protected readonly open = signal(false);
  private readonly button = viewChild<ElementRef<HTMLElement>>('button');
  private readonly tip = viewChild<ElementRef<HTMLElement>>('tip');

  /** Under its button, inside the window, on the reading side. */
  protected place(event: Event): void {
    const tip = event.target as HTMLElement;
    const button = this.button()?.nativeElement;
    if ((event as ToggleEvent).newState !== 'open' || !button) return;
    const r = button.getBoundingClientRect();
    const page = document.documentElement.clientWidth;
    const high = window.innerHeight;
    const width = Math.min(TIP_WIDTH, page - 16);
    const rtl = this.i18n.lang() === 'ar';
    const start = rtl ? r.left : r.right - width;
    tip.style.left = `${Math.max(8, Math.min(start, page - width - 8))}px`;
    // On the side of the button with more room, and no taller than it.
    const below = high - r.bottom - 14;
    const above = r.top - 14;
    if (above > below) {
      tip.style.top = 'auto';
      tip.style.bottom = `${high - r.top + 6}px`;
    } else {
      tip.style.bottom = 'auto';
      tip.style.top = `${r.bottom + 6}px`;
    }
    tip.style.maxBlockSize = `${Math.min(Math.max(above, below), 544)}px`;
  }

  protected close(): void {
    const tip = this.tip()?.nativeElement;
    if (this.open() && tip?.matches(':popover-open')) tip.hidePopover();
  }
}
