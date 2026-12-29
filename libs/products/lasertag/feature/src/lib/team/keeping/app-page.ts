import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { SiteConfigService } from '@ah/shared/site-config';
import type { AppNumbers } from '@ah/products/lasertag/domain';
import { AhAlert, AhFoldSection, AhProgressBar } from '@ah/ui';
import { BarqI18n } from '../../i18n/barq-i18n';
import { ADDRESS_IN } from '../../state/barq-app';
import { BarqSession, problemOf } from '../../state/barq-session';
import { VenueDesk } from '../../state/venue-desk';
import { APP } from '../i18n/app.en';
import { TeamI18n } from '../team-i18n';
import { CHECKED, DATABASE_MB } from './app-facts';
import { LtFlow } from './flow';

/**
 * How the app runs (ADR-0074): where each part lives, what it costs, how
 * full it is, why it is built this way, and what to do when it breaks. For
 * someone who has never seen the code.
 */
@Component({
  selector: 'lt-app-page',
  imports: [AhAlert, AhFoldSection, AhProgressBar, LtFlow],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app-page.html',
  styleUrls: [
    '../../screens/screen.scss',
    '../pages/pages.scss',
    './keeping.scss',
    './app-page.scss',
  ],
  // English inside a page in another language, until someone translates it.
  host: { '[attr.lang]': 'voice.lang()', '[attr.dir]': 'voice.dir()' },
})
export class AppPage {
  protected readonly i18n = inject(BarqI18n);
  private readonly team = inject(TeamI18n);
  private readonly desk = inject(VenueDesk);
  private readonly session = inject(BarqSession);
  private readonly address = inject(ADDRESS_IN);

  protected readonly words = this.team.pick(APP);
  protected readonly voice = this.team.voice(APP);
  protected readonly checked = computed(() =>
    this.words().short.checked(this.i18n.day(CHECKED)),
  );
  protected readonly room = DATABASE_MB;

  protected readonly held = signal<AppNumbers | null>(null);
  protected readonly problem = signal<string | null>(null);
  protected readonly counts = computed(() => {
    const held = this.held();
    if (!held) return [];
    const t = this.words().now;
    return [
      [t.players, held.players],
      [t.matches, held.matches],
      [t.events, held.events],
      [t.bookings, held.bookings],
      [t.phones, held.phones],
    ].map(([name, n]) => ({ name, n: this.i18n.num(n as number) }));
  });
  /** The database's size in MB; null where nobody can tell. */
  protected readonly used = computed(() => {
    const bytes = this.held()?.bytes ?? null;
    return bytes === null ? null : Math.max(0.1, Math.round(bytes / 1e5) / 10);
  });

  /** Where the real service answers, in the demo too. */
  private readonly health = signal<string | null>(null);
  protected readonly links = computed(() => {
    const t = this.words().keep;
    const health = this.health();
    return [
      { name: t.players, href: this.address('players', '/') },
      { name: t.team, href: this.address('team', '/') },
      ...(health ? [{ name: t.health, href: health }] : []),
    ];
  });

  constructor() {
    void this.count();
    void inject(SiteConfigService)
      .load()
      .then(({ lasertagUrl: url }) =>
        this.health.set(url && new URL('/health', url).href),
      );
  }

  private async count(): Promise<void> {
    try {
      const api = await this.session.api();
      this.held.set(await api.numbers(this.desk.slug));
    } catch (error) {
      this.problem.set(this.team.problem(problemOf(error)));
    }
  }
}
