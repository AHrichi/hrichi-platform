import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import type { LaunchFeature } from '@ah/products/lasertag/domain';
import { AhAlert, AhButton } from '@ah/ui';
import { BarqI18n } from '../../i18n/barq-i18n';
import { ADDRESS_IN, DEMO_ADDRESS } from '../../state/barq-app';
import { BarqSession, problemOf } from '../../state/barq-session';
import { VenueToday } from '../../state/venue-today';
import { PLAYER_WORDS } from '../../tours/player-words';
import { BoltMark } from '../../ui/bolt-mark';
import { EventCard } from '../../ui/event-card';
import { LtIcon } from '../../ui/icon';
import { InstallCard } from '../../ui/install-card';

const PLACES: readonly {
  readonly id: 'book' | 'games' | 'progress' | 'clan';
  readonly feature?: LaunchFeature;
}[] = [
  { id: 'book', feature: 'booking' },
  { id: 'games' },
  { id: 'progress', feature: 'progress' },
  { id: 'clan', feature: 'clans' },
];

/**
 * The front door. A visitor reads what this is, makes a badge or tries the
 * demo; the venue's team finds the way to its own app (ADR-0072). A player finds every place that
 * is open from here, with a line on what it is for. The next evening comes
 * first for both: it is why most people open the app.
 */
@Component({
  selector: 'lt-welcome-screen',
  imports: [
    AhAlert,
    AhButton,
    BoltMark,
    EventCard,
    InstallCard,
    LtIcon,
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
  protected readonly door = {
    title: 'For the venue’s team.',
    lead: 'Open the day, run the counter, set hours and prices.',
    address: inject(ADDRESS_IN)('team', '/'),
  };
  protected readonly places = computed(() => {
    const names = this.i18n.t().app;
    const words = PLAYER_WORDS[this.i18n.lang()];
    return PLACES.filter((p) => !p.feature || this.venue.opens(p.feature)).map(
      ({ id }) => ({
        id,
        path: `/${id}`,
        name: names[id],
        ...words[id],
      }),
    );
  });
  /** The manager's side of the demo is in the team's app. */
  protected readonly managerDemo = inject(DEMO_ADDRESS)('manager');
  protected readonly sides = computed(() => {
    const t = this.i18n.t().demo;
    return [
      {
        as: 'player',
        icon: 'badge',
        title: t.asPlayer,
        lead: t.asPlayerLead,
      },
      {
        as: 'manager',
        icon: 'venue',
        title: t.asManager,
        lead: t.asManagerLead,
      },
    ] as const;
  });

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
