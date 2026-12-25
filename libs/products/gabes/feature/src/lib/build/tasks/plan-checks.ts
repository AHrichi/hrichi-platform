import { computed, effect, inject, Injectable, untracked } from '@angular/core';
import {
  clashDays,
  planConflicts,
  type TaskConflict,
  taskChecks,
  type WorkTask,
  workOf,
} from '@ah/products/gabes/domain';
import { ForecastStore } from '../../weather/forecast-store';
import { BuildStore } from '../build-store';

/** The forecast moves slowly: asked for again after this long. */
const FRESH_MS = 30 * 60_000;

/**
 * What is wrong with the plan (ADR-0057), for Today, the Tasks page, its
 * form and the guide runner: one reading of the log and the forecast kept
 * on this phone, so they always say the same thing, with or without signal.
 */
@Injectable({ providedIn: 'root' })
export class PlanChecks {
  private readonly store = inject(BuildStore);
  private readonly weather = inject(ForecastStore);
  private asked = 0;

  /** What every check reads, ready for a task still being typed. */
  readonly checks = computed(() => {
    const s = this.store.state();
    return taskChecks(
      {
        views: this.store.taskViews().values(),
        elements: s.elements,
        palmStates: this.store.palmStates(),
        closed: this.store.closed(),
        permits: s.permits.values(),
        limits: s.limits,
        items: s.items,
        levels: this.store.levels(),
        movements: s.movements,
        forecast: this.weather.forecast()?.points ?? [],
      },
      new Date(),
    );
  });
  /** By task id; a task with nothing wrong isn't in it. */
  readonly found = computed(() => planConflicts(this.checks()));
  /** Whether a planned task waits on the weather. */
  private readonly outdoors = computed(() =>
    this.checks().open.some((v) => workOf(v.task).length > 0),
  );

  constructor() {
    effect(() => {
      if (this.outdoors()) untracked(() => this.lookAtWeather());
    });
  }

  /** What still needs someone on a task: not what the owner is fine with. */
  of(taskId: string): readonly TaskConflict[] {
    return (this.found().get(taskId) ?? []).filter((c) => !c.agreed);
  }

  /** The clashes left among these tasks, by day. */
  days(tasks: Iterable<WorkTask>) {
    return clashDays(tasks, this.found());
  }

  /** Reads the forecast again when it is needed and no longer fresh. */
  lookAtWeather(): void {
    const now = Date.now();
    if (now - this.asked < FRESH_MS) return;
    this.asked = now;
    void this.weather.load();
  }

  /** The owner is fine with a clash, kept on the task it was said on. */
  async agree(taskId: string, key: string): Promise<void> {
    const task = this.store.state().tasks.get(taskId);
    if (!task || task.agreed?.includes(key)) return;
    await this.store.record('task.saved', {
      ...task,
      agreed: [...(task.agreed ?? []), key],
    });
  }

  /** Checked again, whichever of its tasks it was said on. */
  async disagree(key: string): Promise<void> {
    for (const task of [...this.store.state().tasks.values()]) {
      if (!task.agreed?.includes(key)) continue;
      await this.store.record('task.saved', {
        ...task,
        agreed: task.agreed.filter((k) => k !== key),
      });
    }
  }
}
