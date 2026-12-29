import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import type { Decision, Outcome, Skill } from '@ah/products/code-route/domain';
import { AhMetricCard } from '@ah/ui';
import { RouteI18n } from '../i18n/route-i18n';
import { CrIcon } from '../ui/icon';
import type { Driven } from './simulator';

interface Line {
  readonly outcome: Outcome;
  readonly skill: Skill;
  readonly text: string;
  readonly times: number;
}

/** What the drive showed: what to work on first, then what went well. */
@Component({
  selector: 'cr-drive-report',
  imports: [AhMetricCard, CrIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './drive-report.html',
  styleUrl: './drive-report.scss',
})
export class DriveReport {
  protected readonly i18n = inject(RouteI18n);
  readonly driven = input.required<Driven>();

  protected readonly right = computed(
    () => this.driven().decisions.filter((d) => d.right).length,
  );
  protected readonly total = computed(() => this.driven().decisions.length);
  protected readonly verdict = computed(() => {
    const t = this.i18n.t().report;
    if (this.driven().watched) return t.demo;
    if (this.total() === 0) return t.nothing;
    const share = this.right() / this.total();
    return share === 1 ? t.perfect : share >= 0.75 ? t.good : t.more;
  });
  protected readonly wrong = computed(() => this.lines(false));
  protected readonly good = computed(() => this.lines(true));

  /** One line per kind of decision, with the last time's figures. */
  private lines(right: boolean): readonly Line[] {
    const kinds = new Map<Outcome, Decision[]>();
    for (const decision of this.driven().decisions) {
      if (decision.right !== right) continue;
      const same = kinds.get(decision.outcome) ?? [];
      kinds.set(decision.outcome, [...same, decision]);
    }
    return [...kinds.values()]
      .sort((a, b) => b.length - a.length)
      .map((same) => {
        const last = same[same.length - 1];
        return {
          outcome: last.outcome,
          skill: last.skill,
          text: this.i18n.decision(last),
          times: same.length,
        };
      });
  }
}
