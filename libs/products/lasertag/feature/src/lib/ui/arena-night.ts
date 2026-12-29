import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * A game seen from above, at night: walls, two teams, and one shot that
 * lands. It says what this is before a word is read. Decorative, drawn with
 * a few lines instead of a photo, and it moves once (ADR-0074).
 */
@Component({
  selector: 'lt-arena-night',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg
      viewBox="0 0 360 200"
      preserveAspectRatio="xMidYMin slice"
      aria-hidden="true"
      focusable="false"
    >
      <path
        class="wall"
        d="M46 40h52M46 40v38M150 24v44M118 118h50M118 118v34M210 96h46M256 96V60M300 132v40M300 132h-34M64 160h30"
      />
      <path class="beam" d="M92 104 238 34" />
      <circle class="ring" cx="238" cy="34" r="17" />
      <g class="red">
        <circle cx="92" cy="104" r="6" />
        <circle cx="190" cy="168" r="6" />
        <circle cx="28" cy="142" r="6" />
      </g>
      <g class="blue">
        <circle cx="238" cy="34" r="6" />
        <circle cx="330" cy="104" r="6" />
        <circle cx="276" cy="172" r="6" />
      </g>
    </svg>
  `,
  styles: `
    :host {
      display: block;
    }

    svg {
      display: block;
      inline-size: 100%;
      block-size: 100%;
    }

    .wall {
      fill: none;
      stroke: var(--color-stage-muted);
      stroke-width: 5;
      stroke-linecap: round;
      stroke-linejoin: round;
      opacity: 0.45;
    }

    .beam {
      fill: none;
      stroke: var(--color-accent-default);
      stroke-width: 3;
      stroke-linecap: round;
      transform-origin: 92px 104px;
    }

    .ring {
      fill: none;
      stroke: var(--color-accent-default);
      stroke-width: 2;
      transform-origin: 238px 34px;
    }

    .red {
      fill: var(--color-data-1);
    }

    .blue {
      fill: var(--color-data-4);
    }

    @media (prefers-reduced-motion: no-preference) {
      .beam {
        animation: shoot 260ms var(--motion-easing-enter) 900ms both;
      }

      .ring {
        animation: land 520ms var(--motion-easing-enter) 1100ms both;
      }
    }

    @keyframes shoot {
      from {
        opacity: 0;
        transform: scale(0);
      }

      to {
        opacity: 1;
        transform: none;
      }
    }

    @keyframes land {
      from {
        opacity: 0;
        transform: scale(0.3);
      }

      to {
        opacity: 1;
        transform: none;
      }
    }
  `,
})
export class ArenaNight {}
