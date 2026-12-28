import {
  ChangeDetectionStrategy,
  Component,
  computed,
  type ElementRef,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import {
  BASE_M,
  baseCentre,
  doorSegment,
  type Piece,
  pieceBox,
  type Point,
} from '@ah/products/lasertag/domain';
import {
  baseBox,
  pieceAt,
  pieceUnder,
  samePiece,
  turned,
} from '@ah/products/lasertag/domain/arena';
import { ArenaDesk, type Picked } from './arena-desk';

export type ArenaTool = 'move' | 'wall' | 'tower' | 'low' | 'door' | 'erase';

/** Room around the fence, for the ways out and the sizes. */
const MARGIN_M = 1.4;
/** A finger covers about this many pixels around the point it presses. */
const FINGER_PX = 14;
/** How near the fence a press means a way out. */
const FENCE_REACH_M = 1.5;

/**
 * The drawing people change with a finger or a mouse. Pressing the floor
 * does what the chosen tool says; pressing a thing picks it, and dragging it
 * moves it, whatever the tool. Everything here can also be done with the
 * page's buttons and list (WCAG 2.5.7). The drawing stays left to right in
 * every language (ADR-0018).
 */
@Component({
  selector: 'lt-arena-canvas',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './arena-canvas.html',
  styleUrl: './arena-canvas.scss',
})
export class ArenaCanvas {
  protected readonly desk = inject(ArenaDesk);

  readonly tool = input.required<ArenaTool>();
  /** How the next wall runs. */
  readonly turn = input<Piece['turn']>('v');
  /** Places to look at: what a check found. */
  readonly marks = input<readonly Point[]>([]);
  readonly label = input.required<string>();
  /** Nothing could go there. */
  readonly refused = output<void>();
  /** Something changed, or was picked: whatever was said is old. */
  readonly touched = output<void>();

  private readonly svg = viewChild.required<ElementRef<SVGSVGElement>>('svg');
  private press: {
    readonly pointer: number;
    readonly from: Point;
    /** Where the picked thing stood. */
    readonly start: Point | null;
  } | null = null;
  /** Where the thing being dragged would land. */
  private readonly drop = signal<Point | null>(null);

  protected readonly plan = this.desk.plan;
  protected readonly baseM = BASE_M;
  protected readonly viewBox = computed(() => {
    const { widthM, lengthM } = this.plan();
    return `${-MARGIN_M} ${-MARGIN_M} ${widthM + 2 * MARGIN_M} ${lengthM + 2 * MARGIN_M}`;
  });
  /** One line a metre, so a size can be counted. */
  protected readonly grid = computed(() => {
    const { widthM, lengthM } = this.plan();
    let path = '';
    for (let x = 1; x < widthM; x++) path += `M${x} 0V${lengthM}`;
    for (let y = 1; y < lengthM; y++) path += `M0 ${y}H${widthM}`;
    return path;
  });
  protected readonly doors = computed(() => {
    const plan = this.plan();
    return plan.doors.map((door) => {
      const { a, b } = doorSegment(plan, door);
      const at = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const out = { n: 0, e: 90, s: 180, w: 270 }[door.side];
      return { a, b, arrow: `translate(${at.x} ${at.y}) rotate(${out})` };
    });
  });
  protected readonly pieces = computed(() => {
    const plan = this.plan();
    const picked = this.desk.picked();
    const piece = picked && typeof picked !== 'string' ? picked : null;
    const twin = piece && this.desk.fair() ? turned(piece, plan) : null;
    return plan.pieces.map((p) => ({
      ...pieceBox(p),
      kind: p.kind,
      key: `${p.kind}${p.x}-${p.y}${p.turn}`,
      picked: piece !== null && samePiece(p, piece),
      twin: twin !== null && samePiece(p, twin),
    }));
  });
  protected readonly bases = computed(() => {
    const plan = this.plan();
    return (['red', 'blue'] as const).map((team) => ({
      team,
      ...plan[team],
      centre: baseCentre(plan[team]),
      picked: this.desk.picked() === team,
    }));
  });
  /** The dragged thing's shadow, and whether there is room for it. */
  protected readonly ghost = computed(() => {
    const at = this.drop();
    const picked = this.desk.picked();
    if (!at || !picked) return null;
    const box =
      typeof picked === 'string' ? baseBox(at) : pieceBox({ ...picked, ...at });
    return { ...box, fits: this.desk.fits(at) };
  });

  private toFloor(event: PointerEvent): Point | null {
    // The drawing is moved and scaled, never turned.
    const matrix = this.svg().nativeElement.getScreenCTM?.();
    return matrix
      ? {
          x: (event.clientX - matrix.e) / matrix.a,
          y: (event.clientY - matrix.f) / matrix.d,
        }
      : null;
  }

  /** How many metres a finger covers at this size. */
  private finger(): number {
    const pxPerM = this.svg().nativeElement.getScreenCTM?.()?.a ?? 0;
    return pxPerM > 0 ? FINGER_PX / pxPerM : 0.5;
  }

  private thingAt(p: Point): Picked {
    const plan = this.plan();
    // While placing, only a press right on a thing picks it.
    const placing = this.tool() !== 'move' && this.tool() !== 'erase';
    const reach = placing ? 0.3 : Math.max(0.45, Math.min(1.2, this.finger()));
    const index = pieceAt(plan, p, reach);
    if (index >= 0) return plan.pieces[index];
    for (const team of ['red', 'blue'] as const) {
      const { x, y } = plan[team];
      if (p.x >= x && p.x <= x + BASE_M && p.y >= y && p.y <= y + BASE_M) {
        return team;
      }
    }
    return null;
  }

  protected down(event: PointerEvent): void {
    if (this.press || event.button !== 0) return;
    const from = this.toFloor(event);
    if (!from) return;
    const thing = this.tool() === 'door' ? null : this.thingAt(from);
    if (thing) {
      this.desk.pick(thing);
      this.touched.emit();
      this.svg().nativeElement.setPointerCapture?.(event.pointerId);
    }
    const start = typeof thing === 'string' ? this.plan()[thing] : thing;
    this.press = {
      pointer: event.pointerId,
      from,
      start: start && { x: start.x, y: start.y },
    };
    // The arrow keys then move what was picked.
    this.svg().nativeElement.focus?.({ preventScroll: true });
  }

  protected move(event: PointerEvent): void {
    const press = this.press;
    if (!press?.start || press.pointer !== event.pointerId) return;
    if (this.tool() === 'erase') return;
    const p = this.toFloor(event);
    if (!p) return;
    const at = {
      x: press.start.x + Math.round(p.x - press.from.x),
      y: press.start.y + Math.round(p.y - press.from.y),
    };
    const still = at.x === press.start.x && at.y === press.start.y;
    this.drop.set(still ? null : at);
  }

  protected up(event: PointerEvent): void {
    const press = this.press;
    if (press?.pointer !== event.pointerId) return;
    const drop = this.drop();
    this.cancel();
    if (drop) this.answer(this.desk.moveTo(drop));
    else if (!press.start) this.place(press.from);
    else if (this.tool() === 'erase') this.erase();
  }

  /** The page scrolled, or the finger left: nothing happened. */
  protected cancel(): void {
    this.press = null;
    this.drop.set(null);
  }

  private erase(): void {
    // A base can move, not go.
    this.answer(this.desk.remove());
  }

  private answer(done: boolean): void {
    if (done) this.touched.emit();
    else this.refused.emit();
  }

  private place(p: Point): void {
    const plan = this.plan();
    const tool = this.tool();
    if (tool === 'move' || tool === 'erase') {
      this.desk.pick(null);
      this.touched.emit();
      return;
    }
    if (tool === 'door') {
      const near = Math.min(
        Math.abs(p.x),
        Math.abs(p.y),
        Math.abs(plan.widthM - p.x),
        Math.abs(plan.lengthM - p.y),
      );
      this.answer(near <= FENCE_REACH_M && this.desk.door(p));
      return;
    }
    const outside =
      p.x < 0 || p.y < 0 || p.x > plan.widthM || p.y > plan.lengthM;
    this.answer(
      !outside && this.desk.add(pieceUnder(tool, this.turn(), p, plan)),
    );
  }
}
