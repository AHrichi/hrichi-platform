import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import type { GearSketch } from '@ah/products/gabes/domain/howto';

/**
 * A part of a drawing: an outline (`line`), the body or rope it sits on
 * (`ghost`), the part that tells it apart (`accent`), a soft fill
 * (`fill`), or a short label (`text`, with its position).
 */
interface Part {
  readonly k: 'line' | 'ghost' | 'accent' | 'fill' | 'text';
  readonly d: string;
  readonly x?: number;
  readonly y?: number;
}

const line = (d: string): Part => ({ k: 'line', d });
const ghost = (d: string): Part => ({ k: 'ghost', d });
const accent = (d: string): Part => ({ k: 'accent', d });
const fill = (d: string): Part => ({ k: 'fill', d });
const text = (d: string, x: number, y: number): Part => ({
  k: 'text',
  d,
  x,
  y,
});
const circle = (cx: number, cy: number, r: number): string =>
  `M${cx - r} ${cy} a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 ${-2 * r} 0`;

// A carabiner's outline, then the gate on its right side.
const D =
  'M22 10 C22 6 26 6 30 6 L38 6 C48 6 52 14 52 24 L52 40 C52 52 44 58 34 58 L28 58 C24 58 22 56 22 52 Z';
const D_GATE = 'M52 20 L52 44';
const SLEEVE = 'M48 38 L56 38 L56 50 L48 50 Z';

// A person seen from the front, under the harnesses.
const BODY = [
  ghost(circle(32, 8, 5)),
  ghost('M24 16 C24 14 40 14 40 16 L42 36 L22 36 Z'),
  ghost('M23 36 L22 60 M31 38 L30 60 M33 38 L34 60 M41 36 L42 60'),
  ghost('M24 18 L16 34 M40 18 L48 34'),
];
const SIT = [
  accent('M22 31 L42 31'),
  line('M22 41 C24 45 30 45 31 41 M33 41 C34 45 40 45 42 41'),
  line('M32 31 L32 41'),
];

const VERTICAL_ROPE = ghost('M30 2 L30 62');
const LINK = (x: number, y: number): string =>
  `M${x} ${y - 6} C${x} ${y - 9} ${x + 8} ${y - 9} ${x + 8} ${y - 6} L${x + 8} ${y + 6} C${x + 8} ${y + 9} ${x} ${y + 9} ${x} ${y + 6} Z`;

const SKETCHES: Readonly<Record<GearSketch, readonly Part[]>> = {
  'harness-sit': [...BODY, ...SIT],
  'harness-full': [
    ...BODY,
    ...SIT,
    accent('M26 15 L29 31 M38 15 L35 31'),
    line('M28 23 L36 23'),
  ],
  'harness-chest': [
    ...BODY,
    accent('M26 15 L28 29 M38 15 L36 29'),
    line('M25 27 L39 27'),
  ],
  'carabiner-d': [line(D), accent(D_GATE)],
  'carabiner-offset': [
    line(
      'M24 8 C24 6 26 5 29 5 L33 5 C40 5 44 10 46 18 L52 40 C54 52 46 59 36 59 L30 59 C25 59 23 56 23 52 Z',
    ),
    accent('M45 15 L51 39'),
  ],
  'carabiner-oval': [
    line(
      'M32 6 C44 6 48 14 48 22 L48 42 C48 52 42 58 32 58 C22 58 16 52 16 42 L16 22 C16 12 22 6 32 6 Z',
    ),
    accent('M48 20 L48 44'),
  ],
  'carabiner-hms': [
    line(
      'M30 6 C38 6 42 10 44 16 L52 38 C56 50 46 60 34 60 C22 60 14 52 16 40 L22 14 C23 9 26 6 30 6 Z',
    ),
    accent('M44 16 L51 38'),
    text('H', 30, 42),
  ],
  'gate-plain': [line(D), accent(D_GATE)],
  'gate-screw': [
    line(D),
    line(D_GATE),
    fill(SLEEVE),
    accent(`${SLEEVE} M48 42 L56 41 M48 46 L56 45`),
  ],
  'gate-auto': [
    line(D),
    line(D_GATE),
    fill(SLEEVE),
    accent(SLEEVE),
    accent('M59 36 C63 40 63 46 59 50 M59 50 L56 47 M59 50 L61 46'),
  ],
  'quick-link': [
    line(
      'M32 6 C40 6 44 12 44 20 L44 44 C44 52 40 58 32 58 C24 58 20 52 20 44 L20 20 C20 12 24 6 32 6 Z',
    ),
    fill('M40 24 L48 24 L48 38 L40 38 Z'),
    accent('M40 24 L48 24 L48 38 L40 38 Z M40 28 L48 28 M40 34 L48 34'),
  ],
  'snap-hook': [
    line(circle(32, 52, 6)),
    line('M26 47 L26 16 C26 10 30 8 34 8 C40 8 42 12 42 18 L42 28'),
    accent('M42 28 L30 20'),
    text('?', 48, 46),
  ],
  'rope-dynamic': [
    line('M6 20 C12 12 18 28 24 20 S36 12 42 20 S54 28 58 20'),
    accent('M10 38 L54 38 M48 34 L54 38 L48 42 M16 34 L10 38 L16 42'),
    text('EN 892', 32, 56),
  ],
  'rope-static': [
    line('M6 17 L58 17 M6 23 L58 23'),
    accent('M26 38 L38 38 M34 34 L38 38 L34 42'),
    text('EN 1891', 32, 56),
  ],
  cord: [
    line(circle(32, 26, 14)),
    line(circle(32, 26, 9)),
    accent(circle(32, 26, 4)),
    text('4–8 mm', 32, 56),
  ],
  'lanyard-plain': [
    ghost(circle(12, 32, 5)),
    line('M17 32 L44 32'),
    line(LINK(46, 32)),
  ],
  'lanyard-absorber': [
    ghost(circle(10, 32, 5)),
    line('M15 32 L24 32 M38 32 L46 32'),
    fill('M24 25 L38 25 L38 39 L24 39 Z'),
    accent('M24 25 L38 25 L38 39 L24 39 Z M27 29 L35 35 M27 35 L35 29'),
    line(LINK(48, 32)),
  ],
  'lanyard-smart': [
    ghost(circle(10, 32, 5)),
    line('M15 31 L40 17 M15 33 L40 47'),
    line(LINK(42, 17)),
    line(LINK(42, 47)),
    accent('M54 17 L58 17 L58 47 L54 47'),
  ],
  'device-tube': [
    line('M22 18 L42 18 L45 44 L19 44 Z'),
    accent('M27 23 L28 38 M37 23 L36 38'),
    ghost('M28 2 L28 18 M36 2 L36 18 M28 44 C28 54 36 54 36 44'),
  ],
  'device-autobrake': [
    line(
      'M20 10 L42 10 C46 10 48 14 48 18 L48 46 C48 50 44 54 40 54 L22 54 C18 54 16 50 16 46 L16 18 C16 14 18 10 20 10 Z',
    ),
    line(circle(30, 30, 7)),
    accent('M44 22 L59 12'),
    ghost('M26 2 L26 10 M34 54 L34 62'),
  ],
  'device-eight': [
    line(circle(32, 22, 13)),
    accent(circle(32, 48, 7)),
    ghost('M28 2 L28 22'),
  ],
  ascender: [
    VERTICAL_ROPE,
    line('M24 8 L40 8 C42 8 42 10 42 12 L42 30 L24 30 Z'),
    accent('M33 14 L38 12 M33 19 L38 17 M33 24 L38 22'),
    line('M42 28 C50 34 50 54 42 58 L34 58'),
  ],
  'fall-arrester': [
    VERTICAL_ROPE,
    line('M22 18 L38 18 L40 42 L20 42 Z'),
    accent('M30 15 L30 5 M26 9 L30 5 L34 9'),
    line('M40 28 C48 28 48 38 40 38'),
  ],
  prusik: [
    ghost('M32 2 L32 62'),
    accent(
      'M24 18 C28 16 36 20 40 18 M24 24 C28 22 36 26 40 24 M24 30 C28 28 36 32 40 30',
    ),
    line('M32 34 C26 42 26 52 32 58 C38 52 38 42 32 34'),
  ],
  'helmet-climb': [
    line('M12 38 C12 20 22 12 32 12 C42 12 52 20 52 38 Z'),
    ghost('M24 20 L26 24 M32 16 L32 21 M40 20 L38 24'),
    accent('M16 38 C18 54 46 54 48 38'),
  ],
  'helmet-site': [
    line(
      'M14 40 C14 22 22 14 32 14 C42 14 50 22 50 40 M8 40 L58 40 M32 14 L32 40',
    ),
    ghost('M18 40 C20 48 44 48 46 40'),
    text('EN 397', 32, 58),
  ],
  'helmet-bike': [
    line('M6 38 C10 22 26 14 40 16 C50 18 58 26 58 36 Z'),
    accent('M18 30 L26 24 M28 28 L36 22 M38 28 L46 24'),
    text('EN 1078', 32, 56),
  ],
  'sling-nylon': [
    fill('M16 14 C4 32 16 52 32 52 C48 52 60 32 48 14 C42 8 22 8 16 14 Z'),
    line('M16 14 C4 32 16 52 32 52 C48 52 60 32 48 14 C42 8 22 8 16 14 Z'),
    line('M21 19 C13 32 21 46 32 46 C43 46 51 32 43 19 C39 15 25 15 21 19 Z'),
    accent('M27 49 L37 49'),
  ],
  'sling-dyneema': [
    line('M18 16 C8 32 18 50 32 50 C46 50 56 32 46 16 C40 10 24 10 18 16 Z'),
    accent('M27 50 L37 50'),
  ],
  'sling-cord': [
    line(
      'M18 16 C8 32 18 46 28 48 M36 48 C46 46 56 32 46 16 C40 10 24 10 18 16',
    ),
    fill('M27 44 L37 44 L37 54 L27 54 Z'),
    accent('M27 44 L37 44 L37 54 L27 54 Z'),
  ],
  'strength-marks': [
    line(
      'M10 10 C10 6 13 6 16 6 L20 6 C27 6 30 12 30 20 L30 44 C30 54 25 58 19 58 L16 58 C12 58 10 56 10 52 Z',
    ),
    accent('M14 14 L14 50 M11 17 L14 14 L17 17 M11 47 L14 50 L17 47'),
    text('↕ 25', 48, 20),
    text('↔ 7', 48, 36),
    text('◌ 8', 48, 52),
  ],
  'strength-work': [
    fill('M20 30 L44 30 L48 56 L16 56 Z'),
    line('M20 30 L44 30 L48 56 L16 56 Z M26 30 C26 18 38 18 38 30'),
    accent('M8 12 L56 12'),
    text('kg', 32, 48),
  ],
  'strength-scale': [
    text('1 kN', 32, 18),
    text('≈', 32, 34),
    fill('M20 40 L44 40 L46 58 L18 58 Z'),
    line('M20 40 L44 40 L46 58 L18 58 Z'),
    text('100', 32, 54),
  ],
};

/** A small line drawing of a piece of gear, to tell look-alikes apart. */
@Component({
  selector: 'ga-gear-sketch',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg
      viewBox="0 0 64 64"
      [attr.role]="label() ? 'img' : null"
      [attr.aria-label]="label() || null"
      [attr.aria-hidden]="label() ? null : 'true'"
    >
      @for (p of parts(); track $index) {
        @if (p.k === 'text') {
          <text [attr.x]="p.x" [attr.y]="p.y">{{ p.d }}</text>
        } @else {
          <path [attr.d]="p.d" [attr.class]="p.k" />
        }
      }
    </svg>
  `,
  styles: `
    :host {
      display: block;
      color: var(--color-text-default);
    }
    svg {
      display: block;
      inline-size: 100%;
      block-size: auto;
      overflow: visible;
    }
    path {
      fill: none;
      stroke: currentColor;
      stroke-width: 2.5px;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    .ghost {
      stroke: var(--color-text-muted);
      stroke-width: 1.25px;
      opacity: 0.7;
      stroke-dasharray: 3 3;
    }
    .accent {
      stroke: var(--color-accent-default);
      stroke-width: 3.5px;
    }
    .fill {
      fill: var(--color-accent-subtle);
      stroke: none;
    }
    text {
      fill: currentColor;
      font-size: 9px;
      font-weight: var(--font-weight-semibold);
      text-anchor: middle;
      direction: ltr;
      unicode-bidi: plaintext;
    }
  `,
})
export class GearSketchView {
  readonly sketch = input.required<GearSketch>();
  /** What it shows; empty when the text beside it already says so. */
  readonly label = input('');
  protected readonly parts = computed(() => SKETCHES[this.sketch()]);
}
