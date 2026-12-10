import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * The app's own mark: a zip line from the tower to a palm under the
 * Gabès sun. Drawn for this app (the venue's logo isn't ours to publish
 * in a public repo; a private brand pack can replace it). Decorative: the
 * name next to it says what it is.
 */
@Component({
  selector: 'ga-mark',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <circle class="sun" cx="30" cy="17" r="11" />
      <path class="line" d="M7 12 L41 28" />
      <path class="tower" d="M7 44 V9 M3.5 9 h7 M4 44 h6" />
      <path class="rider" d="M23 19.5 v5" />
      <circle class="rider-head" cx="23" cy="27" r="2.4" />
      <path
        class="palm"
        d="M41 44 C41.5 38 41.8 33 41 28
           M41 28 c-4-3-8-2.5-10 0.5
           M41 28 c4-3.5 8-3 10 0
           M41 28 c-2-4.5-6-6-9-5
           M41 28 c2.5-4.5 6.5-5.5 9-4"
      />
      <path class="ground" d="M2 44 H46" />
    </svg>
  `,
  styles: `
    :host {
      display: inline-flex;
      inline-size: var(--space-8);
      block-size: var(--space-8);
    }

    svg {
      inline-size: 100%;
      block-size: 100%;
    }

    .sun {
      fill: var(--color-amber-500);
    }

    .line,
    .tower,
    .rider,
    .palm,
    .ground {
      fill: none;
      stroke: currentcolor;
      stroke-linecap: round;
      stroke-linejoin: round;
      stroke-width: 2.2;
    }

    .line {
      stroke-width: 1.4;
    }

    .rider-head {
      fill: currentcolor;
    }
  `,
})
export class GabesMark {}
