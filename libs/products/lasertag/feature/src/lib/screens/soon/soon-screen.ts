import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import type { LaunchFeature } from '@ah/products/lasertag/domain';
import { AhButton } from '@ah/ui';
import { BarqI18n } from '../../i18n/barq-i18n';
import { EVENING_EN } from '../../i18n/evening-words';

/**
 * In place of a page whose feature isn't open yet (ADR-0070): what it will
 * be, why it waits, and where to go meanwhile.
 */
@Component({
  selector: 'lt-soon-screen',
  imports: [AhButton, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t();
    <div class="screen">
      <h1>{{ name() }}</h1>
      <div class="card" lang="en" dir="ltr">
        <h2>{{ words.title }}</h2>
        <p>{{ words.text }}</p>
        <div class="actions">
          <a ahButton routerLink="/events">{{ words.events }}</a>
        </div>
      </div>
      <ul class="links">
        <li>
          <a routerLink="/">{{ t.app.home }}</a>
        </li>
        <li>
          <a routerLink="/games">{{ t.app.games }}</a>
        </li>
      </ul>
    </div>
  `,
  styleUrl: '../screen.scss',
  styles: `
    p {
      margin: 0;
    }
  `,
})
export class SoonScreen {
  protected readonly i18n = inject(BarqI18n);
  protected readonly words = EVENING_EN.soon;
  private readonly feature =
    inject(ActivatedRoute).snapshot.paramMap.get('feature');

  /** The page's own name, as the menu will call it. */
  protected readonly name = computed(() => {
    const t = this.i18n.t().app;
    const names: Partial<Record<LaunchFeature, string>> = {
      leaderboard: t.board,
      friends: t.friends,
      clans: t.clan,
      progress: t.progress,
      booking: t.book,
    };
    return names[this.feature as LaunchFeature] ?? t.name;
  });
}
