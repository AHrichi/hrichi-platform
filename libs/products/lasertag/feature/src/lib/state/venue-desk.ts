import { computed, inject, Injectable, signal } from '@angular/core';
import { ApiError } from '@ah/products/lasertag/data-access';
import {
  type CalendarBody,
  FIRST_VENUE_SLUG,
  type GuestCreated,
  type RecoveryIssued,
  type SessionView,
  type VenueView,
} from '@ah/products/lasertag/domain';
import { BarqSession, type Problem, problemOf } from './barq-session';
import { VenueToday } from './venue-today';

type BarqApi = Awaited<ReturnType<BarqSession['api']>>;

export type DeskState = 'loading' | 'signed-out' | 'not-staff' | 'ready';

/**
 * The venue counter: the venue, its open sessions and the one being worked
 * on, and every staff action. One for all the team's pages, in their frame.
 */
@Injectable()
export class VenueDesk {
  private readonly session = inject(BarqSession);
  private readonly today = inject(VenueToday);

  readonly slug = FIRST_VENUE_SLUG;
  /** Whoever is signed in manages this venue. */
  readonly manager = computed(() =>
    this.session
      .staffVenues()
      .some((s) => s.venue === this.slug && s.role === 'manager'),
  );
  readonly state = signal<DeskState>('loading');
  readonly venue = signal<VenueView | null>(null);
  readonly sessions = signal<readonly SessionView[]>([]);
  readonly currentId = signal<string | null>(null);
  readonly current = computed(
    () =>
      this.sessions().find((s) => s.session.id === this.currentId()) ??
      this.sessions()[0] ??
      null,
  );
  readonly busy = signal(false);
  readonly problem = signal<Problem | null>(null);

  readonly readyVests = computed(
    () =>
      this.venue()?.gear.filter(
        (g) => g.kind === 'vest' && g.status === 'ready',
      ).length ?? 0,
  );
  readonly allVests = computed(
    () =>
      this.venue()?.gear.filter(
        (g) => g.kind === 'vest' && g.status !== 'planned',
      ).length ?? 0,
  );

  private async run<T>(action: () => Promise<T>): Promise<T | null> {
    this.busy.set(true);
    this.problem.set(null);
    try {
      return await action();
    } catch (error) {
      this.problem.set(problemOf(error));
      return null;
    } finally {
      this.busy.set(false);
    }
  }

  private loading: Promise<void> = Promise.resolve();

  /** The venue, and who is asking: their role may have changed elsewhere. */
  load(): Promise<void> {
    return (this.loading = this.ask());
  }

  private async ask(): Promise<void> {
    this.problem.set(null);
    if (!this.session.player()) {
      this.state.set('signed-out');
      return;
    }
    const api = await this.session.api();
    try {
      const [venue, sessions] = await Promise.all([
        api.venue(this.slug),
        api.openSessions(this.slug),
        this.session.refresh(),
      ]);
      this.venue.set(venue);
      this.sessions.set(sessions);
      this.state.set('ready');
    } catch (error) {
      // Their session ended: asking who they are has signed them out.
      if (!this.session.player()) this.state.set('signed-out');
      else if (error instanceof ApiError && error.code === 'FORBIDDEN') {
        this.state.set('not-staff');
      } else {
        this.problem.set(problemOf(error));
        this.state.set('not-staff');
      }
    }
  }

  /**
   * On the way to another page: has the manager added them to the team, or
   * taken them off it, since? The app stays open for days on the counter.
   */
  async recheck(): Promise<void> {
    await this.loading;
    if (this.state() === 'ready') {
      await this.session.refresh();
      if (this.session.staffVenues().some((s) => s.venue === this.slug)) return;
    }
    await this.load();
  }

  async claimVenue(code: string): Promise<void> {
    const done = await this.run(async () =>
      (await this.session.api()).staffClaim(this.slug, code),
    );
    if (done) await this.load();
  }

  private replace(view: SessionView): void {
    const others = this.sessions().filter(
      (s) => s.session.id !== view.session.id,
    );
    this.sessions.set(view.session.closedAt ? others : [view, ...others]);
    this.currentId.set(view.session.closedAt ? null : view.session.id);
  }

  async openSession(): Promise<void> {
    const mapId = this.venue()?.maps[0]?.id;
    if (!mapId) return;
    const view = await this.run(async () =>
      (await this.session.api()).openSession(this.slug, mapId),
    );
    if (view) this.replace(view);
  }

  async closeSession(id: string): Promise<void> {
    const view = await this.run(async () =>
      (await this.session.api()).closeSession(id),
    );
    if (view) this.replace(view);
  }

  /** Check a wearer in; true when it worked. */
  async checkIn(
    sessionId: string,
    who: { badge: string } | { guestId: string },
    gear: string,
  ): Promise<boolean> {
    const view = await this.run(async () =>
      (await this.session.api()).checkIn(sessionId, { ...who, gear }),
    );
    if (view) this.replace(view);
    return view !== null;
  }

  async release(checkInId: string): Promise<void> {
    const view = await this.run(async () =>
      (await this.session.api()).release(checkInId),
    );
    if (view) this.replace(view);
  }

  createGuest(nickname: string): Promise<GuestCreated | null> {
    return this.run(async () =>
      (await this.session.api()).createGuest(this.slug, nickname),
    );
  }

  /** A change to the venue itself; true when it worked. */
  async manage(
    change: (api: BarqApi, slug: string) => Promise<VenueView>,
  ): Promise<boolean> {
    const venue = await this.run(async () =>
      change(await this.session.api(), this.slug),
    );
    if (venue) {
      this.venue.set(venue);
      // The launch steps and the theme show in the manager's app too.
      void this.today.refresh(true);
    }
    return venue !== null;
  }

  /** Saves hours and prices; how many bookings they leave out, or null. */
  async saveCalendar(body: CalendarBody): Promise<number | null> {
    const saved = await this.run(async () =>
      (await this.session.api()).saveCalendar(this.slug, body),
    );
    if (saved) this.venue.set(saved.venue);
    return saved?.outside ?? null;
  }

  issueRecovery(handle: string): Promise<RecoveryIssued | null> {
    return this.run(async () =>
      (await this.session.api()).issueRecovery(this.slug, handle),
    );
  }
}
