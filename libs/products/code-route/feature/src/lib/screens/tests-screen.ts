import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { RouteI18n } from '../i18n/route-i18n';
import { ProgressStore } from '../state/progress-store';
import { CrIcon, type IconName } from '../ui/icon';

interface Way {
  readonly path: string;
  readonly icon: IconName;
  readonly name: string;
  readonly about: string;
}

/** Every way to test yourself on the course. */
@Component({
  selector: 'cr-tests-screen',
  imports: [CrIcon, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tests-screen.html',
  styleUrls: ['./screen.scss', './tests-screen.scss'],
})
export class TestsScreen {
  protected readonly i18n = inject(RouteI18n);
  private readonly progress = inject(ProgressStore);

  protected readonly ways = computed<readonly Way[]>(() => {
    const t = this.i18n.t().practice;
    const missed = this.progress.mistakes().length;
    return [
      ...(missed
        ? [
            {
              path: 'mistakes',
              icon: 'repeat',
              name: t.mistakes,
              about: t.mistakesAbout(this.i18n.num(missed)),
            } as const,
          ]
        : []),
      {
        path: 'practice',
        icon: 'book',
        name: t.practise,
        about: t.practiseAbout,
      },
      { path: 'exam', icon: 'test', name: t.exam, about: t.examAbout },
      {
        path: 'survival',
        icon: 'bolt',
        name: t.survival,
        about: t.survivalAbout,
      },
      {
        path: 'crossroads',
        icon: 'wheel',
        name: t.crossroads,
        about: t.crossroadsAbout,
      },
      { path: 'cards', icon: 'repeat', name: t.cards, about: t.cardsAbout },
      { path: 'videos', icon: 'play', name: t.videos, about: t.videosAbout },
    ];
  });
}
