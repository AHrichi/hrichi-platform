import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { passed } from '@ah/products/code-route/domain';
import {
  AhBadge,
  AhButton,
  AhMetricCard,
  AhModal,
  AhProgressBar,
} from '@ah/ui';
import { RouteI18n } from '../i18n/route-i18n';
import { ProgressStore, RULE_COUNT } from '../state/progress-store';

/** How accurate each kind of decision is, and how the course goes. */
@Component({
  selector: 'cr-progress-screen',
  imports: [
    AhBadge,
    AhButton,
    AhMetricCard,
    AhModal,
    AhProgressBar,
    RouterLink,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './progress-screen.html',
  styleUrls: ['./screen.scss', './progress-screen.scss'],
})
export class ProgressScreen {
  protected readonly i18n = inject(RouteI18n);
  protected readonly progress = inject(ProgressStore);
  protected readonly rules = RULE_COUNT;
  protected readonly asking = signal(false);

  protected readonly skills = computed(() => {
    const t = this.i18n.t();
    return this.progress.scores().map((score) => ({
      ...score,
      name: t.skills[score.skill],
      about: [
        t.progress.ofLast(this.i18n.num(score.count)),
        ...(score.ms === null
          ? []
          : [
              t.progress.reaction(
                this.i18n.fact({ value: score.ms / 1000, unit: 's' }),
              ),
            ]),
      ].join(' · '),
      variant: ((score.accuracy ?? 1) >= 0.8
        ? 'success'
        : (score.accuracy ?? 1) >= 0.5
          ? 'warning'
          : 'danger') as 'success' | 'warning' | 'danger',
    }));
  });
  protected readonly exams = computed(() =>
    [...this.progress.exams()]
      .reverse()
      .slice(0, 8)
      .map((exam) => ({ ...exam, passed: passed(exam) })),
  );

  protected erase(): void {
    this.progress.erase();
    this.asking.set(false);
  }
}
