import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  DOCUMENT,
  effect,
  type ElementRef,
  inject,
  input,
  output,
  untracked,
  viewChild,
} from '@angular/core';
import type { Decision, Vehicle, World } from '@ah/products/code-route/domain';
import type { SceneModule } from '@ah/three/engine';
import { SceneHost } from '@ah/three/angular';
import { AhButton, injectReducedMotion } from '@ah/ui';
import { RouteI18n } from '../i18n/route-i18n';
import { type CameraView, ProgressStore, VIEWS } from '../state/progress-store';
import { CrIcon } from '../ui/icon';
import { WholeScreen } from '../ui/whole-screen';
import { Dashboard } from './dashboard';
import { DriveControls } from './drive-controls';
import { DriveSession } from './drive-session';
import { EngineSound } from './engine-sound';
import { RoadMap } from './road-map';
import type { DriveSceneParams } from './scene/drive-scene';

export interface Driven {
  readonly decisions: readonly Decision[];
  readonly seconds: number;
  /** The careful driver was at the wheel: it doesn't count. */
  readonly watched: boolean;
}

/** Things that keep their own keys when they have the focus. */
const OWN_KEYS = 'a, button, input, select, textarea, summary, [role="radio"]';

/** The road, the car and its controls, from the start line to the end. */
@Component({
  selector: 'cr-simulator',
  imports: [AhButton, CrIcon, Dashboard, DriveControls, RoadMap, SceneHost],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './simulator.html',
  styleUrl: './simulator.scss',
  host: {
    '(document:keydown)': 'keyDown($event)',
    '(document:keyup)': 'keyUp($event)',
    '(document:visibilitychange)': 'hidden()',
    '(window:blur)': 'pause()',
  },
})
export class Simulator {
  protected readonly i18n = inject(RouteI18n);
  protected readonly progress = inject(ProgressStore);
  private readonly document = inject(DOCUMENT);
  private readonly calm = injectReducedMotion();

  readonly world = input.required<World>();
  readonly vehicle = input.required<Vehicle>();
  readonly title = input.required<string>();
  readonly goal = input.required<string>();
  readonly tips = input<readonly string[]>([]);
  /** The careful driver can show this one. */
  readonly canWatch = input(true);
  readonly driven = output<Driven>();
  readonly again = output();
  readonly left = output();

  private readonly stage = viewChild.required<ElementRef<HTMLElement>>('stage');
  private readonly scene = viewChild(SceneHost);
  protected readonly flat = computed(
    () => this.scene()?.unavailable() ?? false,
  );
  private readonly sound = new EngineSound();

  /** Made once: a new drive is a new simulator. */
  protected readonly session = computed(() => {
    const world = this.world();
    const vehicle = this.vehicle();
    return untracked(
      () =>
        new DriveSession(
          world,
          vehicle,
          this.progress.easyClutch(),
          {
            picture: (frame) => this.sound.update(frame, vehicle),
            done: (session) => this.finish(session),
          },
          () => this.flat(),
        ),
    );
  });
  protected readonly params = computed<DriveSceneParams>(() => {
    const session = this.session();
    return {
      world: session.world,
      vehicle: session.vehicle,
      view: this.progress.view(),
      frame: () => session.drive.frame(),
      look: () => session.input.look,
      calm: this.calm(),
    };
  });
  protected readonly load = (): Promise<SceneModule<DriveSceneParams>> =>
    import('./scene/drive-scene');
  protected readonly sides = [
    { look: 1, name: 'lookLeft', icon: 'left' },
    { look: -1, name: 'lookRight', icon: 'right' },
  ] as const;
  /** From the start to the end the road takes the whole screen. */
  protected readonly whole = computed(() =>
    ['running', 'paused'].includes(this.session().state()),
  );

  constructor() {
    const screen = inject(WholeScreen);
    effect(() => screen.on.set(this.whole()));
    inject(DestroyRef).onDestroy(() => {
      screen.on.set(false);
      this.session().stop();
      this.sound.stop();
    });
    afterNextRender(() => this.focusRoad());
  }

  protected focusRoad(): void {
    this.stage().nativeElement.focus({ preventScroll: true });
  }

  protected start(watch: boolean): void {
    if (this.progress.sound()) this.sound.start(this.vehicle());
    this.session().start(watch);
    this.focusRoad();
  }
  protected resume(): void {
    this.session().resume();
    this.focusRoad();
  }
  protected takeOver(): void {
    this.session().takeOver();
    this.focusRoad();
  }
  protected pause(): void {
    this.session().pause();
    this.sound.quiet();
  }
  protected hidden(): void {
    if (this.document.hidden) this.pause();
  }
  protected unstick(): void {
    this.session().drive.recover();
    this.resume();
  }

  /** Held like a key, so the eyes come back by themselves. */
  protected glance(side: -1 | 0 | 1): void {
    this.session().input.glance = side;
  }

  protected nextView(): void {
    const at = VIEWS.indexOf(this.progress.view());
    this.setView(VIEWS[(at + 1) % VIEWS.length]);
  }
  protected setView(view: CameraView): void {
    this.progress.set({ view });
    this.focusRoad();
  }
  protected toggleSound(): void {
    const sound = !this.progress.sound();
    this.progress.set({ sound });
    if (sound && this.session().state() === 'running') {
      this.sound.start(this.vehicle());
    } else if (!sound) this.sound.stop();
    this.focusRoad();
  }

  /** Ends here, with what was decided so far. */
  protected finish(session = this.session()): void {
    session.stop();
    this.sound.stop();
    this.driven.emit({
      decisions: [...session.drive.decisions],
      seconds: session.drive.time,
      watched: session.watched(),
    });
  }

  protected keyDown(event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const session = this.session();
    const target = event.target as Element | null;
    const own = target?.closest?.(OWN_KEYS);
    if (own && ['Space', 'Enter', 'Tab'].includes(event.code)) return;
    if (event.code === 'Escape' || event.code === 'KeyP') {
      if (session.state() === 'running') this.pause();
      else if (session.state() === 'paused') this.resume();
      return;
    }
    if (event.code === 'KeyV') {
      this.nextView();
      return;
    }
    if (session.state() !== 'running') return;
    if (session.input.press(event.code, event.repeat)) {
      // The arrows drive: they must not scroll the page too.
      event.preventDefault();
    }
  }
  protected keyUp(event: KeyboardEvent): void {
    this.session().input.lift(event.code);
  }
}
