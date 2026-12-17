import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import {
  type ClimbWall,
  holdBox,
  holdPath,
  isVolume,
  LOOSE_HOLD_COLOUR,
  ROUTE_COLOURS,
  sheetSeams,
  snapToGrid,
  wallGridSize,
  type WallHold,
} from '@ah/products/gabes/domain/howto';

/** Plywood, as drawn: the wall's own colour, data like a hold's. */
const PLYWOOD = '#E9D3A9';
/** Room round the face for the metre marks, m. */
const PAD = 0.35;
/** A press that moves less than this is a tap, px. */
const TAP_PX = 6;

export interface HoldMove {
  readonly id: string;
  readonly at: { readonly x: number; readonly y: number };
}

interface Drag {
  readonly id: string;
  readonly pointer: number;
  readonly startX: number;
  readonly startY: number;
  readonly moved: boolean;
  readonly at: { readonly x: number; readonly y: number };
}

/**
 * A climbing wall seen from the front: the plywood, its sheet joins, the
 * T-nut grid and the holds in their route colours, a metre scale up the
 * side. Interactive, it places a hold where the face is tapped, drags a
 * hold to the nearest T-nut, and works from the keyboard (each hold is a
 * button). Otherwise it is a picture, for the list of walls.
 */
@Component({
  selector: 'ga-wall-drawing',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let w = wall();
    <svg
      #svg
      [attr.viewBox]="viewBox()"
      [attr.role]="interactive() ? 'group' : 'img'"
      [attr.aria-label]="label()"
      [class.live]="interactive()"
      (pointerdown)="faceDown($event)"
      (pointermove)="pointerMove($event)"
      (pointerup)="pointerUp($event)"
      (pointercancel)="pointerCancel()"
    >
      <defs>
        <pattern
          [attr.id]="patternId"
          patternUnits="userSpaceOnUse"
          x="0"
          [attr.y]="w.heightM"
          [attr.width]="w.gridM"
          [attr.height]="w.pattern === 'staggered' ? w.gridM * 2 : w.gridM"
        >
          <circle
            class="nut"
            [attr.cx]="w.gridM / 2"
            [attr.cy]="w.pattern === 'staggered' ? w.gridM * 1.5 : w.gridM / 2"
            [attr.r]="nutR()"
          />
          @if (w.pattern === 'staggered') {
            <circle
              class="nut"
              [attr.cx]="w.gridM"
              [attr.cy]="w.gridM / 2"
              [attr.r]="nutR()"
            />
          }
        </pattern>
      </defs>
      <rect
        class="face"
        x="0"
        y="0"
        [attr.width]="w.widthM"
        [attr.height]="w.heightM"
        [attr.fill]="plywood"
      />
      <rect
        aria-hidden="true"
        x="0"
        [attr.y]="grid().y"
        [attr.width]="grid().w"
        [attr.height]="grid().h"
        [attr.fill]="'url(#' + patternId + ')'"
      />
      @for (x of seams().xs; track x) {
        <line
          class="seam"
          [attr.x1]="x"
          y1="0"
          [attr.x2]="x"
          [attr.y2]="w.heightM"
        />
      }
      @for (y of seams().ys; track y) {
        <line
          class="seam"
          x1="0"
          [attr.y1]="w.heightM - y"
          [attr.x2]="w.widthM"
          [attr.y2]="w.heightM - y"
        />
      }
      <line
        class="ground"
        [attr.x1]="-pad"
        [attr.y1]="w.heightM"
        [attr.x2]="w.widthM + pad"
        [attr.y2]="w.heightM"
      />
      @for (m of metres(); track m) {
        <g aria-hidden="true">
          <line
            class="tick"
            [attr.x1]="-0.08"
            [attr.y1]="w.heightM - m"
            x2="0"
            [attr.y2]="w.heightM - m"
          />
          <text
            class="mark"
            [attr.x]="-0.1"
            [attr.y]="w.heightM - m"
            [attr.font-size]="fontM()"
            text-anchor="end"
            dominant-baseline="middle"
          >
            {{ m }}
          </text>
        </g>
      }
      @for (h of drawn(); track h.hold.id) {
        <g
          class="hold"
          [attr.transform]="h.transform"
          [attr.role]="interactive() ? 'button' : null"
          [attr.tabindex]="interactive() ? 0 : null"
          [attr.aria-label]="interactive() ? holdLabel()(h.hold) : null"
          [attr.aria-pressed]="interactive() ? h.hold.id === selected() : null"
          [attr.aria-hidden]="interactive() ? null : 'true'"
          [attr.data-volume]="h.volume ? '' : null"
          [attr.data-dim]="h.dim ? '' : null"
          [attr.data-selected]="h.hold.id === selected() ? '' : null"
          [attr.data-marked]="h.marked ? '' : null"
          (pointerdown)="holdDown($event, h.hold)"
          (keydown)="holdKey($event, h.hold)"
          (focus)="focused.emit(h.hold.id)"
        >
          @if (h.hold.id === selected() || h.marked) {
            <circle class="ring" cx="0" cy="0" [attr.r]="h.ring" />
          }
          <path
            [attr.d]="h.path"
            [attr.fill]="h.colour"
            [attr.transform]="'rotate(' + h.hold.turn + ') scale(0.01)'"
          />
          @if (h.hold.role === 'start') {
            <path
              class="tape"
              [attr.d]="
                'M' + -h.ring * 0.7 + ' ' + h.ring * 1.15 + 'h' + h.ring * 1.4
              "
            />
          } @else if (h.hold.role === 'top') {
            <path
              class="tape"
              [attr.d]="
                'M' +
                -h.ring * 0.7 +
                ' ' +
                -h.ring * 1.15 +
                'h' +
                h.ring * 1.4 +
                'M0 ' +
                -h.ring * 1.15 +
                'v' +
                -h.ring * 0.6
              "
            />
          }
        </g>
      }
    </svg>
  `,
  styles: `
    :host {
      display: block;
    }
    svg {
      display: block;
      inline-size: 100%;
      block-size: auto;
      touch-action: pan-x pan-y pinch-zoom;
      user-select: none;
    }
    .face {
      stroke: var(--color-border-strong);
      stroke-width: 0.02;
    }
    .live .face {
      cursor: crosshair;
    }
    .nut {
      fill: var(--color-text-muted);
      opacity: 0.55;
    }
    .seam {
      stroke: var(--color-text-muted);
      stroke-width: 0.012;
      stroke-dasharray: 0.06 0.05;
    }
    .ground {
      stroke: var(--color-text-default);
      stroke-width: 0.04;
    }
    .tick {
      stroke: var(--color-text-muted);
      stroke-width: 0.012;
    }
    .mark {
      fill: var(--color-text-muted);
    }
    .hold path:not(.tape) {
      stroke: var(--color-text-default);
      stroke-width: 1.5px;
      vector-effect: non-scaling-stroke;
    }
    .hold[data-volume] path:not(.tape) {
      opacity: 0.85;
    }
    .hold[data-dim] {
      opacity: 0.25;
    }
    .live .hold {
      cursor: grab;
      touch-action: none;
    }
    .hold:focus {
      outline: none;
    }
    .hold:focus-visible .ring,
    .hold[data-selected] .ring {
      fill: none;
      stroke: var(--color-accent-default);
      stroke-width: 3px;
      vector-effect: non-scaling-stroke;
      stroke-dasharray: 4 3;
    }
    .hold[data-marked]:not([data-selected]) .ring {
      fill: none;
      stroke: var(--color-danger-default);
      stroke-width: 3px;
      vector-effect: non-scaling-stroke;
    }
    .tape {
      fill: none;
      stroke: var(--color-text-default);
      stroke-width: 3px;
      vector-effect: non-scaling-stroke;
      stroke-linecap: round;
    }
    @media (prefers-reduced-motion: no-preference) {
      .hold {
        transition: opacity var(--motion-duration-fast);
      }
    }
  `,
})
export class WallDrawing {
  readonly wall = input.required<ClimbWall>();
  readonly label = input.required<string>();
  readonly interactive = input(false);
  readonly selected = input<string | null>(null);
  /** Only this route's holds at full strength. */
  readonly only = input<string | null>(null);
  /** Holds a check is about, ringed. */
  readonly marked = input<readonly string[]>([]);
  readonly holdLabel = input<(h: WallHold) => string>(() => '');

  /** A tap on the face, in metres on the wall (not snapped). */
  readonly tapped = output<{ x: number; y: number }>();
  readonly picked = output<string | null>();
  readonly moved = output<HoldMove>();
  readonly turned = output<string>();
  readonly removed = output<string>();
  readonly focused = output<string>();

  protected readonly plywood = PLYWOOD;
  protected readonly pad = PAD;
  protected readonly patternId = `nuts-${Math.random().toString(36).slice(2, 8)}`;
  private readonly svg = viewChild<ElementRef<SVGSVGElement>>('svg');
  private readonly drag = signal<Drag | null>(null);
  private face: {
    pointer: number;
    x: number;
    y: number;
    moved: boolean;
  } | null = null;

  protected readonly viewBox = computed(() => {
    const w = this.wall();
    return `${-PAD} ${-0.15} ${w.widthM + PAD + 0.15} ${w.heightM + 0.3}`;
  });
  protected readonly nutR = computed(() =>
    Math.min(0.012, this.wall().gridM * 0.08),
  );
  protected readonly fontM = computed(() =>
    Math.max(0.1, Math.min(0.2, this.wall().heightM / 40)),
  );
  protected readonly seams = computed(() => sheetSeams(this.wall()));
  /** The T-nuts' area: from the foot up, as many rows as fit. */
  protected readonly grid = computed(() => {
    const w = this.wall();
    const { cols, rows } = wallGridSize(w);
    const g = w.gridM;
    const h = rows * g;
    return {
      y: w.heightM - h,
      h,
      w: w.pattern === 'staggered' ? cols * g - g / 4 : cols * g,
    };
  });
  protected readonly metres = computed(() => {
    const out: number[] = [];
    const step = this.wall().heightM > 12 ? 2 : 1;
    for (let m = 0; m <= this.wall().heightM + 1e-9; m += step) out.push(m);
    return out;
  });

  protected readonly drawn = computed(() => {
    const w = this.wall();
    const d = this.drag();
    const only = this.only();
    const marked = new Set(this.marked());
    const colours = new Map(
      w.routes.map((r) => [r.id, ROUTE_COLOURS[r.colour]]),
    );
    return (
      w.holds
        .map((hold) => {
          const at = d?.id === hold.id && d.moved ? d.at : hold;
          const volume = isVolume(hold, w.shapes);
          const path = holdPath(hold, w.shapes);
          return {
            hold,
            volume,
            path,
            colour:
              (hold.routeId && colours.get(hold.routeId)) || LOOSE_HOLD_COLOUR,
            transform: `translate(${at.x} ${w.heightM - at.y})`,
            ring: this.ringOf(hold),
            dim: !!only && hold.routeId !== only,
            marked: marked.has(hold.id),
          };
        })
        // Volumes under the holds bolted on them.
        .sort((a, b) => Number(b.volume) - Number(a.volume))
    );
  });

  /** A ring just outside the hold, whatever its turn, m. */
  private ringOf(hold: WallHold): number {
    const b = holdBox(hold, this.wall().shapes);
    return Math.hypot(b.w, b.h) / 200 + 0.03;
  }

  /** A pointer's place on the wall, m (y up from the foot). */
  private toWall(event: PointerEvent): { x: number; y: number } | null {
    const svg = this.svg()?.nativeElement;
    const ctm = svg?.getScreenCTM();
    if (!svg || !ctm) return null;
    const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(
      ctm.inverse(),
    );
    return { x: p.x, y: this.wall().heightM - p.y };
  }

  protected holdDown(event: PointerEvent, hold: WallHold): void {
    if (!this.interactive() || event.button > 0) return;
    event.stopPropagation();
    event.preventDefault();
    this.svg()?.nativeElement.setPointerCapture(event.pointerId);
    this.picked.emit(hold.id);
    (event.currentTarget as SVGGElement | null)?.focus?.();
    this.drag.set({
      id: hold.id,
      pointer: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      moved: false,
      at: { x: hold.x, y: hold.y },
    });
  }

  protected faceDown(event: PointerEvent): void {
    if (!this.interactive() || event.button > 0) return;
    this.face = {
      pointer: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      moved: false,
    };
  }

  protected pointerMove(event: PointerEvent): void {
    const d = this.drag();
    if (d && d.pointer === event.pointerId) {
      const far =
        Math.hypot(event.clientX - d.startX, event.clientY - d.startY) > TAP_PX;
      const p = this.toWall(event);
      if (!p || (!far && !d.moved)) return;
      this.drag.set({ ...d, moved: true, at: snapToGrid(this.wall(), p) });
      return;
    }
    const f = this.face;
    if (
      f &&
      f.pointer === event.pointerId &&
      Math.hypot(event.clientX - f.x, event.clientY - f.y) > TAP_PX
    ) {
      f.moved = true;
    }
  }

  protected pointerUp(event: PointerEvent): void {
    const d = this.drag();
    if (d && d.pointer === event.pointerId) {
      this.drag.set(null);
      if (d.moved) this.moved.emit({ id: d.id, at: d.at });
      return;
    }
    const f = this.face;
    this.face = null;
    if (!f || f.pointer !== event.pointerId || f.moved) return;
    const p = this.toWall(event);
    if (!p) return;
    const w = this.wall();
    if (p.x < 0 || p.x > w.widthM || p.y < 0 || p.y > w.heightM) {
      this.picked.emit(null);
      return;
    }
    this.tapped.emit(p);
  }

  protected pointerCancel(): void {
    this.drag.set(null);
    this.face = null;
  }

  /** Arrows move a hold one T-nut; R turns it; Delete removes it. */
  protected holdKey(event: KeyboardEvent, hold: WallHold): void {
    if (!this.interactive()) return;
    const w = this.wall();
    const g = w.gridM;
    const step: Record<string, [number, number]> = {
      ArrowLeft: [-g, 0],
      ArrowRight: [g, 0],
      ArrowUp: [0, g],
      ArrowDown: [0, -g],
    };
    const s = step[event.key];
    if (s) {
      event.preventDefault();
      this.picked.emit(hold.id);
      this.moved.emit({
        id: hold.id,
        at: snapToGrid(w, { x: hold.x + s[0], y: hold.y + s[1] }),
      });
      return;
    }
    switch (event.key) {
      case 'Enter':
      case ' ':
        event.preventDefault();
        this.picked.emit(hold.id);
        return;
      case 'r':
      case 'R':
        event.preventDefault();
        this.turned.emit(hold.id);
        return;
      case 'Delete':
      case 'Backspace':
        event.preventDefault();
        this.removed.emit(hold.id);
        return;
      case 'Escape':
        this.picked.emit(null);
        return;
    }
  }
}
