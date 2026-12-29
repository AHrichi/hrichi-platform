import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  type ElementRef,
  inject,
  input,
  linkedSignal,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  type Choice,
  DRILL_KINDS,
  DRILL_SKILL,
  type DrillKind,
  drillSuits,
  fact,
  fullWidth,
  seededRandom,
} from '@ah/products/code-route/domain';
import type { SceneModule } from '@ah/three/engine';
import { SceneHost } from '@ah/three/angular';
import {
  AhButton,
  AhFilterChips,
  AhProgressBar,
  injectReducedMotion,
} from '@ah/ui';
import { Dashboard } from '../drive/dashboard';
import { EngineSound } from '../drive/engine-sound';
import { QuickRound, reachOf, roundOf } from '../drive/quick-round';
import { RoadMap } from '../drive/road-map';
import type { DriveSceneParams } from '../drive/scene/drive-scene';
import { RouteI18n } from '../i18n/route-i18n';
import { ProgressStore } from '../state/progress-store';
import { CrIcon } from '../ui/icon';

/** Ten moments on the road: look, choose, and read why. */
@Component({
  selector: 'cr-quick-screen',
  imports: [
    AhButton,
    AhFilterChips,
    AhProgressBar,
    CrIcon,
    Dashboard,
    RoadMap,
    RouterLink,
    SceneHost,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './quick-screen.html',
  styleUrls: ['./screen.scss', './quick-screen.scss'],
  host: { '(document:keydown)': 'key($event)' },
})
export class QuickScreen {
  protected readonly i18n = inject(RouteI18n);
  protected readonly progress = inject(ProgressStore);
  private readonly calm = injectReducedMotion();
  private readonly sound = new EngineSound();

  /** From the address: train only this. */
  readonly skill = input<string>();

  protected readonly vehicle = this.progress.vehicle;
  private readonly fitting = computed(() =>
    DRILL_KINDS.filter((kind) => drillSuits(kind, this.vehicle())),
  );
  protected readonly chips = computed(() =>
    this.fitting().map((kind) => ({
      value: kind,
      label: this.i18n.t().drills[kind],
    })),
  );
  protected readonly kinds = linkedSignal<readonly DrillKind[]>(() => {
    const skill = this.skill();
    const all = this.fitting();
    const wanted = all.filter((kind) => DRILL_SKILL[kind] === skill);
    return wanted.length ? wanted : all;
  });
  protected readonly round = signal<QuickRound | null>(null);

  private readonly scene = viewChild(SceneHost);
  protected readonly flat = computed(
    () => this.scene()?.unavailable() ?? false,
  );
  private readonly nextButton =
    viewChild<ElementRef<HTMLButtonElement>>('nextButton');
  /** The clock waits for the first picture: loading is not reacting. */
  private seen = false;
  private request = 0;
  private lastTick = 0;

  protected readonly load = (): Promise<SceneModule<DriveSceneParams>> =>
    import('../drive/scene/drive-scene');
  protected readonly params = computed<DriveSceneParams | null>(() => {
    const round = this.round();
    if (!round) return null;
    const drill = round.drill();
    const view = this.progress.view();
    return {
      world: drill.world,
      vehicle: drill.vehicle,
      // From above, a gap is measured instead of judged.
      view: view === 'top' ? 'cockpit' : view,
      look: () => ({ left: 1, right: -1, none: 0 })[drill.look ?? 'none'],
      frame: () => {
        this.seen = true;
        return round.frame();
      },
      calm: this.calm(),
    };
  });

  protected readonly reach = computed(() => {
    const round = this.round();
    return round ? reachOf(round.drill()) : 0;
  });
  protected readonly options = computed(() => {
    const round = this.round();
    if (!round) return [];
    const drill = round.drill();
    return drill.choices.map((choice) => ({
      choice,
      text: this.i18n.choice(drill, choice),
    }));
  });
  protected readonly missed = computed(() =>
    (this.round()?.answered() ?? [])
      .filter(({ answer }) => !answer.right)
      .map(({ drill, answer }) => ({
        ask: this.i18n.t().asks[drill.kind],
        fault: drill.fault ? this.i18n.t().faults[drill.fault].name : null,
        note: this.i18n.note(drill, answer),
      })),
  );
  protected readonly size = computed(() =>
    this.i18n
      .t()
      .garage.size(
        this.i18n.fact(fact(this.vehicle().length, 'm')),
        this.i18n.t().units.m(this.i18n.num(fullWidth(this.vehicle()), 2)),
      ),
  );

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      cancelAnimationFrame(this.request);
      this.sound.stop();
    });
    // Without 3D there is only the map, and it can't show half a kilometre.
    effect(() => {
      if (!this.flat()) return;
      untracked(() => {
        if (this.round()?.kinds.includes('overtake')) this.start();
      });
    });
    // After an answer the next step is under the finger or the Enter key.
    effect(() => {
      if (this.round()?.answer()) this.nextButton()?.nativeElement.focus();
    });
  }

  protected start(): void {
    const random = seededRandom(Math.floor(Math.random() * 1e9));
    const vehicle = this.vehicle();
    const near = this.flat()
      ? this.fitting().filter((kind) => kind !== 'overtake')
      : this.fitting();
    const wanted = this.kinds().filter((kind) => near.includes(kind));
    this.round.set(
      new QuickRound(
        roundOf(wanted.length ? wanted : near, vehicle, random),
        vehicle,
        random,
        (mark) => this.progress.addMarks([mark]),
      ),
    );
    if (this.progress.sound()) this.sound.start(vehicle);
    this.seen = false;
    cancelAnimationFrame(this.request);
    this.lastTick = performance.now();
    this.request = requestAnimationFrame(this.tick);
  }

  private readonly tick = (now: number): void => {
    const round = this.round();
    if (!round || round.over()) {
      this.sound.quiet();
      return;
    }
    const seconds = Math.min(0.1, (now - this.lastTick) / 1000);
    this.lastTick = now;
    this.request = requestAnimationFrame(this.tick);
    if (document.hidden || !(this.seen || this.flat())) return;
    round.advance(seconds, this.flat());
    if (round.answer()) this.sound.quiet();
    else this.sound.update(round.frame(), this.vehicle());
  };

  protected choose(choice: Choice): void {
    this.round()?.choose(choice);
  }
  protected next(): void {
    this.seen = false;
    this.round()?.next();
  }

  protected key(event: KeyboardEvent): void {
    const round = this.round();
    if (!round || round.over() || round.answer()) return;
    if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
    const { choices } = round.drill();
    const at = Number(/^(?:Digit|Numpad)([1-3])$/.exec(event.code)?.[1]) - 1;
    const choice =
      event.code === 'Space' && choices.length === 1 ? choices[0] : choices[at];
    if (!choice) return;
    event.preventDefault();
    round.choose(choice);
  }
}
