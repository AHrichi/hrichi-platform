import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { SiteActivityKind } from '@ah/products/gabes/domain/site';

export type ArtKind =
  SiteActivityKind | 'team' | 'party' | 'school' | 'group' | 'course';

/**
 * A drawing for an activity or an offer until the owner adds a photo: no
 * stock photo of somewhere else, nothing to download. Drawn in the
 * season's accent over a warm sky (`--art-a`, `--art-b` set by the card).
 */
@Component({
  selector: 'gs-activity-art',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host {
      display: block;
      position: relative;
      overflow: hidden;
      background: linear-gradient(
        160deg,
        var(--art-a, #f6b04a),
        var(--art-b, #c2532a)
      );
    }
    svg {
      display: block;
      inline-size: 100%;
      block-size: 100%;
    }
    .ink {
      fill: none;
      stroke: #2a1626;
      stroke-width: 5;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    .tick {
      fill: none;
      stroke: #2f7a52;
      stroke-width: 6;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    .fill {
      fill: #2a1626;
    }
    .light {
      fill: #fff6e0;
    }
    .sun {
      fill: #ffe3a3;
      opacity: 0.85;
    }
  `,
  template: `
    <svg
      viewBox="0 0 320 200"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      <circle class="sun" cx="250" cy="58" r="30" />
      <path
        class="fill"
        d="M0 176 C 80 160 160 186 320 168 V200 H0 Z"
        opacity=".9"
      />
      @switch (kind()) {
        @case ('ropes') {
          <path
            class="fill"
            d="M54 176 C 50 120 60 80 64 40 L72 40 C 68 80 64 120 66 176 Z"
          />
          <path
            class="fill"
            d="M250 176 C 246 120 256 80 258 40 L266 40 C 262 80 260 120 262 176 Z"
          />
          <path class="ink" d="M66 92 Q 162 130 258 92" />
          <path class="ink" d="M66 118 Q 162 156 258 118" />
          @for (x of [96, 128, 160, 192, 224]; track x) {
            <line
              class="ink"
              [attr.x1]="x"
              [attr.y1]="100 + (x === 160 ? 12 : 8)"
              [attr.x2]="x"
              [attr.y2]="126 + (x === 160 ? 12 : 8)"
            />
          }
          <circle class="fill" cx="150" cy="84" r="9" />
          <path
            class="ink"
            d="M150 94 L150 116 M138 102 L162 102 M150 116 L142 130 M150 116 L158 130"
          />
        }
        @case ('zipline') {
          <line class="ink" x1="20" y1="44" x2="300" y2="130" />
          <circle class="fill" cx="160" cy="106" r="9" />
          <path
            class="ink"
            d="M160 86 L160 97 M160 115 L154 140 M160 115 L170 138 M148 120 L174 120"
          />
          <path
            class="fill"
            d="M10 176 L22 40 L38 40 L50 176 Z"
            opacity=".95"
          />
        }
        @case ('climbing') {
          <rect
            class="fill"
            x="96"
            y="26"
            width="128"
            height="150"
            rx="6"
            opacity=".92"
          />
          @for (h of holds; track $index) {
            <circle
              class="light"
              [attr.cx]="h[0]"
              [attr.cy]="h[1]"
              [attr.r]="h[2]"
            />
          }
          <line
            class="ink"
            x1="200"
            y1="10"
            x2="168"
            y2="96"
            stroke="#fff6e0"
          />
          <circle class="light" cx="160" cy="100" r="9" />
        }
        @case ('archery') {
          <circle cx="196" cy="104" r="56" fill="#fff6e0" />
          <circle cx="196" cy="104" r="42" fill="#c2532a" />
          <circle cx="196" cy="104" r="28" fill="#fff6e0" />
          <circle cx="196" cy="104" r="14" fill="#2a1626" />
          <line class="ink" x1="56" y1="140" x2="190" y2="106" />
          <path class="fill" d="M56 140 l-10 -10 l4 14 l-12 4 z" />
        }
        @case ('paintball') {
          <path
            class="light"
            d="M100 70 q 14 -26 30 -4 q 22 -10 18 14 q 20 12 -2 24 q 6 22 -18 14 q -16 18 -26 -4 q -24 4 -14 -20 q -18 -14 12 -24 z"
          />
          <path
            fill="#7a3b8f"
            d="M206 96 q 10 -18 22 -2 q 16 -6 12 10 q 14 10 -2 18 q 4 16 -12 10 q -12 12 -18 -4 q -18 2 -10 -14 q -12 -10 8 -18 z"
          />
          <rect class="fill" x="132" y="120" width="64" height="40" rx="8" />
          <rect
            class="light"
            x="140"
            y="128"
            width="48"
            height="16"
            rx="6"
            opacity=".7"
          />
        }
        @case ('mini-golf') {
          <ellipse cx="200" cy="160" rx="60" ry="10" fill="#2f7a52" />
          <line class="ink" x1="200" y1="160" x2="200" y2="64" />
          <path fill="#c8102e" d="M200 64 L240 78 L200 92 Z" />
          <circle class="light" cx="110" cy="150" r="9" />
          <path class="ink" d="M70 70 L104 140" />
          <path class="fill" d="M98 136 h18 v8 h-22 z" />
        }
        @case ('cinema') {
          <rect class="light" x="70" y="34" width="180" height="96" rx="6" />
          <path fill="#2a1626" opacity=".85" d="M120 60 L150 82 L120 104 Z" />
          @for (x of [90, 130, 170, 210]; track x) {
            <path class="fill" [attr.d]="'M' + x + ' 170 h24 l-4 -22 h-16 z'" />
          }
          <circle class="light" cx="40" cy="30" r="3" />
          <circle class="light" cx="290" cy="110" r="2" />
        }
        @case ('camping') {
          <!-- A tent under the stars, a small fire beside it. -->
          <path class="fill" d="M96 168 L160 64 L224 168 Z" />
          <path class="light" d="M160 104 L182 168 H138 Z" />
          <line class="ink" x1="160" y1="64" x2="160" y2="52" />
          <path fill="#ffe3a3" d="M262 166 q -12 -14 0 -34 q 12 20 0 34 z" />
          <path class="ink" d="M246 170 L278 160 M246 160 L278 170" />
          @for (s of stars; track $index) {
            <circle class="light" [attr.cx]="s[0]" [attr.cy]="s[1]" r="2.5" />
          }
        }
        @case ('team') {
          @for (p of people; track $index) {
            <circle class="fill" [attr.cx]="p" cy="104" r="12" />
            <path
              class="fill"
              [attr.d]="'M' + (p - 16) + ' 168 q 0 -44 16 -46 q 16 2 16 46 z'"
            />
          }
          <path class="ink" d="M84 96 L84 50 L124 62 L84 74" stroke="#fff6e0" />
        }
        @case ('party') {
          <rect class="light" x="120" y="110" width="80" height="50" rx="6" />
          <rect fill="#c2532a" x="120" y="126" width="80" height="10" />
          @for (x of [140, 160, 180]; track x) {
            <line
              class="ink"
              [attr.x1]="x"
              y1="110"
              [attr.x2]="x"
              y2="90"
              stroke="#fff6e0"
            />
            <circle fill="#ffe3a3" [attr.cx]="x" cy="84" r="5" />
          }
          <circle fill="#7a3b8f" cx="70" cy="70" r="20" />
          <line class="ink" x1="70" y1="90" x2="76" y2="150" />
          <circle fill="#2f7a52" cx="250" cy="60" r="18" />
          <line class="ink" x1="250" y1="78" x2="244" y2="140" />
        }
        @case ('school') {
          <path class="fill" d="M160 50 L250 90 L160 130 L70 90 Z" />
          <path
            class="ink"
            d="M110 110 V140 Q160 170 210 140 V110"
            stroke="#2a1626"
          />
          <line class="ink" x1="250" y1="90" x2="250" y2="140" />
        }
        @case ('course') {
          <path class="ink" d="M150 138 L134 176 M242 138 L258 176" />
          <rect class="light" x="128" y="42" width="136" height="98" rx="8" />
          <rect class="ink" x="128" y="42" width="136" height="98" rx="8" />
          @for (y of [66, 91, 116]; track y) {
            <path class="tick" [attr.d]="'M144 ' + y + ' l6 6 l11 -12'" />
            <line class="ink" x1="178" [attr.y1]="y" x2="246" [attr.y2]="y" />
          }
          <circle class="fill" cx="82" cy="78" r="16" />
          <path
            class="fill"
            d="M54 176 V124 Q54 102 82 102 Q110 102 110 124 V176 Z"
          />
          <path class="ink" d="M102 118 L132 98" stroke-width="9" />
        }
        @default {
          <circle class="ink" cx="160" cy="100" r="50" stroke="#fff6e0" />
          <path fill="#fff6e0" d="M160 60 L172 100 L160 140 L148 100 Z" />
        }
      }
    </svg>
  `,
})
export class ActivityArt {
  readonly kind = input.required<ArtKind>();
  protected readonly stars = [
    [40, 34],
    [86, 22],
    [120, 46],
    [208, 30],
    [290, 104],
  ];

  protected readonly holds = [
    [120, 150, 7],
    [150, 132, 6],
    [130, 110, 8],
    [176, 96, 6],
    [146, 76, 7],
    [190, 60, 6],
    [160, 44, 5],
    [204, 130, 7],
  ];
  protected readonly people = [110, 160, 210];
}
