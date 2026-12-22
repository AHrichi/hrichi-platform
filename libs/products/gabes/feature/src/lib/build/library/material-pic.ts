import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  signal,
} from '@angular/core';
import type { ItemShape, MaterialCategory } from '@ah/products/gabes/domain';
import { photoFor, photoUrl } from './material-photos';

/**
 * A drawing of a library item (ADR-0037): what it looks like, for finding
 * it on the shelf and on site. Drawn here rather than photographed, so it
 * works offline, needs no licence and reads the same in every language. An
 * item the owner adds gets its shape's drawing; their own photo, when
 * there is one, is shown before it.
 *
 * Each drawing is a list of [style, path] on a 120 × 80 grid:
 *   s  outline        f  part (light fill)   m  metal (grey fill)
 *   k  dark fill      a  accent line         t  thin line
 */
type Style = 's' | 'f' | 'm' | 'k' | 'a' | 't';
type Drawing = readonly (readonly [Style, string])[];

/** A circle as a path. */
const c = (x: number, y: number, r: number) =>
  `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
/** An ellipse as a path. */
const e = (x: number, y: number, rx: number, ry: number) =>
  `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0`;
/** Evenly spaced short lines: threads, grain, ribs. */
const ticks = (
  x0: number,
  x1: number,
  step: number,
  y0: number,
  y1: number,
  lean = 0,
) => {
  let d = '';
  for (let x = x0; x <= x1; x += step) d += `M${x} ${y0}L${x + lean} ${y1}`;
  return d;
};
/** A hexagon (a nut or a bolt head) seen from the side. */
const hexSide = (x: number, y: number, w: number, h: number) =>
  `M${x} ${y}h${w}v${h}h${-w}zM${x} ${y + h / 3}h${w}M${x} ${y + (2 * h) / 3}h${w}`;

/** A wire rope's cross-section: six strands round a core. */
function ropeSection(x: number, y: number, r: number, fine: boolean): Drawing {
  const out: [Style, string][] = [['m', c(x, y, r)]];
  const sr = r * 0.32;
  out.push(['k', c(x, y, sr * 0.9)]);
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3;
    const sx = x + Math.cos(a) * r * 0.62;
    const sy = y + Math.sin(a) * r * 0.62;
    out.push(['f', c(sx, sy, sr)]);
    if (fine) out.push(['t', c(sx, sy, sr * 0.45)]);
  }
  return out;
}

const DRAWINGS: Readonly<Record<string, Drawing>> = {
  'lib-wire-rope-6x19': [
    ...ropeSection(24, 40, 16, false),
    ['m', 'M48 30h66v20H48z'],
    ['t', ticks(50, 110, 6, 30, 50, 6)],
  ],
  'lib-wire-rope-6x36': [
    ...ropeSection(24, 40, 16, true),
    ['m', 'M48 30h66v20H48z'],
    ['t', ticks(50, 112, 4, 30, 50, 5)],
  ],
  'lib-static-rope': [
    ['f', e(52, 42, 36, 24)],
    ['s', e(52, 42, 28, 18)],
    ['s', e(52, 42, 20, 12)],
    ['a', e(52, 42, 12, 6)],
    ['s', 'M86 48q16 6 26 22'],
    ['s', 'M80 54q14 8 22 20'],
  ],
  'lib-wire-rope-clip': [
    ['m', 'M38 60V30a22 22 0 0 1 44 0v30h-8V30a14 14 0 0 0-28 0v30z'],
    ['f', 'M30 50h60v12H30z'],
    ['k', hexSide(34, 62, 10, 10)],
    ['k', hexSide(76, 62, 10, 10)],
    ['a', 'M6 44h108'],
  ],
  'lib-thimble': [
    ['m', 'M60 8C34 30 30 50 40 64a24 24 0 0 0 40 0c10-14 6-34-20-56z'],
    ['f', 'M60 22c-14 14-16 28-10 36a12 12 0 0 0 20 0c6-8 4-22-10-36z'],
    ['a', 'M60 8C34 30 30 50 40 64'],
  ],
  'lib-ferrule': [
    ['m', 'M34 28h52a12 12 0 0 1 0 24H34a12 12 0 0 1 0-24z'],
    ['t', 'M34 40h52'],
    ['a', 'M4 34h30M4 46h30M86 34h30'],
    ['a', 'M86 46q20 0 24 18'],
  ],
  'lib-bow-shackle': [
    ['m', 'M36 52V36a24 26 0 0 1 48 0v16h-8V36a16 18 0 0 0-32 0v16z'],
    ['m', 'M28 52h64v8H28z'],
    ['k', c(28, 56, 6)],
    ['k', hexSide(92, 50, 8, 12)],
  ],
  'lib-turnbuckle': [
    ['f', 'M38 30h44v20H38z'],
    ['s', 'M38 34h44M38 46h44'],
    ['m', 'M16 38h22v4H16zM82 38h22v4H82z'],
    ['m', c(12, 40, 8)],
    ['f', c(12, 40, 4)],
    ['m', c(108, 40, 8)],
    ['f', c(108, 40, 4)],
  ],
  'lib-eye-bolt': [
    ['m', c(34, 40, 18)],
    ['f', c(34, 40, 10)],
    ['m', 'M52 36h60v8H52z'],
    ['t', ticks(72, 110, 4, 36, 44, 2)],
    ['k', hexSide(58, 32, 8, 16)],
  ],
  'lib-connector-en362': [
    [
      'm',
      'M40 12h40a16 16 0 0 1 16 16v24a16 16 0 0 1-16 16H40a16 16 0 0 1-16-16V28a16 16 0 0 1 16-16z',
    ],
    [
      'f',
      'M42 20h36a10 10 0 0 1 10 10v20a10 10 0 0 1-10 10H42a10 10 0 0 1-10-10V30a10 10 0 0 1 10-10z',
    ],
    ['a', 'M24 30l-6 22'],
    ['k', 'M16 50h10v8H16z'],
  ],
  'lib-trolley': [
    ['a', 'M2 22h116'],
    ['m', c(42, 22, 10)],
    ['m', c(78, 22, 10)],
    ['f', 'M30 26h60l-14 26H44z'],
    ['k', c(42, 22, 3)],
    ['k', c(78, 22, 3)],
    ['m', c(60, 62, 8)],
    ['f', c(60, 62, 4)],
  ],
  'lib-plank': [
    ['f', 'M10 50l24-16h76l-24 16z'],
    ['f', 'M10 50h76v8H10z'],
    ['f', 'M86 50l24-16v8l-24 16z'],
    ['t', 'M30 40q24-4 60 0M22 46q30-4 64 0'],
  ],
  'lib-beam': [
    ['f', 'M14 34l18-14h78l-18 14z'],
    ['f', 'M14 34h78v26H14z'],
    ['f', 'M92 34l18-14v26l-18 14z'],
    ['t', 'M20 42q30-4 66 0M20 52q34-4 66 0'],
  ],
  'lib-round-pole': [
    ['f', 'M18 30h84v20H18z'],
    ['f', e(18, 40, 5, 10)],
    ['f', e(102, 40, 5, 10)],
    ['t', e(102, 40, 2.5, 5)],
    ['t', 'M28 36q30-3 66 0M28 44q34 3 66 0'],
  ],
  'lib-protection-batten': [
    ['k', c(60, 40, 16)],
    ['f', 'M54 14h12v8H54zM54 58h12v8H54zM34 34h8v12h-8zM78 34h8v12h-8z'],
    [
      'f',
      'M38 20l8-6 6 8-8 6zM74 22l8-8 6 6-8 8zM38 60l6-8 8 6-6 8zM74 58l8-6 6 8-8 6z',
    ],
    ['a', c(60, 40, 27)],
  ],
  'lib-hex-bolt': [
    ['m', hexSide(14, 26, 16, 28)],
    ['m', 'M30 34h72v12H30z'],
    ['t', ticks(60, 100, 4, 34, 46, 3)],
    ['k', hexSide(80, 28, 10, 24)],
  ],
  'lib-threaded-rod': [
    ['m', 'M8 34h104v12H8z'],
    ['t', ticks(10, 108, 4, 34, 46, 3)],
  ],
  'lib-coach-screw': [
    ['m', hexSide(12, 28, 14, 24)],
    ['m', 'M26 34h60l22 6-22 6H26z'],
    ['t', ticks(50, 98, 6, 34, 46, 4)],
  ],
  'lib-deck-screw': [
    ['m', 'M14 26l10 10v8l-10 10z'],
    ['m', 'M24 36h66l22 4-22 4H24z'],
    ['t', ticks(40, 96, 5, 36, 44, 3)],
    ['k', 'M16 37h4v6h-4z'],
  ],
  'lib-chemical-anchor': [
    ['f', 'M8 28h52v24H8z'],
    ['s', 'M8 34h52'],
    ['f', 'M60 32h10l14 6v4l-14 6H60z'],
    ['a', 'M84 40h8'],
    ['m', 'M8 66h104v6H8z'],
    ['t', ticks(10, 110, 4, 66, 72, 2)],
  ],
  'lib-ground-anchor': [
    ['t', 'M2 30h116'],
    ['m', c(60, 16, 9)],
    ['f', c(60, 16, 4)],
    ['m', 'M56 24h8v38l-4 10-4-10z'],
    ['f', 'M42 44h36l-6 8H48z'],
    ['t', 'M10 34l6 4M30 36l4 6M90 34l6 6M104 36l6 4'],
  ],
  'lib-steel-plate': [
    ['m', 'M14 52l26-24h70l-26 24z'],
    ['m', 'M14 52h70v6H14z'],
    ['m', 'M84 52l26-24v6l-26 24z'],
    ['k', e(40, 36, 4, 2.5)],
    ['k', e(84, 36, 4, 2.5)],
    ['k', e(32, 46, 4, 2.5)],
    ['k', e(76, 46, 4, 2.5)],
  ],
  'lib-hollow-section': [
    ['m', 'M20 32l16-12h76l-16 12z'],
    ['m', 'M96 32l16-12v34l-16 12z'],
    ['m', 'M20 32h76v34H20z'],
    ['f', 'M24 36h68v26H24z'],
  ],
  'lib-rebar': [
    ['m', 'M6 34h108v12H6z'],
    ['k', 'M6 40h108'],
    ['t', ticks(10, 108, 7, 34, 46, 5)],
  ],
  'lib-electrode-7018': [
    ['f', 'M10 34h86v12H10z'],
    ['m', 'M96 37h18v6H96z'],
    ['k', 'M10 34l-4 6 4 6z'],
    ['t', 'M20 40h60'],
  ],
  'lib-electrode-6013': [
    ['f', 'M10 34h86v12H10z'],
    ['m', 'M96 37h18v6H96z'],
    ['k', 'M10 34l-4 6 4 6z'],
    ['t', 'M20 37h60M20 43h60'],
  ],
  'lib-cutting-disc': [
    ['m', c(60, 40, 32)],
    ['f', c(60, 40, 14)],
    ['k', c(60, 40, 5)],
    ['t', c(60, 40, 26)],
  ],
  'lib-cement': [
    ['f', 'M28 14h64l6 8v44l-6 8H28l-6-8V22z'],
    ['s', 'M22 22h76M22 66h76'],
    ['a', 'M40 36h40M40 44h40M40 52h24'],
  ],
  'lib-harness': [
    ['s', 'M44 8v28M76 8v28'],
    ['f', 'M38 34h44v8H38z'],
    ['k', c(60, 20, 5)],
    ['s', 'M44 36l-4 16M76 36l4 16'],
    ['f', 'M34 52h52v8H34z'],
    ['f', e(46, 68, 12, 6)],
    ['f', e(74, 68, 12, 6)],
    ['m', c(60, 56, 4)],
  ],
  'lib-lanyard': [
    ['f', 'M10 30h20v20H10z'],
    ['s', 'M14 36h12M14 44h12'],
    ['a', 'M30 40C50 40 60 18 90 16M30 40c20 0 30 22 60 24'],
    ['m', 'M90 8h18a6 6 0 0 1 0 16H90z'],
    ['m', 'M90 56h18a6 6 0 0 1 0 16H90z'],
    ['m', c(6, 40, 5)],
  ],
  'lib-helmet': [
    ['f', 'M24 50a36 34 0 0 1 72 0z'],
    ['s', 'M60 16v34'],
    ['f', 'M16 50h88v6H16z'],
    ['s', 'M34 56q26 22 52 0'],
  ],
  'lib-round-sling': [
    ['f', e(60, 40, 48, 22)],
    ['s', e(60, 40, 38, 13)],
    ['t', 'M20 32q40-8 80 0M20 48q40 8 80 0'],
  ],
  'lib-gloves': [
    [
      'f',
      'M40 72V40l-8-14a4 4 0 0 1 7-4l9 12V10a4 4 0 0 1 8 0v22V6a4 4 0 0 1 8 0v26V10a4 4 0 0 1 8 0v24V16a4 4 0 0 1 8 0v34q0 14-10 22z',
    ],
    ['s', 'M40 62h38'],
  ],
  'lib-rope-cutter': [
    ['k', 'M8 46l46-10 4 6-46 12z'],
    ['k', 'M8 66l46-20 4 6-46 22z'],
    ['m', 'M58 36l30-14q14 4 8 18l-34 8z'],
    ['m', 'M58 52l34-2q8 12-4 18l-30-8z'],
    ['k', c(60, 46, 4)],
  ],
  'lib-torque-wrench': [
    ['m', c(18, 40, 12)],
    ['k', c(18, 40, 5)],
    ['m', 'M28 36h58v8H28z'],
    ['k', 'M86 34h28v12H86z'],
    ['f', 'M46 36h28v8H46z'],
    ['t', ticks(48, 72, 3, 36, 40)],
  ],
  'lib-dynamometer': [
    ['m', 'M58 2h4v8h-4zM58 70h4v8h-4z'],
    ['m', c(60, 40, 28)],
    ['f', c(60, 40, 22)],
    [
      't',
      'M44 54l4-3M42 40h5M46 26l4 3M60 20v5M74 26l-4 3M78 40h-5M76 54l-4-3',
    ],
    ['a', 'M60 40l12-10'],
    ['k', c(60, 40, 3)],
  ],
  'lib-cable-puller': [
    ['f', 'M24 30h40v20H24z'],
    ['m', c(44, 40, 7)],
    ['s', 'M60 30l40-22'],
    ['k', 'M96 4h14v10H96z'],
    ['a', 'M64 44h50'],
    ['m', c(16, 40, 8)],
    ['f', c(16, 40, 4)],
  ],
  'lib-anemometer': [
    ['k', 'M58 40h4v36h-4z'],
    ['s', 'M60 26L28 18M60 26l32-8M60 26v-20'],
    ['f', 'M18 12a10 10 0 0 1 0 14z'],
    ['f', 'M102 12a10 10 0 0 0 0 14z'],
    ['f', 'M54 2a8 8 0 0 0 12 0z'],
    ['m', c(60, 30, 5)],
  ],
};

/** The drawing for an item the app doesn't know: its shape's. */
const BY_SHAPE: Readonly<Record<ItemShape, string>> = {
  wire: 'lib-wire-rope-6x19',
  loop: 'lib-round-sling',
  'u-bolt': 'lib-wire-rope-clip',
  shackle: 'lib-bow-shackle',
  hook: 'lib-connector-en362',
  ring: 'lib-eye-bolt',
  wheel: 'lib-trolley',
  rod: 'lib-threaded-rod',
  plate: 'lib-steel-plate',
  plank: 'lib-plank',
  post: 'lib-round-pole',
  tube: 'lib-hollow-section',
  bag: 'lib-cement',
  strap: 'lib-lanyard',
  helmet: 'lib-helmet',
  tool: 'lib-torque-wrench',
};

export function drawingFor(id: string, shape: ItemShape): Drawing {
  return DRAWINGS[id] ?? DRAWINGS[BY_SHAPE[shape]] ?? [];
}

@Component({
  selector: 'ga-material-pic',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (photo(); as ph) {
      <figure class="photo">
        <img
          [src]="src()"
          [alt]="label()"
          loading="lazy"
          decoding="async"
          width="480"
          height="320"
          (error)="failed.set(true)"
        />
        @if (credit()) {
          <figcaption dir="ltr">
            <a [href]="ph.source" target="_blank" rel="noopener noreferrer">{{
              ph.author
            }}</a
            >, {{ ph.licence }}, Wikimedia Commons
          </figcaption>
        }
      </figure>
    } @else {
      <!-- Without a label it only decorates a name beside it. -->
      <svg
        viewBox="0 0 120 80"
        [attr.role]="label() ? 'img' : null"
        [attr.aria-label]="label() || null"
        [attr.aria-hidden]="label() ? null : 'true'"
        [attr.data-category]="category()"
      >
        <rect class="bg" x="0" y="0" width="120" height="80" rx="8" />
        @for (p of drawing(); track $index) {
          <path [attr.class]="p[0]" [attr.d]="p[1]" />
        }
      </svg>
    }`,
  styles: `
    :host {
      display: block;
    }
    svg {
      display: block;
      inline-size: 100%;
      block-size: auto;
    }
    .photo {
      margin: 0;
    }
    img {
      display: block;
      inline-size: 100%;
      block-size: auto;
      aspect-ratio: 3 / 2;
      object-fit: contain;
      border-radius: 8px;
      background: var(--color-bg-surface);
    }
    figcaption {
      margin-block-start: var(--space-1);
      color: var(--color-text-muted);
      font-size: var(--font-size-100);
      line-height: 1.3;
    }
    path {
      stroke: var(--color-text-default);
      stroke-width: 1.6;
      stroke-linejoin: round;
      stroke-linecap: round;
      fill: none;
    }
    .bg {
      fill: var(--color-bg-surface);
    }
    [data-category='cable'] .bg,
    [data-category='connector'] .bg {
      fill: color-mix(
        in srgb,
        var(--color-info-default) 10%,
        var(--color-bg-surface)
      );
    }
    [data-category='timber'] .bg {
      fill: color-mix(
        in srgb,
        var(--color-warning-default) 12%,
        var(--color-bg-surface)
      );
    }
    [data-category='ppe'] .bg {
      fill: color-mix(
        in srgb,
        var(--color-success-default) 10%,
        var(--color-bg-surface)
      );
    }
    .f {
      fill: var(--color-accent-subtle);
    }
    .m {
      fill: color-mix(
        in srgb,
        var(--color-text-muted) 28%,
        var(--color-bg-raised)
      );
    }
    .k {
      fill: var(--color-text-default);
    }
    .a {
      stroke: var(--color-accent-default);
      stroke-width: 2.4;
    }
    .t {
      stroke-width: 0.9;
      opacity: 0.75;
    }
  `,
})
export class MaterialPic {
  readonly itemId = input.required<string>();
  readonly shape = input.required<ItemShape>();
  readonly category = input<MaterialCategory | null>(null);
  readonly label = input('');
  /** Shows the photo's author and licence under it (the item's page). */
  readonly credit = input(false);

  protected readonly failed = signal(false);
  /** The real photo, unless it couldn't be loaded: then the drawing. */
  protected readonly photo = computed(() =>
    this.failed() ? null : photoFor(this.itemId()),
  );
  protected readonly src = computed(() => {
    const p = this.photo();
    return p ? photoUrl(p) : '';
  });

  protected readonly drawing = computed(() =>
    drawingFor(this.itemId(), this.shape()),
  );
}
