import { computed, inject, Injectable } from '@angular/core';
import type { LaunchFeature } from '@ah/products/lasertag/domain';
import { BarqI18n } from '../i18n/barq-i18n';
import { BarqSession } from '../state/barq-session';
import { VenueToday } from '../state/venue-today';
import type { IconName } from '../ui/icon';

export interface Place {
  readonly path: string;
  readonly name: string;
  readonly icon?: IconName;
  /** What must be open first; places without one are always there. */
  readonly feature?: LaunchFeature;
}

/**
 * Where a player can go besides the five tabs: whatever the manager opened
 * (ADR-0070). The home page shows them, and so does "More".
 */
@Injectable({ providedIn: 'root' })
export class OpenPlaces {
  private readonly i18n = inject(BarqI18n);
  private readonly session = inject(BarqSession);
  private readonly venue = inject(VenueToday);

  readonly places = computed<readonly Place[]>(() => {
    const t = this.i18n.t().app;
    const player = this.session.player();
    if (!player) return [];
    const all: readonly Place[] = [
      { path: '/book', name: t.book, icon: 'book', feature: 'booking' },
      {
        path: '/bookings',
        name: t.bookings,
        icon: 'today',
        feature: 'booking',
      },
      {
        path: '/progress',
        name: t.progress,
        icon: 'progress',
        feature: 'progress',
      },
      {
        path: '/leaderboard',
        name: t.board,
        icon: 'board',
        feature: 'leaderboard',
      },
      {
        path: '/friends',
        name: t.friends,
        icon: 'friends',
        feature: 'friends',
      },
      { path: '/clan', name: t.clan, icon: 'clan', feature: 'clans' },
    ];
    const family: readonly Place[] = player.minor
      ? []
      : [{ path: '/family', name: t.family, icon: 'family' }];
    return [
      ...all.filter((p) => !p.feature || this.venue.opens(p.feature)),
      ...family,
    ];
  });
}
