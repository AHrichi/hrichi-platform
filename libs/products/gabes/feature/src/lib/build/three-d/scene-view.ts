import { DOCUMENT } from '@angular/common';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import type { PlanPoint } from '@ah/products/gabes/domain';
import { detectQuality } from '@ah/three/engine/quality';
import type {
  DragPreview,
  ParkSceneController,
  SceneContent,
  ViewPreset,
} from './park-scene';
import { SceneI18n } from './scene-i18n';

/** A key pressed on the 3D view with something selected. */
export type SceneKey = 'left' | 'right' | 'up' | 'down' | 'turn' | 'delete';

let nextId = 0;

/**
 * Hosts the 3D view (ADR-0037, 3D addendum): loads three only when the
 * device can draw it, says so plainly when it can't, and passes taps,
 * drags and keys to the page in plan metres. The page keeps the data and
 * every action also has a button, so nothing needs the 3D view.
 */
@Component({
  selector: 'ga-scene-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[attr.data-state]': 'state()' },
  template: `
    @let v = si.s().view;
    <div class="frame">
      <canvas
        #canvas
        tabindex="0"
        role="application"
        [attr.aria-label]="label()"
        [attr.aria-describedby]="helpId"
        (keydown)="key($event)"
      ></canvas>
      @if (state() !== 'ready') {
        <p class="state" role="status">
          @switch (state()) {
            @case ('loading') {
              {{ v.loading }}
            }
            @case ('off') {
              {{ v.off }}
            }
            @case ('failed') {
              {{ v.failed }}
            }
          }
        </p>
      }
      @if (state() === 'ready') {
        <div class="bar" role="toolbar" [attr.aria-label]="v.views">
          <button
            type="button"
            [attr.aria-pressed]="preset() === 'orbit'"
            (click)="setView('orbit')"
          >
            {{ v.orbit }}
          </button>
          <button
            type="button"
            [attr.aria-pressed]="preset() === 'top'"
            (click)="setView('top')"
          >
            {{ v.top }}
          </button>
          <button
            type="button"
            [attr.aria-pressed]="preset() === 'low'"
            (click)="setView('low')"
          >
            {{ v.low }}
          </button>
          <button type="button" (click)="fit()">{{ v.fit }}</button>
          <span class="group">
            <button
              type="button"
              class="icon"
              [attr.aria-label]="v.turnLeft"
              (click)="orbit(0.3)"
            >
              ⟲
            </button>
            <button
              type="button"
              class="icon"
              [attr.aria-label]="v.turnRight"
              (click)="orbit(-0.3)"
            >
              ⟳
            </button>
            <button
              type="button"
              class="icon"
              [attr.aria-label]="v.zoomOut"
              (click)="zoom(1.25)"
            >
              −
            </button>
            <button
              type="button"
              class="icon"
              [attr.aria-label]="v.zoomIn"
              (click)="zoom(0.8)"
            >
              +
            </button>
          </span>
        </div>
      }
    </div>
    <p class="help" [id]="helpId">{{ v.help }} {{ v.keys }}</p>
  `,
  styleUrl: './scene-view.scss',
})
export class SceneView {
  protected readonly si = inject(SceneI18n);
  readonly content = input.required<SceneContent>();
  readonly label = input.required<string>();
  readonly selected = input<string | null>(null);
  /** Shown as flagged (the pieces a check is about). */
  readonly marked = input<readonly string[]>([]);
  readonly movable = input<(id: string) => boolean>(() => false);
  /** Where a drag goes after snapping; null moves it as it is. */
  readonly dragTo = input<(id: string, to: PlanPoint) => DragPreview | null>(
    () => null,
  );
  readonly picked = output<{ id: string | null; ground: PlanPoint | null }>();
  readonly dropped = output<{ id: string; at: PlanPoint }>();
  readonly keyed = output<SceneKey>();

  protected readonly state = signal<'loading' | 'ready' | 'off' | 'failed'>(
    'loading',
  );
  protected readonly preset = signal<ViewPreset>('orbit');
  protected readonly helpId = `ga-scene-help-${++nextId}`;
  private readonly canvas =
    viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly document = inject(DOCUMENT);
  private controller: ParkSceneController | null = null;
  private destroyed = false;

  constructor() {
    afterNextRender(() => void this.start());
    effect(() => {
      const c = this.content();
      untracked(() => this.controller?.update(c));
    });
    effect(() => {
      const id = this.selected();
      const marked = this.marked();
      untracked(() => this.controller?.select(id, marked));
    });
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      this.controller?.dispose();
      this.controller = null;
    });
  }

  private async start(): Promise<void> {
    const window = this.document.defaultView;
    if (!window) return;
    const tier = detectQuality(window, { essential: true });
    if (tier === 'off') {
      this.state.set('off');
      return;
    }
    try {
      const { createParkScene } = await import('./park-scene');
      if (this.destroyed) return;
      this.controller = createParkScene(
        this.canvas().nativeElement,
        tier,
        this.content(),
        {
          pick: (id, ground) => this.picked.emit({ id, ground }),
          drag: (id, to) => this.dragTo()(id, to),
          drop: (id, at) => this.dropped.emit({ id, at }),
          movable: (id) => this.movable()(id),
        },
      );
      this.controller.select(this.selected(), this.marked());
      this.state.set('ready');
    } catch {
      this.state.set('failed');
    }
  }

  /** The ground under a screen point, or null when it isn't over the view. */
  groundAt(clientX: number, clientY: number): PlanPoint | null {
    const r = this.canvas().nativeElement.getBoundingClientRect();
    const inside =
      clientX >= r.left &&
      clientX <= r.right &&
      clientY >= r.top &&
      clientY <= r.bottom;
    return inside
      ? (this.controller?.groundAt(clientX, clientY) ?? null)
      : null;
  }

  /** The ground in the middle of the view, for an add by tap. */
  centre(): PlanPoint | null {
    return this.controller?.centre() ?? null;
  }

  get ready(): boolean {
    return this.state() === 'ready';
  }

  protected setView(p: ViewPreset): void {
    this.preset.set(p);
    this.controller?.view(p);
  }

  fit(): void {
    this.controller?.fit();
  }

  protected orbit(by: number): void {
    this.controller?.orbit(by, 0);
  }

  protected zoom(by: number): void {
    this.controller?.zoom(by);
  }

  protected key(ev: KeyboardEvent): void {
    const sel = this.selected();
    const arrows: Record<string, SceneKey> = {
      ArrowLeft: 'left',
      ArrowRight: 'right',
      ArrowUp: 'up',
      ArrowDown: 'down',
    };
    const arrow = arrows[ev.key];
    if (sel && arrow) {
      this.keyed.emit(arrow);
    } else if (sel && (ev.key === 'r' || ev.key === 'R')) {
      this.keyed.emit('turn');
    } else if (sel && (ev.key === 'Delete' || ev.key === 'Backspace')) {
      this.keyed.emit('delete');
    } else if (ev.key === 'Escape' && sel) {
      this.picked.emit({ id: null, ground: null });
    } else if (arrow) {
      const step = 0.12;
      if (arrow === 'left') this.controller?.orbit(step, 0);
      if (arrow === 'right') this.controller?.orbit(-step, 0);
      if (arrow === 'up') this.controller?.orbit(0, -step);
      if (arrow === 'down') this.controller?.orbit(0, step);
    } else if (ev.key === '+' || ev.key === '=') {
      this.controller?.zoom(0.85);
    } else if (ev.key === '-' || ev.key === '_') {
      this.controller?.zoom(1.18);
    } else {
      return;
    }
    ev.preventDefault();
  }
}
