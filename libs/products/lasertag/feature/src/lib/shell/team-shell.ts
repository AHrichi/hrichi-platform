import {
  ChangeDetectionStrategy,
  Component,
  inject,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { DemoMode } from '../demo/demo-mode';
import { BarqI18n } from '../i18n/barq-i18n';
import { ADDRESS_IN } from '../state/barq-app';
import { BarqSession } from '../state/barq-session';
import { TeamI18n } from '../team/team-i18n';
import { LtIcon } from '../ui/icon';
import { MenuDetails } from '../ui/menu-details';
import { AppFrame } from './app-frame';

/**
 * The team's app (ADR-0072): its places are the tabs of the team's frame,
 * so the header only holds the way to the players' app and the way out.
 */
@Component({
  selector: 'lt-team-shell',
  imports: [AppFrame, LtIcon, MenuDetails, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t();
    <lt-app-frame [part]="team.t().app.part">
      <nav class="nav" [attr.aria-label]="t.app.nav">
        <details class="menu" name="barq-menu" ltMenu #more>
          <summary>
            <lt-icon class="icon" name="menu" />{{ t.app.more }}
          </summary>
          <div class="sheet">
            <a [href]="players" [attr.lang]="team.lang()">{{
              team.t().app.players
            }}</a>
            @if (!session.demo()) {
              <a routerLink="/demo">{{ t.demo.link }}</a>
            }
            @if (session.player()) {
              <button type="button" class="sign-out" (click)="signOut()">
                {{ t.app.signOut }}
              </button>
            }
          </div>
        </details>
      </nav>
    </lt-app-frame>
  `,
  styleUrl: './menu.scss',
})
export class TeamShell {
  protected readonly i18n = inject(BarqI18n);
  protected readonly team = inject(TeamI18n);
  protected readonly session = inject(BarqSession);
  private readonly demo = inject(DemoMode);
  private readonly router = inject(Router);
  private readonly more = viewChild('more', { read: MenuDetails });
  protected readonly players = inject(ADDRESS_IN)('players', '/');

  constructor() {
    inject(Title).setTitle(`BARQ ${this.team.t().app.part}`);
    this.router.events.pipe(takeUntilDestroyed()).subscribe((event) => {
      if (event instanceof NavigationEnd) this.more()?.close();
    });
  }

  protected signOut(): void {
    if (this.session.demo()) this.demo.leave();
    else this.session.signOut();
    void this.router.navigateByUrl('/');
  }
}
