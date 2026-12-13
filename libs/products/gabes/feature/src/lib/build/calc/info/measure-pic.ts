import { ChangeDetectionStrategy, Component, input } from '@angular/core';

let nextId = 0;

/** What a drawing shows how to measure. */
export type MeasurePic =
  | 'span'
  | 'anchorHeight'
  | 'drop'
  | 'groundDrop'
  | 'sag'
  | 'hang'
  | 'bearing'
  | 'ropeDiameter'
  | 'circumference'
  | 'lean'
  | 'hollow'
  | 'section'
  | 'beamSpan'
  | 'weldLeg'
  | 'weldLength'
  | 'footing'
  | 'kerf'
  | 'turnBack';

/**
 * How to take a measurement, drawn: the thing, the tape or the phone, and
 * the size itself in the accent colour. No words inside (only symbols such
 * as 1 m, Ø or °), so one drawing serves every language; the text beside
 * it explains.
 */
@Component({
  selector: 'ga-measure-pic',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'img',
    '[attr.aria-label]': 'label()',
    // One arrowhead per drawing: a closed popover hides the others'.
    '[style.--ga-mp-arrow]': "'url(#' + arrowId + ')'",
  },
  template: `
    <svg viewBox="0 0 240 140" aria-hidden="true">
      <defs>
        <marker
          [attr.id]="arrowId"
          viewBox="0 0 10 10"
          refX="9"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto-start-reverse"
        >
          <path d="M0 0 10 5 0 10z" class="head" />
        </marker>
      </defs>
      @switch (pic()) {
        @case ('span') {
          <line class="ground" x1="0" y1="120" x2="240" y2="120" />
          <rect class="trunk" x="26" y="30" width="12" height="90" />
          <rect class="trunk" x="202" y="50" width="12" height="70" />
          <line class="cable" x1="38" y1="40" x2="202" y2="62" />
          <line class="dim" x1="32" y1="132" x2="208" y2="132" />
          <line class="tick" x1="32" y1="122" x2="32" y2="138" />
          <line class="tick" x1="208" y1="122" x2="208" y2="138" />
          <text class="sym" x="120" y="128">L</text>
        }
        @case ('anchorHeight') {
          <line class="ground" x1="0" y1="120" x2="240" y2="120" />
          <rect class="trunk" x="160" y="16" width="14" height="104" />
          <circle class="anchor" cx="167" cy="40" r="5" />
          <line class="dim" x1="196" y1="118" x2="196" y2="42" />
          <text class="sym" x="212" y="84">h</text>
          <circle class="person" cx="40" cy="78" r="7" />
          <line class="obj" x1="40" y1="85" x2="40" y2="110" />
          <line class="obj" x1="40" y1="110" x2="32" y2="120" />
          <line class="obj" x1="40" y1="110" x2="48" y2="120" />
          <line class="sight" x1="44" y1="78" x2="164" y2="40" />
          <line class="sight" x1="44" y1="78" x2="164" y2="119" />
          <path class="angle" d="M70 70 A 28 28 0 0 1 72 86" />
        }
        @case ('drop') {
          <line class="ground" x1="0" y1="120" x2="240" y2="120" />
          <rect class="trunk" x="22" y="20" width="12" height="100" />
          <rect class="trunk" x="206" y="56" width="12" height="64" />
          <line class="cable" x1="34" y1="30" x2="206" y2="66" />
          <line class="guide" x1="34" y1="30" x2="230" y2="30" />
          <line class="dim" x1="226" y1="32" x2="226" y2="64" />
          <text class="sym" x="214" y="50">Δh</text>
        }
        @case ('groundDrop') {
          <polyline class="ground" points="0,96 30,96 210,124 240,124" />
          <rect class="trunk" x="22" y="20" width="12" height="76" />
          <rect class="trunk" x="200" y="60" width="12" height="62" />
          <line class="guide" x1="28" y1="96" x2="236" y2="96" />
          <line class="dim" x1="228" y1="98" x2="228" y2="122" />
          <text class="sym" x="214" y="114">Δg</text>
        }
        @case ('sag') {
          <line class="ground" x1="0" y1="128" x2="240" y2="128" />
          <rect class="trunk" x="14" y="20" width="10" height="108" />
          <rect class="trunk" x="216" y="34" width="10" height="94" />
          <line class="guide" x1="24" y1="28" x2="216" y2="42" />
          <polyline class="cable" points="24,28 120,74 216,42" />
          <circle class="person" cx="120" cy="86" r="6" />
          <line class="dim" x1="120" y1="36" x2="120" y2="72" />
          <text class="sym" x="134" y="58">s</text>
        }
        @case ('hang') {
          <line class="cable" x1="0" y1="24" x2="240" y2="40" />
          <circle class="anchor" cx="120" cy="32" r="5" />
          <line class="obj" x1="120" y1="37" x2="120" y2="58" />
          <circle class="person" cx="120" cy="66" r="7" />
          <line class="obj" x1="120" y1="73" x2="120" y2="100" />
          <line class="obj" x1="120" y1="100" x2="112" y2="118" />
          <line class="obj" x1="120" y1="100" x2="128" y2="118" />
          <line class="dim" x1="150" y1="34" x2="150" y2="118" />
          <line class="guide" x1="110" y1="118" x2="160" y2="118" />
          <text class="sym" x="164" y="80">f</text>
        }
        @case ('bearing') {
          <circle class="obj" cx="120" cy="70" r="52" />
          <line class="guide" x1="120" y1="18" x2="120" y2="122" />
          <text class="sym" x="120" y="14">N</text>
          <line class="cable" x1="120" y1="70" x2="160" y2="34" />
          <circle class="anchor" cx="120" cy="70" r="5" />
          <circle class="anchor" cx="160" cy="34" r="5" />
          <path class="angle" d="M120 40 A 30 30 0 0 1 142 50" />
          <text class="sym" x="146" y="64">°</text>
        }
        @case ('ropeDiameter') {
          <g class="rope">
            @for (k of [0, 1, 2, 3, 4, 5]; track k) {
              <ellipse [attr.cx]="40 + k * 32" cy="70" rx="18" ry="26" />
            }
          </g>
          <rect class="obj" x="100" y="22" width="10" height="96" />
          <rect class="obj" x="140" y="22" width="10" height="96" />
          <line class="dim" x1="110" y1="30" x2="140" y2="30" />
          <text class="sym" x="125" y="16">Ø</text>
        }
        @case ('circumference') {
          <line class="ground" x1="0" y1="124" x2="240" y2="124" />
          <rect class="trunk" x="100" y="6" width="40" height="118" />
          <ellipse class="tape" cx="120" cy="76" rx="24" ry="7" />
          <line class="dim" x1="164" y1="122" x2="164" y2="78" />
          <text class="sym" x="186" y="104">1 m</text>
        }
        @case ('lean') {
          <line class="ground" x1="0" y1="124" x2="240" y2="124" />
          <line class="guide" x1="100" y1="124" x2="100" y2="14" />
          <polygon class="trunk" points="94,124 108,124 150,18 136,18" />
          <rect
            class="phone"
            x="114"
            y="60"
            width="12"
            height="26"
            rx="2"
            transform="rotate(22 120 73)"
          />
          <path class="angle" d="M100 64 A 60 60 0 0 1 122 68" />
          <text class="sym" x="114" y="54">°</text>
        }
        @case ('hollow') {
          <circle class="trunk" cx="120" cy="70" r="54" />
          <circle class="hole" cx="126" cy="66" r="22" />
          <line class="dim" x1="104" y1="66" x2="148" y2="66" />
          <text class="sym" x="126" y="58">d</text>
          <line class="obj" x1="190" y1="66" x2="166" y2="66" />
        }
        @case ('section') {
          <rect class="wood" x="84" y="20" width="56" height="100" />
          <line class="dim" x1="84" y1="132" x2="140" y2="132" />
          <text class="sym" x="112" y="128">b</text>
          <line class="dim" x1="156" y1="20" x2="156" y2="120" />
          <text class="sym" x="170" y="74">d</text>
          <line class="grain" x1="96" y1="40" x2="128" y2="40" />
          <line class="grain" x1="92" y1="70" x2="132" y2="70" />
          <line class="grain" x1="96" y1="100" x2="128" y2="100" />
        }
        @case ('beamSpan') {
          <rect class="obj" x="20" y="70" width="14" height="50" />
          <rect class="obj" x="206" y="70" width="14" height="50" />
          <rect class="wood" x="14" y="56" width="212" height="14" />
          <rect class="wood thin" x="14" y="28" width="212" height="10" />
          <line class="dim" x1="27" y1="88" x2="213" y2="88" />
          <text class="sym" x="120" y="84">L</text>
          <line class="dim" x1="232" y1="38" x2="232" y2="56" />
          <text class="sym" x="232" y="24">e</text>
        }
        @case ('weldLeg') {
          <rect class="steel" x="40" y="96" width="160" height="16" />
          <rect class="steel" x="40" y="20" width="16" height="76" />
          <polygon class="weld" points="56,96 56,52 100,96" />
          <line class="dim" x1="56" y1="122" x2="100" y2="122" />
          <text class="sym" x="78" y="136">z</text>
          <line class="throat" x1="56" y1="96" x2="78" y2="74" />
          <text class="sym" x="88" y="70">a</text>
        }
        @case ('weldLength') {
          <rect class="steel" x="20" y="60" width="200" height="40" />
          <rect class="steel" x="70" y="30" width="100" height="30" />
          <line class="weld-line" x1="70" y1="60" x2="170" y2="60" />
          <line class="dim" x1="70" y1="20" x2="170" y2="20" />
          <text class="sym" x="120" y="14">ℓ</text>
        }
        @case ('footing') {
          <line class="ground" x1="0" y1="34" x2="240" y2="34" />
          <rect class="concrete" x="90" y="34" width="60" height="90" />
          <rect class="obj" x="112" y="6" width="16" height="70" />
          <line class="dim" x1="90" y1="132" x2="150" y2="132" />
          <text class="sym" x="120" y="128">Ø</text>
          <line class="dim" x1="166" y1="34" x2="166" y2="124" />
          <text class="sym" x="180" y="84">h</text>
        }
        @case ('kerf') {
          <rect class="wood" x="10" y="54" width="104" height="30" />
          <rect class="wood" x="126" y="54" width="104" height="30" />
          <circle class="obj" cx="120" cy="36" r="30" />
          <line class="dim" x1="114" y1="100" x2="126" y2="100" />
          <text class="sym" x="120" y="122">k</text>
        }
        @case ('turnBack') {
          <ellipse class="obj" cx="40" cy="70" rx="22" ry="16" />
          <line class="cable" x1="62" y1="62" x2="236" y2="62" />
          <line class="cable" x1="62" y1="78" x2="190" y2="78" />
          @for (x of [74, 130, 160]; track x) {
            <rect class="clip" [attr.x]="x" y="54" width="16" height="32" />
          }
          <line class="dim" x1="40" y1="104" x2="190" y2="104" />
          <text class="sym" x="114" y="122">T</text>
          <line class="dim" x1="160" y1="40" x2="176" y2="40" />
          <text class="sym" x="168" y="30">w</text>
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
      fill: none;
      stroke: currentcolor;
      stroke-width: 1.5;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    .ground {
      stroke: var(--color-text-muted);
      stroke-width: 2;
    }
    .trunk,
    .wood {
      fill: color-mix(in oklab, var(--color-warning-default) 30%, transparent);
    }
    .wood.thin {
      opacity: 0.6;
    }
    .steel {
      fill: color-mix(in oklab, var(--color-text-muted) 25%, transparent);
    }
    .concrete {
      fill: color-mix(in oklab, var(--color-text-muted) 40%, transparent);
    }
    .weld {
      fill: var(--color-text-muted);
    }
    .weld-line {
      stroke-width: 5;
      stroke: var(--color-text-muted);
    }
    .hole {
      fill: var(--color-bg-canvas);
      stroke-dasharray: 4 3;
    }
    .cable {
      stroke-width: 2.5;
    }
    .rope ellipse {
      fill: color-mix(in oklab, var(--color-text-muted) 20%, transparent);
    }
    .anchor,
    .person {
      fill: var(--color-bg-raised);
    }
    .phone {
      fill: var(--color-accent-subtle);
      stroke: var(--color-accent-default);
    }
    .clip {
      fill: var(--color-bg-raised);
    }
    .guide,
    .sight,
    .grain {
      stroke: var(--color-text-muted);
      stroke-dasharray: 4 4;
      stroke-width: 1;
    }
    .tape,
    .dim,
    .tick,
    .angle,
    .throat {
      stroke: var(--color-accent-default);
      stroke-width: 2.5;
    }
    .dim,
    .throat {
      marker-start: var(--ga-mp-arrow);
      marker-end: var(--ga-mp-arrow);
    }
    .head {
      fill: var(--color-accent-default);
      stroke: none;
    }
    .sym {
      fill: var(--color-accent-default);
      stroke: var(--color-bg-raised);
      stroke-width: 4;
      paint-order: stroke;
      font: 600 15px var(--font-family-sans);
      text-anchor: middle;
    }
  `,
})
export class MeasurePicture {
  readonly pic = input.required<MeasurePic>();
  /** What the drawing shows, for a screen reader. */
  readonly label = input('');
  protected readonly arrowId = `ga-mp-arrow-${nextId++}`;
}
