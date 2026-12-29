import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AhButton } from '@ah/ui';
import { BarqI18n } from '../../i18n/barq-i18n';
import { ADDRESS_IN, LEAVE_FOR } from '../../state/barq-app';
import { deviceStorage, withKept } from '../../state/carry';

/**
 * The team's pages were here, under `/staff`, before they had an app of
 * their own (ADR-0072). Old links, bookmarks and the lobby TV's window go
 * on to the same page there; this one is only seen when they can't.
 */
@Component({
  selector: 'lt-moved-screen',
  imports: [AhButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t().moved;
    <div class="screen">
      <h1>{{ t.title }}</h1>
      <p class="lead">{{ t.text }}</p>
      <div class="actions">
        <a ahButton [href]="address">{{ t.open }}</a>
      </div>
    </div>
  `,
  styleUrl: '../screen.scss',
})
export class MovedScreen {
  protected readonly i18n = inject(BarqI18n);
  protected readonly address = this.sameThere();

  constructor() {
    inject(LEAVE_FOR)(this.address);
  }

  private sameThere(): string {
    const path = inject(Router).url.replace(/^\/staff(?=[/?#]|$)/, '');
    // What was drawn or typed on this device goes along.
    return withKept(inject(ADDRESS_IN)('team', path), deviceStorage());
  }
}
