import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import { BuildI18n } from '../build-i18n';

export type MeasureTool =
  | 'level'
  | 'lean'
  | 'height'
  | 'phone-height'
  | 'compass'
  | 'sighting'
  | 'ar'
  | 'gps'
  | 'tension';

/**
 * How to hold the phone for each measuring tool (ADR-0037): a drawing and
 * three or four short steps, folded under the tool so it's there the first
 * time and out of the way after. The drawings use the text colour and the
 * accent only, so they work in both themes and in every language.
 */
@Component({
  selector: 'ga-measure-howto',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let h = i18n.t().measure.howto;
    <details class="howto" [open]="open()">
      <summary>{{ h.title }}</summary>
      <div class="body">
        <svg
          viewBox="0 0 200 120"
          role="img"
          [attr.aria-label]="h.alt[tool()]"
          [attr.data-tool]="tool()"
        >
          @switch (tool()) {
            @case ('level') {
              <!-- On its back, the bump tilts it; face down, it lies flat. -->
              <path class="ground" d="M10 62h80M110 62h80" />
              <rect
                class="phone"
                x="22"
                y="50"
                width="56"
                height="8"
                rx="3"
                transform="rotate(-4 50 58)"
              />
              <rect class="bump" x="62" y="56" width="10" height="5" rx="1" />
              <text x="50" y="80">✗</text>
              <rect class="phone" x="122" y="54" width="56" height="8" rx="3" />
              <path class="screen" d="M124 62h52" />
              <text x="150" y="80">✓</text>
              <path class="arrow" d="M70 98q30 16 60 0" />
              <path class="arrow" d="M124 92l6 6-8 3" />
            }
            @case ('lean') {
              <path class="ground" d="M20 110h160" />
              <path class="trunk" d="M92 110 120 10M106 110 134 10" />
              <path class="dash" d="M99 110V20" />
              <path class="arc" d="M99 70a40 40 0 0 1 11-1" />
              <rect
                class="phone"
                x="116"
                y="44"
                width="10"
                height="40"
                rx="3"
                transform="rotate(15.6 121 64)"
              />
            }
            @case ('height') {
              <path class="ground" d="M10 110h180" />
              <path class="trunk" d="M160 110V12M168 110V12" />
              <path
                class="crown"
                d="M164 12c-12-6-24-4-30 4M164 12c10-8 22-6 28 2"
              />
              <circle class="head" cx="34" cy="40" r="7" />
              <path
                class="body"
                d="M34 47v35M34 82l-8 28M34 82l8 28M34 58l12 4"
              />
              <rect
                class="phone"
                x="44"
                y="54"
                width="5"
                height="12"
                rx="1.5"
              />
              <path class="sight" d="M48 58 164 14M48 62l116 46" />
              <path class="tape" d="M34 113h130" />
              <text x="100" y="108">d</text>
            }
            @case ('phone-height') {
              <path class="ground" d="M20 108h160" />
              <ellipse class="ring" cx="80" cy="108" rx="14" ry="3.5" />
              <rect
                class="phone"
                x="114"
                y="22"
                width="18"
                height="30"
                rx="3"
              />
              <path class="sight" d="M118 46 84 106" />
              <path class="dim" d="M150 30v76M145 30h10M145 106h10" />
              <text x="164" y="72">h</text>
            }
            @case ('compass') {
              <rect class="phone" x="76" y="20" width="48" height="84" rx="7" />
              <path class="needle" d="M100 34l7 28h-14z" />
              <path class="dash" d="M100 62v30" />
              <text x="100" y="16">N</text>
              <path class="arc" d="M100 92a30 30 0 0 0 26-15" />
            }
            @case ('sighting') {
              <path class="ground" d="M10 108h180" />
              <rect class="phone" x="20" y="44" width="16" height="28" rx="3" />
              <path class="sight" d="M36 58 160 104" />
              <path class="trunk" d="M156 108V30M164 108V30" />
              <path class="cross" d="M154 104h12M160 98v12" />
            }
            @case ('ar') {
              <path class="ground" d="M10 100l40-30h140l-40 30z" />
              <circle class="dot" cx="60" cy="88" r="3.5" />
              <circle class="dot" cx="140" cy="80" r="3.5" />
              <path class="tape" d="M60 88 140 80" />
              <rect class="phone" x="88" y="14" width="22" height="36" rx="4" />
              <path class="sight" d="M99 50 140 80" />
            }
            @case ('tension') {
              <path
                class="trunk"
                d="M14 110V20M22 110V20M178 110V20M186 110V20"
              />
              <path class="tape" d="M22 40q78 14 156 0" />
              <path class="sight" d="M22 40q78 30 156 0" />
              <path class="arrow" d="M100 50v14M95 59l5 5 5-5" />
              <rect class="phone" x="92" y="28" width="16" height="10" rx="2" />
              <path class="ground" d="M6 110h188" />
              <text x="100" y="96">f</text>
            }
            @case ('gps') {
              <path class="ground" d="M10 108h180" />
              <path class="pin" d="M50 70c-10-14-10-28 0-30 10 2 10 16 0 30z" />
              <path
                class="pin"
                d="M150 70c-10-14-10-28 0-30 10 2 10 16 0 30z"
              />
              <path class="dash" d="M50 74h100" />
              <text x="100" y="92">±</text>
            }
          }
        </svg>
        <ol>
          @for (step of h.steps[tool()]; track $index) {
            <li>{{ step }}</li>
          }
        </ol>
      </div>
    </details>
  `,
  styles: `
    .howto {
      margin-block: var(--space-2) var(--space-3);
      padding: var(--space-2) var(--space-3);
      border: 1px solid var(--color-border-default);
      border-radius: var(--radius-md);
      background: var(--color-bg-surface);
    }
    summary {
      cursor: pointer;
      font-weight: var(--font-weight-semibold);
    }
    .body {
      display: grid;
      gap: var(--space-3);
      align-items: center;
      margin-block-start: var(--space-2);
    }
    @media (min-width: 40rem) {
      .body {
        grid-template-columns: minmax(10rem, 16rem) 1fr;
      }
    }
    svg {
      inline-size: 100%;
      max-inline-size: 18rem;
      block-size: auto;
      justify-self: center;
    }
    ol {
      margin: 0;
      padding-inline-start: var(--space-4);
      display: grid;
      gap: var(--space-1);
    }
    path,
    rect,
    circle,
    ellipse {
      fill: none;
      stroke: var(--color-text-default);
      stroke-width: 2;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    .phone {
      fill: var(--color-accent-subtle);
      stroke: var(--color-accent-default);
    }
    .bump,
    .needle,
    .dot {
      fill: var(--color-accent-default);
      stroke: var(--color-accent-default);
    }
    .screen {
      stroke: var(--color-accent-default);
      stroke-width: 3;
    }
    .sight,
    .dash {
      stroke: var(--color-text-muted);
      stroke-dasharray: 4 4;
    }
    .tape,
    .dim,
    .arc,
    .arrow,
    .cross,
    .ring {
      stroke: var(--color-accent-default);
    }
    .ground {
      stroke: var(--color-text-muted);
    }
    .pin {
      fill: var(--color-accent-subtle);
      stroke: var(--color-accent-default);
    }
    text {
      fill: var(--color-text-default);
      font-size: 12px;
      font-weight: 600;
      text-anchor: middle;
    }
  `,
})
export class MeasureHowto {
  readonly tool = input.required<MeasureTool>();
  /** Opened by default (the first time a tool is used). */
  readonly startOpen = input(true);

  protected readonly i18n = inject(BuildI18n);
  protected readonly open = computed(() => this.startOpen());
}
