import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { lessonFor, LESSONS } from '@ah/products/code-route/domain';
import { AhButton, AhProgressBar } from '@ah/ui';
import { RouteI18n } from '../i18n/route-i18n';
import { ProgressStore, RULE_COUNT } from '../state/progress-store';
import { CrIcon } from '../ui/icon';

/** What to do next, and the ways in. */
@Component({
  selector: 'cr-home-screen',
  imports: [AhButton, AhProgressBar, CrIcon, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './home-screen.html',
  styleUrls: ['./screen.scss', './home-screen.scss'],
})
export class HomeScreen {
  protected readonly i18n = inject(RouteI18n);
  protected readonly progress = inject(ProgressStore);
  protected readonly rules = RULE_COUNT;

  /** The first drive first; then whatever goes wrong most. */
  protected readonly next = computed(() => {
    const t = this.i18n.t();
    const fresh = this.progress.accuracy() === null;
    const skill = this.progress.weakest();
    const lesson = fresh ? LESSONS[0] : lessonFor(skill);
    return {
      id: lesson.id,
      name: t.lessons[lesson.id].name,
      goal: t.lessons[lesson.id].goal,
      why: fresh ? t.home.nextFirst : t.home.nextWhy(t.skills[skill]),
    };
  });
}
