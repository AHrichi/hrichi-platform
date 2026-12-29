import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AhAlert, AhButton } from '@ah/ui';
import { BarqI18n } from '../../i18n/barq-i18n';
import { ADDRESS_IN, DEMO_ADDRESS } from '../../state/barq-app';
import { BarqSession, problemOf } from '../../state/barq-session';
import { VenueToday } from '../../state/venue-today';
import { ArenaNight } from '../../ui/arena-night';
import { BoltMark } from '../../ui/bolt-mark';
import { EventCard } from '../../ui/event-card';
import { LtIcon } from '../../ui/icon';
import { InstallCard } from '../../ui/install-card';
import { PlayerHome } from './player-home';

/**
 * The front door. A visitor sees what this is, when the next evening is and
 * how it goes, in three steps; the venue's team finds the way to its own app
 * (ADR-0072). A player finds the badge, the next evening and their last
 * game: what they open the app for (ADR-0074).
 */
@Component({
  selector: 'lt-welcome-screen',
  imports: [
    AhAlert,
    AhButton,
    ArenaNight,
    BoltMark,
    EventCard,
    InstallCard,
    LtIcon,
    PlayerHome,
    RouterLink,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './welcome-screen.html',
  styleUrls: ['../screen.scss', './welcome-screen.scss'],
})
export class WelcomeScreen {
  protected readonly i18n = inject(BarqI18n);
  protected readonly session = inject(BarqSession);
  protected readonly venue = inject(VenueToday);
  private readonly router = inject(Router);

  protected readonly busy = signal(false);
  protected readonly problem = signal<string | null>(null);
  protected readonly isStaff = computed(
    () => this.session.staffVenues().length > 0,
  );
  protected readonly team = inject(ADDRESS_IN)('team', '/');
  /** The manager's side of the demo is in the team's app. */
  protected readonly managerDemo = inject(DEMO_ADDRESS)('manager');

  protected async signIn(): Promise<void> {
    this.busy.set(true);
    this.problem.set(null);
    try {
      await this.session.signIn();
      await this.router.navigateByUrl('/badge');
    } catch (error) {
      this.problem.set(this.i18n.error(problemOf(error).code));
    } finally {
      this.busy.set(false);
    }
  }
}
