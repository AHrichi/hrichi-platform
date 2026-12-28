import {
  computed,
  effect,
  inject,
  Injectable,
  linkedSignal,
  signal,
  untracked,
} from '@angular/core';
import {
  type EventsView,
  type EventView,
  FIRST_VENUE_SLUG,
} from '@ah/products/lasertag/domain';
import { BarqSession, type Problem, problemOf } from './barq-session';

type BarqApi = Awaited<ReturnType<BarqSession['api']>>;

/**
 * The venue's evenings as a player or a visitor sees them (ADR-0070): what
 * is announced, whether the reader is coming, and whether they follow.
 */
@Injectable({ providedIn: 'root' })
export class Evenings {
  private readonly session = inject(BarqSession);
  private readonly reader = computed(
    () => this.session.session()?.token ?? null,
  );

  /** What was read stays while it is read again; each reader has their own. */
  readonly view = linkedSignal<string | null, EventsView | null>({
    source: this.reader,
    computation: () => null,
  });
  readonly busy = signal(false);
  readonly problem = signal<Problem | null>(null);

  /** Still to come or going on now, the nearest first. */
  readonly ahead = computed(() => this.sorted((end, now) => end > now));
  /** The latest first; a cancelled evening isn't worth remembering. */
  readonly past = computed(() =>
    this.sorted((end, now) => end <= now)
      .filter((e) => e.status !== 'cancelled')
      .reverse(),
  );

  isGoing(eventId: string): boolean {
    return this.view()?.mine?.going.includes(eventId) ?? false;
  }

  /**
   * Reads them for the page that is being made, and again when someone signs
   * in or out on it. Call it from that page's constructor.
   */
  show(): void {
    effect(() => {
      this.reader();
      untracked(() => void this.load());
    });
  }

  load(): Promise<boolean> {
    return this.run((api) => api.events(FIRST_VENUE_SLUG));
  }

  setGoing(eventId: string, on: boolean): Promise<boolean> {
    return this.run((api) => api.setGoing(eventId, on));
  }

  follow(on: boolean): Promise<boolean> {
    return this.run((api) => api.follow(FIRST_VENUE_SLUG, on));
  }

  private sorted(
    wanted: (end: number, now: number) => boolean,
  ): readonly EventView[] {
    const now = Date.now();
    return (this.view()?.events ?? [])
      .filter((e) => wanted(Date.parse(e.end), now))
      .sort((a, b) => a.start.localeCompare(b.start));
  }

  private async run(
    call: (api: BarqApi) => Promise<EventsView>,
  ): Promise<boolean> {
    const reader = this.reader();
    this.busy.set(true);
    this.problem.set(null);
    try {
      const view = await call(await this.session.api());
      // Someone else signed in meanwhile: this answer isn't theirs.
      if (this.reader() === reader) this.view.set(view);
      return true;
    } catch (error) {
      this.problem.set(problemOf(error));
      return false;
    } finally {
      this.busy.set(false);
    }
  }
}
