import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  signal,
} from '@angular/core';

export interface TrayItem {
  readonly id: string;
  readonly label: string;
  /** A line drawing on a 24-unit grid. */
  readonly icon: string;
  readonly group: string;
}

export interface TrayGroup {
  readonly id: string;
  readonly label: string;
}

interface Ghost {
  readonly item: TrayItem;
  readonly x: number;
  readonly y: number;
  readonly startX: number;
  readonly startY: number;
  readonly dragging: boolean;
  /** The row scrolls sideways: a sideways move scrolls, not drags. */
  readonly scrolls: boolean;
}

const START_PX = 10;

/**
 * Things to add to the 3D view (ADR-0037, 3D addendum), in groups. Drag
 * one onto the view to put it where it's dropped, or tap it to add it in
 * the middle of the view: the page decides what a drop or a tap does.
 */
@Component({
  selector: 'ga-drop-tray',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (g of shown(); track g.group.id) {
      <section class="group" [attr.aria-label]="g.group.label">
        <h3>{{ g.group.label }}</h3>
        <ul>
          @for (item of g.items; track item.id) {
            <li>
              <button
                type="button"
                class="item"
                [disabled]="disabled()"
                (pointerdown)="down($event, item)"
                (pointermove)="move($event)"
                (pointerup)="up($event)"
                (pointercancel)="ghost.set(null)"
                (keydown.enter)="tap($event, item)"
                (keydown.space)="tap($event, item)"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                  <path [attr.d]="item.icon" />
                </svg>
                <span>{{ item.label }}</span>
              </button>
            </li>
          }
        </ul>
      </section>
    }
    @if (ghost(); as g) {
      @if (g.dragging) {
        <div
          class="ghost"
          aria-hidden="true"
          [style.left.px]="g.x"
          [style.top.px]="g.y"
        >
          <svg viewBox="0 0 24 24"><path [attr.d]="g.item.icon" /></svg>
          {{ g.item.label }}
        </div>
      }
    }
  `,
  styleUrl: './drop-tray.scss',
})
export class DropTray {
  readonly items = input.required<readonly TrayItem[]>();
  readonly groups = input.required<readonly TrayGroup[]>();
  readonly disabled = input(false);
  /** Let go at a screen point (the page checks it is over the view). */
  readonly dropped = output<{
    id: string;
    clientX: number;
    clientY: number;
  }>();
  readonly tapped = output<string>();

  protected readonly ghost = signal<Ghost | null>(null);
  protected readonly shown = computed(() =>
    this.groups()
      .map((group) => ({
        group,
        items: this.items().filter((i) => i.group === group.id),
      }))
      .filter((g) => g.items.length > 0),
  );

  protected down(ev: PointerEvent, item: TrayItem): void {
    if (ev.button !== 0) return;
    const el = ev.currentTarget as HTMLElement;
    el.setPointerCapture?.(ev.pointerId);
    // The chip's row, or on a phone the whole tray, may scroll sideways.
    const rows = [el.closest('ul'), el.closest('ga-drop-tray')];
    this.ghost.set({
      item,
      x: ev.clientX,
      y: ev.clientY,
      startX: ev.clientX,
      startY: ev.clientY,
      dragging: false,
      scrolls: rows.some((r) => !!r && r.scrollWidth > r.clientWidth + 1),
    });
  }

  protected move(ev: PointerEvent): void {
    const g = this.ghost();
    if (!g) return;
    if (!g.dragging) {
      const dx = ev.clientX - g.startX;
      const dy = ev.clientY - g.startY;
      if (Math.hypot(dx, dy) < START_PX) return;
      // On a row that scrolls sideways, a sideways swipe scrolls it.
      if (g.scrolls && Math.abs(dx) > Math.abs(dy)) {
        this.ghost.set(null);
        return;
      }
    }
    this.ghost.set({ ...g, x: ev.clientX, y: ev.clientY, dragging: true });
  }

  protected up(ev: PointerEvent): void {
    const g = this.ghost();
    this.ghost.set(null);
    if (!g) return;
    if (g.dragging) {
      this.dropped.emit({
        id: g.item.id,
        clientX: ev.clientX,
        clientY: ev.clientY,
      });
      return;
    }
    if (Math.hypot(ev.clientX - g.startX, ev.clientY - g.startY) < START_PX) {
      this.tapped.emit(g.item.id);
    }
  }

  protected tap(ev: Event, item: TrayItem): void {
    ev.preventDefault();
    this.tapped.emit(item.id);
  }
}
