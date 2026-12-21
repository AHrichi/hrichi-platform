import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import type { SeasonLook } from '@ah/products/gabes/domain/site';

interface Palm {
  readonly x: number;
  readonly y: number;
  readonly s: number;
  readonly flip: boolean;
}

/** Fixed, so the prerendered sky and the hydrated one are the same. */
const PALMS: readonly Palm[] = [
  { x: 70, y: 640, s: 1.25, flip: false },
  { x: 210, y: 650, s: 0.9, flip: true },
  { x: 330, y: 660, s: 0.7, flip: false },
  { x: 1180, y: 650, s: 1.1, flip: true },
  { x: 1320, y: 640, s: 1.35, flip: false },
  { x: 1430, y: 660, s: 0.8, flip: true },
  { x: 900, y: 668, s: 0.55, flip: false },
  { x: 560, y: 672, s: 0.5, flip: true },
];

const STARS = Array.from({ length: 46 }, (_, i) => ({
  x: (i * 317) % 1440,
  y: (i * 131) % 330,
  r: 0.8 + ((i * 7) % 5) * 0.35,
  d: (i % 7) * 0.6,
}));

const BURSTS = [
  { x: 300, y: 170, c: '#ffd36b', d: 0 },
  { x: 720, y: 110, c: '#ff8fb1', d: 1.1 },
  { x: 1120, y: 190, c: '#8fd8ff', d: 2.2 },
  { x: 520, y: 260, c: '#c6ff8f', d: 3.0 },
  { x: 960, y: 290, c: '#ffd36b', d: 3.8 },
];
const RAYS = Array.from({ length: 12 }, (_, i) => (i * Math.PI) / 6);

const LANTERNS = [
  { x: 160, len: 120, s: 1, d: 0 },
  { x: 380, len: 70, s: 0.8, d: 0.7 },
  { x: 1060, len: 95, s: 0.9, d: 1.3 },
  { x: 1280, len: 150, s: 1.1, d: 0.4 },
  { x: 1400, len: 60, s: 0.7, d: 1.8 },
];

/** A drooping string of lights: start, lowest middle point, end. */
interface Garland {
  readonly from: readonly [number, number];
  readonly sag: readonly [number, number];
  readonly to: readonly [number, number];
  readonly bulbs: number;
}

const GARLANDS: readonly Garland[] = [
  { from: [-30, 26], sag: [370, 140], to: [790, 22], bulbs: 11 },
  { from: [690, 18], sag: [1080, 172], to: [1470, 44], bulbs: 11 },
];

/** A point on the quadratic curve through the garland's three points. */
function onGarland(g: Garland, t: number): [number, number] {
  // The control point that makes the curve pass through `sag` at t = 0.5.
  const cx = 2 * g.sag[0] - (g.from[0] + g.to[0]) / 2;
  const cy = 2 * g.sag[1] - (g.from[1] + g.to[1]) / 2;
  const u = 1 - t;
  return [
    Math.round(u * u * g.from[0] + 2 * u * t * cx + t * t * g.to[0]),
    Math.round(u * u * g.from[1] + 2 * u * t * cy + t * t * g.to[1]),
  ];
}

function garlandPath(g: Garland): string {
  const cx = 2 * g.sag[0] - (g.from[0] + g.to[0]) / 2;
  const cy = 2 * g.sag[1] - (g.from[1] + g.to[1]) / 2;
  return `M${g.from[0]} ${g.from[1]} Q ${cx} ${cy} ${g.to[0]} ${g.to[1]}`;
}

/** Bulbs along both strings; `c` picks accent, glow or pine green. */
const BULBS = GARLANDS.flatMap((g, gi) =>
  Array.from({ length: g.bulbs }, (_, i) => {
    const [x, y] = onGarland(g, (i + 0.5) / g.bulbs);
    return { x, y, c: (i + gi) % 3, d: ((i * 7 + gi * 3) % 10) * 0.32 };
  }),
);

/**
 * Baubles hanging on a thread, all on the right-hand string: the left of
 * the hero holds the words.
 */
const BAUBLES = [
  { g: 1, t: 0.28, len: 46, r: 15, c: 1 },
  { g: 1, t: 0.52, len: 78, r: 19, c: 0 },
  { g: 1, t: 0.76, len: 52, r: 14, c: 2 },
].map((b) => {
  const [x, y] = onGarland(GARLANDS[b.g] as Garland, b.t);
  return { x, y, len: b.len, r: b.r, c: b.c };
});

/**
 * The hero's scene (ADR-0041): the Gabès sky in the season's colours, the
 * sun (or the moon on the night seasons), palms, the sea line and a rider
 * on the zipline; over it the season's decoration. Pure SVG: no picture
 * to download, sharp at any size. Motion stops for reduced motion.
 */
@Component({
  selector: 'gs-season-sky',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './season-sky.scss',
  host: { '[style.--sky-0]': 'look().sky[0]' },
  template: `
    <svg
      class="sky"
      viewBox="0 0 1440 720"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id="gs-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" [attr.stop-color]="look().sky[0]" />
          <stop offset="0.55" [attr.stop-color]="look().sky[1]" />
          <stop offset="1" [attr.stop-color]="look().sky[2]" />
        </linearGradient>
        <radialGradient id="gs-glow">
          <stop offset="0" [attr.stop-color]="look().glow" stop-opacity="0.9" />
          <stop offset="1" [attr.stop-color]="look().glow" stop-opacity="0" />
        </radialGradient>
        <linearGradient id="gs-sea" x1="0" y1="0" x2="0" y2="1">
          <stop
            offset="0"
            [attr.stop-color]="look().sky[2]"
            stop-opacity="0.75"
          />
          <stop
            offset="1"
            [attr.stop-color]="look().sky[0]"
            stop-opacity="0.9"
          />
        </linearGradient>
      </defs>

      <rect width="1440" height="720" fill="url(#gs-sky)" />

      @if (night()) {
        <g class="stars">
          @for (s of stars; track $index) {
            <circle
              [attr.cx]="s.x"
              [attr.cy]="s.y"
              [attr.r]="s.r"
              fill="#fff"
              [style.animation-delay.s]="s.d"
            />
          }
        </g>
      }

      <!-- sun or moon -->
      <circle cx="1010" cy="470" r="260" fill="url(#gs-glow)" class="glow" />
      @if (night()) {
        <g transform="translate(1010 300)">
          <circle r="62" [attr.fill]="look().glow" />
          <circle cx="26" cy="-14" r="56" [attr.fill]="look().sky[0]" />
        </g>
      } @else {
        <circle
          cx="1010"
          cy="500"
          r="108"
          [attr.fill]="look().glow"
          class="sun"
        />
      }

      <!-- sea -->
      <rect y="560" width="1440" height="70" fill="url(#gs-sea)" />
      <g
        class="shimmer"
        [attr.stroke]="look().glow"
        stroke-opacity="0.55"
        stroke-linecap="round"
      >
        <line x1="900" y1="580" x2="1120" y2="580" stroke-width="3" />
        <line x1="940" y1="596" x2="1080" y2="596" stroke-width="2" />
        <line x1="970" y1="610" x2="1050" y2="610" stroke-width="2" />
      </g>

      <!-- ground -->
      <path
        class="ground"
        d="M0 640 C 220 610, 420 650, 640 636 S 1060 616, 1440 640 V720 H0 Z"
      />

      <!-- zipline: tower, cable, rider -->
      <g class="ground">
        <path
          d="M232 640 L252 470 L284 470 L304 640 Z M240 600 H296 M246 550 H290 M250 510 H286"
          stroke-width="5"
          class="tower"
        />
        <rect x="236" y="458" width="64" height="14" rx="2" />
      </g>
      <line x1="268" y1="462" x2="1240" y2="560" class="cable" />
      <g class="rider">
        <line x1="0" y1="0" x2="0" y2="30" class="cable" />
        <circle cx="0" cy="38" r="8" class="ground-fill" />
        <path
          d="M-9 46 Q0 70 -6 88 M9 46 Q4 70 10 86 M-12 52 L12 52"
          class="limbs"
        />
      </g>

      <!-- palms -->
      @for (p of palms; track $index) {
        <g [attr.transform]="palmAt(p)" class="ground-fill">
          <path
            d="M-6 0 C -10 -60, 6 -120, 12 -170 L 22 -170 C 18 -120, 6 -60, 8 0 Z"
          />
          <path
            d="M17 -172 C -20 -200, -70 -190, -96 -150 C -60 -170, -26 -172, 17 -166 Z"
          />
          <path
            d="M17 -172 C 50 -205, 100 -196, 122 -154 C 90 -174, 56 -176, 17 -166 Z"
          />
          <path
            d="M17 -174 C -6 -220, -46 -236, -78 -226 C -40 -214, -14 -200, 15 -168 Z"
          />
          <path
            d="M17 -174 C 40 -222, 82 -236, 108 -222 C 72 -212, 44 -198, 19 -168 Z"
          />
          <path
            d="M17 -176 C 14 -214, 26 -246, 44 -258 C 34 -230, 30 -204, 21 -170 Z"
          />
        </g>
      }

      <!-- the season -->
      @switch (look().decor) {
        @case ('fireworks') {
          @for (b of bursts; track $index) {
            <g
              class="burst"
              [attr.transform]="'translate(' + b.x + ' ' + b.y + ')'"
              [style.animation-delay.s]="b.d"
            >
              @for (a of rays; track $index) {
                <line
                  [attr.x1]="cos(a) * 14"
                  [attr.y1]="sin(a) * 14"
                  [attr.x2]="cos(a) * 58"
                  [attr.y2]="sin(a) * 58"
                  [attr.stroke]="b.c"
                  stroke-width="4"
                  stroke-linecap="round"
                />
              }
              <circle r="6" [attr.fill]="b.c" />
            </g>
          }
        }
        @case ('lanterns') {
          @for (l of lanterns; track $index) {
            <g
              class="lantern"
              [attr.transform]="'translate(' + l.x + ' 0)'"
              [style.animation-delay.s]="l.d"
            >
              <line
                x1="0"
                y1="0"
                x2="0"
                [attr.y2]="l.len"
                [attr.stroke]="look().glow"
                stroke-opacity="0.6"
                stroke-width="2"
              />
              <g
                [attr.transform]="
                  'translate(0 ' + l.len + ') scale(' + l.s + ')'
                "
              >
                <circle cy="40" r="46" fill="url(#gs-glow)" />
                <path d="M-6 0 H6 L10 8 H-10 Z" [attr.fill]="look().glow" />
                <path
                  d="M-18 10 H18 L24 26 L18 64 H-18 L-24 26 Z"
                  [attr.fill]="look().accent"
                  [attr.stroke]="look().glow"
                  stroke-width="2.5"
                />
                <path
                  d="M-10 18 H10 L13 30 L10 56 H-10 L-13 30 Z"
                  [attr.fill]="look().glow"
                  opacity="0.85"
                />
                <path d="M-14 66 H14 L8 76 H-8 Z" [attr.fill]="look().glow" />
              </g>
            </g>
          }
        }
        @case ('stars') {
          @for (s of sparkles; track $index) {
            <path
              class="sparkle"
              [attr.transform]="
                'translate(' + s.x + ' ' + s.y + ') scale(' + s.s + ')'
              "
              d="M0 -24 L5 -5 L24 0 L5 5 L0 24 L-5 5 L-24 0 L-5 -5 Z"
              [attr.fill]="look().glow"
              [style.animation-delay.s]="s.d"
            />
          }
        }
        @case ('crescent') {
          <g transform="translate(300 170)">
            <path
              d="M40 -70 A 80 80 0 1 0 40 70 A 64 64 0 1 1 40 -70 Z"
              [attr.fill]="look().glow"
              opacity="0.92"
            />
            <path
              transform="translate(70 -10) scale(0.9)"
              d="M0 -20 L5 -6 L20 -6 L8 3 L12 18 L0 9 L-12 18 L-8 3 L-20 -6 L-5 -6 Z"
              [attr.fill]="look().glow"
            />
          </g>
        }
        @case ('pattern') {
          <g
            class="pattern"
            [attr.stroke]="look().glow"
            fill="none"
            stroke-width="2"
            opacity="0.35"
          >
            @for (x of patternXs; track x) {
              <g [attr.transform]="'translate(' + x + ' 70)'">
                <rect x="-30" y="-30" width="60" height="60" />
                <rect
                  x="-30"
                  y="-30"
                  width="60"
                  height="60"
                  transform="rotate(45)"
                />
                <circle r="12" />
              </g>
            }
          </g>
        }
        @case ('flag') {
          <g class="flag" transform="translate(240 120)">
            <line
              x1="0"
              y1="0"
              x2="0"
              y2="250"
              stroke="#f4f4f4"
              stroke-width="6"
            />
            <g transform="translate(3 4)">
              <path
                d="M0 0 C 60 -14, 120 14, 180 0 V 120 C 120 134, 60 106, 0 120 Z"
                fill="#e70013"
              />
              <circle cx="90" cy="60" r="30" fill="#fff" />
              <circle cx="94" cy="60" r="22.5" fill="#e70013" />
              <circle cx="100" cy="60" r="18" fill="#fff" />
              <path
                transform="translate(102 60) rotate(-90) scale(0.62)"
                d="M0 -20 L5 -6 L20 -6 L8 3 L12 18 L0 9 L-12 18 L-8 3 L-20 -6 L-5 -6 Z"
                fill="#e70013"
              />
            </g>
          </g>
        }
        @case ('garland') {
          <g class="garland">
            @for (p of garlandPaths; track $index) {
              <path
                [attr.d]="p"
                fill="none"
                stroke="#1d3326"
                stroke-width="2.5"
                stroke-linecap="round"
                opacity="0.85"
              />
            }
            @for (b of baubles; track $index) {
              <g
                class="bauble"
                [attr.transform]="'translate(' + b.x + ' ' + b.y + ')'"
              >
                <line
                  x1="0"
                  y1="0"
                  x2="0"
                  [attr.y2]="b.len"
                  [attr.stroke]="look().glow"
                  stroke-opacity="0.55"
                  stroke-width="1.5"
                />
                <rect
                  [attr.x]="-b.r * 0.3"
                  [attr.y]="b.len - 2"
                  [attr.width]="b.r * 0.6"
                  [attr.height]="b.r * 0.4"
                  rx="1.5"
                  fill="#c9a54a"
                />
                <circle
                  [attr.cy]="b.len + b.r"
                  [attr.r]="b.r"
                  [attr.fill]="bulbColor(b.c)"
                />
                <path
                  [attr.d]="
                    'M' +
                    -b.r * 0.55 +
                    ' ' +
                    (b.len + b.r * 0.7) +
                    ' a ' +
                    b.r * 0.7 +
                    ' ' +
                    b.r * 0.7 +
                    ' 0 0 1 ' +
                    b.r * 0.5 +
                    ' ' +
                    -b.r * 0.5
                  "
                  fill="none"
                  stroke="#ffffff"
                  stroke-opacity="0.6"
                  stroke-width="2"
                  stroke-linecap="round"
                />
              </g>
            }
            @for (b of bulbs; track $index) {
              <g [attr.transform]="'translate(' + b.x + ' ' + b.y + ')'">
                <rect x="-3" y="0" width="6" height="6" rx="1" fill="#1d3326" />
                <circle
                  class="halo"
                  cy="14"
                  r="14"
                  fill="url(#gs-glow)"
                  [style.animation-delay.s]="b.d"
                />
                <path
                  class="bulb"
                  d="M0 5 C 6 8, 7 15, 0 23 C -7 15, -6 8, 0 5 Z"
                  [attr.fill]="bulbColor(b.c)"
                  [style.animation-delay.s]="b.d"
                />
              </g>
            }
          </g>
        }
        @case ('waves') {
          <g
            class="waves"
            fill="none"
            [attr.stroke]="look().glow"
            stroke-width="4"
            stroke-linecap="round"
            opacity="0.7"
          >
            <path
              d="M0 586 Q 60 572 120 586 T 240 586 T 360 586 T 480 586 T 600 586 T 720 586 T 840 586 T 960 586 T 1080 586 T 1200 586 T 1320 586 T 1440 586 T 1560 586"
            />
            <path
              d="M-60 606 Q 0 592 60 606 T 180 606 T 300 606 T 420 606 T 540 606 T 660 606 T 780 606 T 900 606 T 1020 606 T 1140 606 T 1260 606 T 1380 606 T 1500 606"
            />
          </g>
        }
      }
    </svg>
  `,
})
export class SeasonSky {
  readonly look = input.required<SeasonLook>();

  protected readonly palms = PALMS;
  protected readonly stars = STARS;
  protected readonly bursts = BURSTS;
  protected readonly rays = RAYS;
  protected readonly lanterns = LANTERNS;
  protected readonly garlandPaths = GARLANDS.map(garlandPath);
  protected readonly bulbs = BULBS;
  protected readonly baubles = BAUBLES;
  protected readonly sparkles = [
    { x: 220, y: 140, s: 1.2, d: 0 },
    { x: 520, y: 90, s: 0.8, d: 0.8 },
    { x: 760, y: 200, s: 1, d: 1.6 },
    { x: 1180, y: 120, s: 1.3, d: 0.4 },
    { x: 1340, y: 250, s: 0.7, d: 1.2 },
    { x: 380, y: 270, s: 0.6, d: 2 },
  ];
  protected readonly patternXs = Array.from(
    { length: 12 },
    (_, i) => 60 + i * 120,
  );

  protected readonly night = computed(() =>
    ['fireworks', 'lanterns', 'crescent'].includes(this.look().decor),
  );

  /** Red (the season's accent), warm gold (its glow) or pine green. */
  protected bulbColor(c: number): string {
    return c === 0
      ? this.look().accent
      : c === 1
        ? this.look().glow
        : '#4f9a63';
  }

  protected palmAt(p: Palm): string {
    return `translate(${p.x} ${p.y}) scale(${p.flip ? -p.s : p.s} ${p.s})`;
  }

  protected cos(a: number): number {
    return Math.round(Math.cos(a) * 100) / 100;
  }

  protected sin(a: number): number {
    return Math.round(Math.sin(a) * 100) / 100;
  }
}
