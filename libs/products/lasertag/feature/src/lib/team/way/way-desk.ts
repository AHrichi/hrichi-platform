import { computed, inject, Injectable, signal } from '@angular/core';
import { isOver, kitsOf } from '@ah/products/lasertag/domain';
import {
  phaseNow,
  type WayPhase,
  wayPhases,
} from '@ah/products/lasertag/domain/arena';
import { BarqSession, type Problem, problemOf } from '../../state/barq-session';
import { VenueDesk } from '../../state/venue-desk';
import { EventDesk } from '../events/event-desk';

/**
 * How far the project is on its way (ADR-0073): what the team ticked, and
 * what the app sees by itself in the kits, the drawings and the events.
 */
@Injectable()
export class WayDesk {
  private readonly session = inject(BarqSession);
  private readonly venue = inject(VenueDesk);
  private readonly events = inject(EventDesk);
  /** How many arenas are saved. */
  private readonly plans = signal<number | null>(null);
  private readonly failed = signal<Problem | null>(null);

  readonly problem = computed(() => this.failed() ?? this.events.problem());
  /** Null until everything it depends on is known. */
  readonly phases = computed<readonly WayPhase[] | null>(() => {
    const venue = this.venue.venue();
    const plans = this.plans();
    const view = this.events.view();
    if (!venue || plans === null || !view) return null;
    const now = new Date();
    return wayPhases({
      checks: venue.checks,
      kits: kitsOf(venue.gear).filter((k) => k.ready).length,
      plans,
      launch: venue.launch,
      phonesOn: view.pushOn,
      events: view.events.map((e) => ({
        kind: e.kind,
        price: e.price,
        theme: e.theme,
        announced: e.status === 'announced',
        over: isOver(e, now),
      })),
    });
  });
  /** The stage to work on; null while loading, and once all is done. */
  readonly now = computed(() => phaseNow(this.phases() ?? []));
  readonly next = computed(
    () => this.now()?.lines.find((line) => !line.done) ?? null,
  );
  readonly all = computed(() => this.phases()?.flatMap((p) => p.lines) ?? []);
  readonly done = computed(() => this.all().filter((l) => l.done).length);

  async load(): Promise<void> {
    this.failed.set(null);
    if (!this.session.player()) return;
    try {
      const api = await this.session.api();
      const [saved] = await Promise.all([
        api.arenas(this.venue.slug),
        this.events.load(),
      ]);
      this.plans.set(saved.arenas.length);
    } catch (error) {
      this.failed.set(problemOf(error));
    }
  }
}
