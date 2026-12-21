import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  signal,
} from '@angular/core';
import { type Lang, timeLeft } from '@ah/products/gabes/domain/site';
import { UI } from '../i18n/ui-copy';

/**
 * A countdown to a moment (ADR-0043): days, hours, minutes, seconds, in
 * the visitor's language. It ticks only in the browser, after the page is
 * up: the prerendered HTML has the date beside it instead, so nothing
 * jumps and no stale number is cached in the page. Screen readers get
 * one sentence, not a number changing every second.
 */
@Component({
  selector: 'gs-countdown',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (left(); as l) {
      @if (l.total > 0) {
        <span class="cd" [class.compact]="compact()" role="timer">
          <span class="sr-only">{{ sentence() }}</span>
          @for (part of parts(); track $index) {
            <span class="part" aria-hidden="true">
              <b>{{ part.n }}</b
              ><small>{{ part.unit }}</small>
            </span>
          }
        </span>
      } @else if (done()) {
        <span class="cd-done">{{ done() }}</span>
      }
    }
  `,
  styles: `
    :host {
      display: inline-block;
    }
    .cd {
      display: inline-flex;
      gap: 0.4rem;
      direction: ltr;
      font-variant-numeric: tabular-nums;
    }
    .part {
      display: inline-grid;
      justify-items: center;
      min-inline-size: 3.1rem;
      padding: 0.35rem 0.45rem;
      border-radius: var(--gs-radius-sm);
      background: rgb(255 255 255 / 16%);
      box-shadow: inset 0 0 0 1px rgb(255 255 255 / 22%);
    }
    .part b {
      font-size: 1.55rem;
      line-height: 1.1;
    }
    .part small {
      font-size: 0.72rem;
      opacity: 0.85;
    }
    /* Inline in a sentence: it follows the text, days first in Arabic too. */
    .compact {
      gap: 0.25rem;
      direction: inherit;
    }
    .compact .part {
      display: inline-flex;
      align-items: baseline;
      gap: 0.1rem;
      min-inline-size: 0;
      padding: 0.05rem 0.3rem;
      background: transparent;
      box-shadow: none;
    }
    .compact .part b {
      font-size: 1em;
    }
    .compact .part small {
      font-size: 0.8em;
    }
    .cd-done {
      font-weight: 700;
    }
  `,
})
export class Countdown {
  /** The moment, in ms since 1970. */
  readonly target = input.required<number>();
  readonly lang = input.required<Lang>();
  /** One line, for the banner. */
  readonly compact = input(false);
  /** What it says once the moment has come; nothing when empty. */
  readonly done = input('');

  private readonly now = signal<number | null>(null);

  protected readonly left = computed(() => {
    const now = this.now();
    return now === null ? null : timeLeft(this.target(), now);
  });

  protected readonly parts = computed(() => {
    const l = this.left();
    if (!l) return [];
    const [d, h, m, s] = UI[this.lang()].countdown.units;
    const all = [
      { n: l.days, unit: d },
      { n: l.hours, unit: h },
      { n: l.minutes, unit: m },
      { n: l.seconds, unit: s },
    ];
    // Far off, the seconds are noise; the days lead while there are some.
    const from = l.days > 0 ? 0 : l.hours > 0 ? 1 : 2;
    const to = this.compact() && l.days > 0 ? 3 : 4;
    return all
      .slice(from, to)
      .map((p) => ({ ...p, n: from === 0 && p === all[0] ? p.n : pad(p.n) }));
  });

  /** For screen readers: changes once a minute, read when focused. */
  protected readonly sentence = computed(() => {
    const l = this.left();
    return l ? UI[this.lang()].countdown.label(l.days, l.hours, l.minutes) : '';
  });

  constructor() {
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      this.now.set(Date.now());
      const timer = setInterval(() => this.now.set(Date.now()), 1000);
      destroy.onDestroy(() => clearInterval(timer));
    });
  }
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}
