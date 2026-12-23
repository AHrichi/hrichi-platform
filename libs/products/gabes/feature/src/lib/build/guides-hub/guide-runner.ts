import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  Injector,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { isApproved } from '@ah/products/gabes/domain';
import {
  nextStage,
  previousStage,
  procedureById,
  readyList,
  type RunStage,
  runProgress,
} from '@ah/products/gabes/domain/howto';
import { AhButton, AhCheckItem, AhProgressBar } from '@ah/ui';
import { map } from 'rxjs';
import { BuildStore } from '../build-store';
import { TaskInRunner } from '../tasks/task-in-runner';
import { TasksI18n } from '../tasks/tasks-i18n';
import { GuidesI18n } from './guides-i18n';
import { RunMemory } from './run-memory';

/** The browser's screen wake lock, where there is one. */
interface WakeLockLike {
  release(): Promise<void>;
}

/**
 * Any guide, done step by step (ADR-0040): get ready (what to wear and the
 * checks before, each ticked), then one step at a time in large type, then
 * the checks after, then done. The phone keeps where it was left, and the
 * screen stays on while it is open.
 */
@Component({
  selector: 'ga-guide-runner',
  imports: [AhButton, AhCheckItem, AhProgressBar, RouterLink, TaskInRunner],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './guide-runner.html',
  styleUrls: ['../build.scss', './guide-runner.scss'],
})
export class GuideRunner {
  protected readonly i18n = inject(GuidesI18n);
  private readonly store = inject(BuildStore);
  private readonly memory = inject(RunMemory);
  private readonly injector = inject(Injector);
  private readonly title = viewChild<ElementRef<HTMLElement>>('stageTitle');

  private readonly route = inject(ActivatedRoute);
  private readonly id = toSignal(
    this.route.paramMap.pipe(map((p) => p.get('id') ?? '')),
    { initialValue: '' },
  );
  private readonly tasksI18n = inject(TasksI18n);
  protected readonly tasksBack = computed(() => this.tasksI18n.t().runner.back);
  /** The task it was opened for, from Tasks (ADR-0054). */
  protected readonly taskId = toSignal(
    this.route.queryParamMap.pipe(map((p) => p.get('task'))),
    { initialValue: null },
  );
  protected readonly guide = computed(() => procedureById(this.id()) ?? null);
  protected readonly ready = computed(() => {
    const g = this.guide();
    return g ? readyList(g) : [];
  });

  protected readonly stage = signal<RunStage>({ at: 'ready' });
  protected readonly ticked = signal<ReadonlySet<number>>(new Set());
  protected readonly checked = signal<ReadonlySet<number>>(new Set());
  protected readonly doneAt = signal<string | null>(null);

  protected readonly progress = computed(() => {
    const g = this.guide();
    return g ? Math.round(runProgress(g, this.stage()) * 100) : 0;
  });
  protected readonly readyLeft = computed(
    () => this.ready().length - this.ticked().size,
  );
  protected readonly checkLeft = computed(
    () => (this.guide()?.check.length ?? 0) - this.checked().size,
  );
  protected readonly draft = computed(() => {
    const g = this.guide();
    return (
      !!g?.needsApproval &&
      !isApproved(this.store.state().approvals, g.id, this.i18n.lang())
    );
  });
  protected readonly doneTime = computed(() => {
    const at = this.doneAt();
    return at
      ? new Date(at).toLocaleTimeString(this.i18n.lang(), {
          hour: '2-digit',
          minute: '2-digit',
        })
      : '';
  });

  private lock: WakeLockLike | null = null;

  constructor() {
    // Each guide where it was left; the page stays while its address goes to
    // another one (the search).
    effect(() => {
      const id = this.id();
      // Only the address counts here: each tick writes the memory too.
      const run = untracked(() => procedureById(id) && this.memory.get(id));
      const left = run && !run.doneAt ? run : null;
      this.stage.set(left?.stage ?? { at: 'ready' });
      this.ticked.set(new Set(left?.ready));
      this.checked.set(new Set(left?.checked));
      this.doneAt.set(null);
    });
    void this.keepAwake();
    inject(DestroyRef).onDestroy(() => void this.lock?.release());
  }

  protected n(value: number): string {
    return this.i18n.build.n(value, 0);
  }

  protected local = (text: Parameters<GuidesI18n['build']['local']>[0]) =>
    this.i18n.build.local(text);

  protected tick(index: number, on: boolean): void {
    this.ticked.update((s) => toggled(s, index, on));
    this.remember();
  }

  protected check(index: number, on: boolean): void {
    this.checked.update((s) => toggled(s, index, on));
    this.remember();
  }

  protected next(): void {
    const g = this.guide();
    if (!g) return;
    const s = this.stage();
    if (s.at === 'ready' && this.readyLeft() > 0) return;
    if (s.at === 'check' && this.checkLeft() > 0) return;
    const to = nextStage(g, s);
    this.stage.set(to);
    if (to.at === 'done') {
      this.doneAt.set(new Date().toISOString());
      void this.lock?.release();
      this.lock = null;
    }
    this.remember();
    this.focusStage();
  }

  protected back(): void {
    const g = this.guide();
    if (!g) return;
    this.stage.set(previousStage(g, this.stage()));
    this.doneAt.set(null);
    this.remember();
    this.focusStage();
  }

  protected again(): void {
    this.stage.set({ at: 'ready' });
    this.ticked.set(new Set());
    this.checked.set(new Set());
    this.doneAt.set(null);
    this.memory.forget(this.id());
    void this.keepAwake();
    this.focusStage();
  }

  private remember(): void {
    if (!this.guide()) return;
    const doneAt = this.doneAt();
    this.memory.save({
      id: this.id(),
      stage: this.stage(),
      ready: [...this.ticked()],
      checked: [...this.checked()],
      updatedAt: new Date().toISOString(),
      ...(doneAt ? { doneAt } : {}),
    });
  }

  /** Moves the reader to the new stage's heading, for screen readers too. */
  private focusStage(): void {
    afterNextRender(
      { write: () => this.title()?.nativeElement.focus() },
      { injector: this.injector },
    );
  }

  private async keepAwake(): Promise<void> {
    const wake = (
      globalThis.navigator as {
        wakeLock?: { request(type: 'screen'): Promise<WakeLockLike> };
      }
    )?.wakeLock;
    if (!wake || this.lock) return;
    try {
      this.lock = await wake.request('screen');
    } catch {
      // Refused (low battery, hidden page): the guide works the same.
    }
  }
}

function toggled(
  set: ReadonlySet<number>,
  index: number,
  on: boolean,
): ReadonlySet<number> {
  const next = new Set(set);
  if (on) next.add(index);
  else next.delete(index);
  return next;
}
