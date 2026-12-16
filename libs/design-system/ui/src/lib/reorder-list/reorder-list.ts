import {
  ChangeDetectionStrategy,
  Component,
  contentChild,
  ElementRef,
  input,
  model,
  signal,
  TemplateRef,
  viewChildren,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';

/** What a row's template gets: the item and its place. */
export interface ReorderContext<T> {
  readonly $implicit: T;
  readonly index: number;
}

/**
 * A list whose order matters, put in order three ways:
 * - drag a row by its handle (mouse, pen or touch);
 * - with the handle focused, the up and down arrow keys move the row;
 * - the up and down buttons on each row.
 * Every move is announced in a polite live region. Rows are drawn by the
 * `<ng-template>` given as content (context: the item and its index).
 */
@Component({
  selector: 'ah-reorder-list',
  imports: [NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './reorder-list.html',
  styleUrl: './reorder-list.scss',
})
export class ReorderList<T> {
  readonly items = model.required<readonly T[]>();
  /** Accessible name of the list. */
  readonly label = input.required<string>();
  /** A row's name, for the buttons and the announcement. */
  readonly itemLabel = input<(item: T) => string>((item) => String(item));
  readonly moveUpLabel = input('Move up');
  readonly moveDownLabel = input('Move down');
  readonly dragLabel = input('Drag to reorder, or use the arrow keys');
  readonly movedMessage = input<(label: string, position: number) => string>(
    (label, position) => `${label}: position ${position}`,
  );

  protected readonly row =
    contentChild<TemplateRef<ReorderContext<T>>>(TemplateRef);
  private readonly rows = viewChildren<ElementRef<HTMLElement>>('rowEl');
  private readonly handles = viewChildren<ElementRef<HTMLElement>>('handle');

  protected readonly announcement = signal('');
  /** While dragging: the row picked up and where it would land. */
  protected readonly dragFrom = signal<number | null>(null);
  protected readonly dragTo = signal<number | null>(null);

  protected name(item: T): string {
    return this.itemLabel()(item);
  }

  move(from: number, to: number): void {
    const list = [...this.items()];
    if (from === to || from < 0 || from >= list.length) return;
    const target = Math.max(0, Math.min(list.length - 1, to));
    const [item] = list.splice(from, 1);
    list.splice(target, 0, item as T);
    this.items.set(list);
    this.announcement.set(
      this.movedMessage()(this.name(item as T), target + 1),
    );
  }

  protected onHandleKey(event: KeyboardEvent, index: number): void {
    const step =
      event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0;
    if (step === 0) return;
    event.preventDefault();
    const to = index + step;
    if (to < 0 || to >= this.items().length) return;
    this.move(index, to);
    // Keep the focus on the moved row's handle.
    setTimeout(() => this.handles()[to]?.nativeElement.focus());
  }

  protected onPointerDown(event: PointerEvent, index: number): void {
    if (event.button !== 0) return;
    const handle = event.currentTarget as HTMLElement;
    handle.setPointerCapture?.(event.pointerId);
    this.dragFrom.set(index);
    this.dragTo.set(index);
    event.preventDefault();
  }

  protected onPointerMove(event: PointerEvent): void {
    if (this.dragFrom() === null) return;
    const rows = this.rows().map((r) =>
      r.nativeElement.getBoundingClientRect(),
    );
    let to = rows.length - 1;
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i] as DOMRect;
      if (event.clientY < r.top + r.height / 2) {
        to = i;
        break;
      }
    }
    this.dragTo.set(to);
  }

  protected onPointerUp(): void {
    const from = this.dragFrom();
    const to = this.dragTo();
    this.dragFrom.set(null);
    this.dragTo.set(null);
    if (from !== null && to !== null) this.move(from, to);
  }
}
