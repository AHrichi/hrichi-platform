import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  BUILD_TASKS,
  type BuildTask,
  forecastIsOld,
  type LimitsDraft,
  limitsDraftOf,
  limitsFor,
  limitsFromDraft,
  type LimitsProblem,
  taskDays,
  type TaskWeather,
} from '@ah/products/gabes/domain';
import {
  AhBadge,
  AhButton,
  AhFoldSection,
  AhSegmentedControl,
  type BadgeVariant,
} from '@ah/ui';
import { ForecastStore } from '../../weather/forecast-store';
import { BuildI18n } from '../build-i18n';
import { BuildStore } from '../build-store';
import { PageLead } from '../help/page-lead';

const TONE: Record<TaskWeather, BadgeVariant> = {
  ok: 'success',
  near: 'warning',
  off: 'danger',
  'no-limits': 'neutral',
};

/**
 * The park's forecast (MET Norway, ADR-0035) read against the owner's own
 * limits for each kind of work. Planning only.
 */
@Component({
  selector: 'ga-build-weather-screen',
  imports: [
    PageLead,
    AhBadge,
    AhButton,
    AhSegmentedControl,
    RouterLink,
    AhFoldSection,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './build-weather-screen.html',
  styleUrl: '../build.scss',
})
export class BuildWeatherScreen {
  protected readonly i18n = inject(BuildI18n);
  protected readonly store = inject(BuildStore);
  protected readonly forecast = inject(ForecastStore);

  protected readonly task = signal<BuildTask>('height');
  protected readonly editing = signal<LimitsDraft | null>(null);
  protected readonly problems = signal<readonly LimitsProblem[]>([]);
  protected readonly tone = TONE;

  /** The owner's limits, or the norms' until they set their own. */
  protected readonly effective = computed(() =>
    limitsFor(this.task(), this.store.state().limits.get(this.task())),
  );
  protected readonly limits = computed(() => this.effective().limits);
  protected readonly days = computed(() => {
    const f = this.forecast.forecast();
    return f ? taskDays(f.points, this.limits(), new Date()) : [];
  });
  protected readonly old = computed(() => {
    const f = this.forecast.forecast();
    return f ? forecastIsOld(f, new Date()) : false;
  });

  constructor() {
    void this.forecast.load();
    // Opened from a test card: that task's limits.
    const task = inject(ActivatedRoute).snapshot.queryParamMap.get('task');
    if (task && (BUILD_TASKS as readonly string[]).includes(task)) {
      this.task.set(task as BuildTask);
    }
  }

  protected tasks() {
    const t = this.i18n.t().weather.tasks;
    return BUILD_TASKS.map((value) => ({ value, label: t[value] }));
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected reasons(
    list: readonly ('wind' | 'rain' | 'cold' | 'heat')[],
  ): string {
    const r = this.i18n.t().weather.reasons;
    return this.i18n.app.list(list.map((x) => r[x]));
  }

  protected edit(): void {
    this.editing.set(limitsDraftOf(this.task(), this.limits()));
    this.problems.set([]);
  }

  protected patch(change: Partial<LimitsDraft>): void {
    this.editing.update((d) => (d ? { ...d, ...change } : d));
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    const d = this.editing();
    if (!d) return;
    const r = limitsFromDraft(d);
    if (!r.limits) {
      this.problems.set(r.problems);
      return;
    }
    await this.store.record('limits.saved', r.limits);
    this.editing.set(null);
  }
}
