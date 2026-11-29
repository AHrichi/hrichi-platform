import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import {
  BOARD_SIZE,
  type BoardItem,
  type BoardOp,
  type BoardState,
  boardSummary,
  type MapSize,
  type Tone,
  warehouseLayout,
} from '@ah/products/lasertag/domain';
import { AhButton } from '@ah/ui';
import { BarqI18n } from '../i18n/barq-i18n';

export type BoardTool = BoardItem['kind'];

const STEP = 25;
const ID_CHARS = 'abcdefghijklmnopqrstuvwxyz0123456789';

function newItemId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return [...bytes].map((b) => ID_CHARS[b % ID_CHARS.length]).join('');
}

/**
 * The tactic board's drawing and controls. Pointer: click the map to
 * place with the chosen tool and side, drag to move. Keyboard: add in the
 * middle, pick an item from the list, move it with the arrow keys, delete
 * it (WCAG 2.5.7: every drag has a single-pointer and keyboard way).
 * Ops go out; the board only changes when the room sends them back.
 */
@Component({
  selector: 'lt-tactic-board',
  imports: [AhButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tactic-board.html',
  styleUrl: './tactic-board.scss',
})
export class TacticBoard {
  protected readonly i18n = inject(BarqI18n);

  readonly size = input.required<MapSize>();
  readonly state = input.required<BoardState>();
  readonly tool = input<BoardTool>('marker');
  readonly tone = input<Tone>('ally');
  readonly disabled = input(false);
  readonly op = output<BoardOp>();

  protected readonly selected = signal<string | null>(null);
  /** Where an item being dragged is, before the room confirms. */
  protected readonly dragging = signal<{
    id: string;
    x: number;
    y: number;
  } | null>(null);
  private dragStart: { x: number; y: number; moved: boolean } | null = null;

  protected readonly layout = computed(() => warehouseLayout(this.size()));
  protected readonly viewBox = computed(
    () => `-0.5 -0.5 ${this.size().widthM + 1} ${this.size().lengthM + 1}`,
  );
  protected readonly items = computed(() => {
    const drag = this.dragging();
    return this.state().items.map((item) =>
      drag && drag.id === item.id ? this.movedTo(item, drag.x, drag.y) : item,
    );
  });
  protected readonly summary = computed(() => {
    const s = boardSummary(this.state());
    const total = (kind: BoardItem['kind']) =>
      this.i18n.num(s[kind].ally + s[kind].enemy + s[kind].objective);
    return this.i18n
      .t()
      .tactics.summary(total('marker'), total('arrow'), total('zone'));
  });
  protected readonly selectedItem = computed(
    () => this.state().items.find((i) => i.id === this.selected()) ?? null,
  );

  /** Metres on the drawing, from the board's 0–1000 grid. */
  protected mx(x: number): number {
    return (x / BOARD_SIZE) * this.size().widthM;
  }
  protected my(y: number): number {
    return (y / BOARD_SIZE) * this.size().lengthM;
  }

  protected describe(item: BoardItem): string {
    const t = this.i18n.t().tactics;
    return t.item(t.tones[item.tone], t.tools[item.kind]);
  }

  protected arrowHead(item: BoardItem & { kind: 'arrow' }): string {
    const x1 = this.mx(item.x);
    const y1 = this.my(item.y);
    const x2 = this.mx(item.x2);
    const y2 = this.my(item.y2);
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const size = 0.9;
    const point = (a: number) =>
      `${x2 - size * Math.cos(angle + a)},${y2 - size * Math.sin(angle + a)}`;
    return `${x2},${y2} ${point(0.5)} ${point(-0.5)}`;
  }

  protected place(event: PointerEvent): void {
    if (this.disabled() || this.dragStart) return;
    const p = this.toBoard(event);
    if (!p) return;
    this.add(p.x, p.y);
  }

  protected addInMiddle(): void {
    this.add(BOARD_SIZE / 2, BOARD_SIZE / 2);
  }

  protected grab(event: PointerEvent, item: BoardItem): void {
    if (this.disabled()) return;
    event.stopPropagation();
    this.selected.set(item.id);
    const p = this.toBoard(event);
    if (!p) return;
    (event.target as Element).setPointerCapture?.(event.pointerId);
    this.dragStart = { x: p.x - item.x, y: p.y - item.y, moved: false };
  }

  protected drag(event: PointerEvent): void {
    const start = this.dragStart;
    const id = this.selected();
    if (!start || !id) return;
    const p = this.toBoard(event);
    if (!p) return;
    start.moved = true;
    this.dragging.set({ id, x: clamp(p.x - start.x), y: clamp(p.y - start.y) });
  }

  protected drop(event: PointerEvent): void {
    event.stopPropagation();
    const drag = this.dragging();
    const moved = this.dragStart?.moved;
    this.dragStart = null;
    this.dragging.set(null);
    if (drag && moved)
      this.op.emit({ op: 'move', id: drag.id, x: drag.x, y: drag.y });
  }

  protected select(item: BoardItem): void {
    this.selected.set(this.selected() === item.id ? null : item.id);
  }

  protected nudge(event: KeyboardEvent, item: BoardItem): void {
    const step = event.shiftKey ? STEP * 4 : STEP;
    // The drawing is left to right in every language, so the arrows are too.
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    const move = moves[event.key];
    if (move) {
      event.preventDefault();
      this.selected.set(item.id);
      this.op.emit({
        op: 'move',
        id: item.id,
        x: clamp(item.x + move[0]),
        y: clamp(item.y + move[1]),
      });
    } else if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      this.remove(item);
    }
  }

  protected remove(item: BoardItem): void {
    this.op.emit({ op: 'remove', id: item.id });
    if (this.selected() === item.id) this.selected.set(null);
  }

  protected clear(): void {
    if (globalThis.confirm?.(this.i18n.t().tactics.clearConfirm) === false)
      return;
    this.op.emit({ op: 'clear' });
    this.selected.set(null);
  }

  private add(x: number, y: number): void {
    const id = newItemId();
    const tone = this.tone();
    const px = clamp(Math.round(x));
    const py = clamp(Math.round(y));
    const item: BoardItem =
      this.tool() === 'arrow'
        ? { id, kind: 'arrow', tone, x: px, y: py, x2: clamp(px + 150), y2: py }
        : this.tool() === 'zone'
          ? {
              id,
              kind: 'zone',
              tone,
              x: Math.min(px, BOARD_SIZE - 120),
              y: Math.min(py, BOARD_SIZE - 120),
              w: 120,
              h: 120,
            }
          : { id, kind: 'marker', tone, x: px, y: py };
    this.selected.set(id);
    this.op.emit({ op: 'add', item });
  }

  private movedTo(item: BoardItem, x: number, y: number): BoardItem {
    if (item.kind === 'arrow') {
      return {
        ...item,
        x,
        y,
        x2: clamp(item.x2 + x - item.x),
        y2: clamp(item.y2 + y - item.y),
      };
    }
    return { ...item, x, y };
  }

  /** The pointer's place on the 0–1000 grid. */
  private toBoard(event: PointerEvent): { x: number; y: number } | null {
    const svg = (event.currentTarget as Element | null)?.closest?.('svg');
    if (!svg) return null;
    const box = svg.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) return null;
    const { widthM, lengthM } = this.size();
    // The viewBox has half a metre around the floor on every side.
    const metresX =
      ((event.clientX - box.left) / box.width) * (widthM + 1) - 0.5;
    const metresY =
      ((event.clientY - box.top) / box.height) * (lengthM + 1) - 0.5;
    return {
      x: clamp((metresX / widthM) * BOARD_SIZE),
      y: clamp((metresY / lengthM) * BOARD_SIZE),
    };
  }
}

function clamp(n: number): number {
  return Math.max(0, Math.min(BOARD_SIZE, Math.round(n)));
}
