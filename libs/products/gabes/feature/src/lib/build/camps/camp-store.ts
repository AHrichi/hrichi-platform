import {
  computed,
  inject,
  Injectable,
  InjectionToken,
  signal,
} from '@angular/core';
import {
  type CampBookingChange,
  type CampRemote,
  DemoCamps,
  isPlanChanged,
  remoteErrorKind,
  type RemoteErrorKind,
  SupabaseCamps,
} from '@ah/products/gabes/data-access';
import {
  type Camp,
  type CampBooking,
  type CampGuest,
  type CampPlan,
  parkClock,
  parkDay,
} from '@ah/products/gabes/domain';
import {
  type CampSettings,
  DEFAULT_CAMP_SETTINGS,
} from '@ah/products/gabes/domain/site';
import { ParkClient } from '../../park/park-client';

/** The camps: the Supabase project's when the build names one, or the demo's. */
export const CAMP_REMOTE = new InjectionToken<CampRemote>('CAMP_REMOTE', {
  providedIn: 'root',
  factory: () => {
    const client = inject(ParkClient);
    return client.enabled
      ? new SupabaseCamps(() => client.get())
      : new DemoCamps();
  },
});

/** One change to a plan, written so it can be done again on a newer one. */
type PlanChange = (plan: CampPlan) => CampPlan;

/** Someone else saving at the same moment, this many times in a row. */
const MAX_TRIES = 5;

/**
 * The camps, who comes and the camping site, for its pages (ADR-0050).
 *
 * A change to a plan shows at once and is saved behind it. Two people can
 * work on the same camp: when someone saved first, their plan is read and
 * this phone's changes are done again on top, so neither is lost. With no
 * signal the changes wait here and go with the next one, or when the
 * connection is back.
 */
@Injectable({ providedIn: 'root' })
export class CampStore {
  readonly remote = inject(CAMP_REMOTE);

  readonly settings = signal<CampSettings>(DEFAULT_CAMP_SETTINGS);
  readonly camps = signal<readonly Camp[]>([]);
  readonly bookings = signal<readonly CampBooking[]>([]);
  readonly loaded = signal(false);
  readonly busy = signal(false);
  /** Why the last call failed; null: it didn't. */
  readonly failure = signal<RemoteErrorKind | null>(null);
  readonly planState = signal<'idle' | 'saving' | 'saved' | 'unsaved'>('idle');

  /** The park's day and clock, set again with each load. */
  readonly today = signal(parkDay(new Date()));
  readonly clock = signal(parkClock(new Date()));

  readonly byCamp = computed(() => {
    const out = new Map<string, CampBooking[]>();
    for (const b of this.bookings()) {
      const list = out.get(b.campId) ?? [];
      list.push(b);
      out.set(b.campId, list);
    }
    return out;
  });

  /** Each camp's plan as the server last had it. */
  private readonly server = new Map<
    string,
    { readonly plan: CampPlan; readonly version: number }
  >();
  private queue: { readonly campId: string; readonly change: PlanChange }[] =
    [];
  private saving: Promise<void> | null = null;

  constructor() {
    globalThis.addEventListener?.('online', () => void this.flush());
    globalThis.addEventListener?.('beforeunload', (event) => {
      if (this.queue.length) event.preventDefault();
    });
  }

  bookingsOf(campId: string): readonly CampBooking[] {
    return this.byCamp().get(campId) ?? [];
  }

  async load(): Promise<void> {
    this.failure.set(null);
    this.today.set(parkDay(new Date()));
    this.clock.set(parkClock(new Date()));
    // A plan being saved now is newer than what a read would bring.
    await this.saving;
    try {
      const [settings, camps, bookings] = await Promise.all([
        this.remote.settings(),
        this.remote.camps(),
        this.remote.bookings(),
      ]);
      // The same settings again must not undo what is being typed in them.
      if (JSON.stringify(settings) !== JSON.stringify(this.settings())) {
        this.settings.set(settings);
      }
      this.bookings.set(bookings);
      this.takeCamps(camps);
      this.loaded.set(true);
    } catch (error) {
      this.failure.set(remoteErrorKind(error));
    }
  }

  /** A call, then what it changed read again; false when it was refused. */
  async run(work: () => Promise<unknown>): Promise<boolean> {
    if (this.busy()) return false;
    this.busy.set(true);
    this.failure.set(null);
    try {
      await work();
      await this.load();
      return this.failure() === null;
    } catch (error) {
      this.failure.set(remoteErrorKind(error));
      return false;
    } finally {
      this.busy.set(false);
    }
  }

  saveSettings(settings: CampSettings): Promise<boolean> {
    return this.run(() => this.remote.saveSettings(settings));
  }

  addBooking(campId: string, guest: CampGuest): Promise<boolean> {
    return this.run(() => this.remote.addBooking(campId, guest));
  }

  changeBooking(id: string, change: CampBookingChange): Promise<boolean> {
    return this.run(() => this.remote.changeBooking(id, change));
  }

  /**
   * Changes a camp's plan: shown now, saved behind. `change` may run
   * again on a plan someone else has changed since, so it finds rows by
   * their id and never by their place.
   */
  changePlan(campId: string, change: PlanChange): Promise<void> {
    this.queue.push({ campId, change });
    this.show(campId);
    return this.flush();
  }

  /** Saves what waits; one save at a time. */
  flush(): Promise<void> {
    if (!this.queue.length) return Promise.resolve();
    this.saving ??= this.saveQueue().finally(() => (this.saving = null));
    return this.saving;
  }

  private async saveQueue(): Promise<void> {
    this.planState.set('saving');
    let tries = 0;
    while (this.queue.length) {
      const campId = (this.queue[0] as { campId: string }).campId;
      const base = this.server.get(campId);
      const batch = this.queue.filter((q) => q.campId === campId);
      if (!base) {
        // The camp is gone: nothing to save its changes on.
        this.queue = this.queue.filter((q) => q.campId !== campId);
        continue;
      }
      const plan = batch.reduce((p, q) => q.change(p), base.plan);
      try {
        const version = await this.remote.savePlan(campId, plan, base.version);
        this.server.set(campId, { plan, version });
        this.queue = this.queue.filter((q) => !batch.includes(q));
        this.show(campId);
        tries = 0;
      } catch (error) {
        if (isPlanChanged(error) && ++tries < MAX_TRIES) {
          try {
            this.takeCamps(await this.remote.camps());
            continue;
          } catch {
            // No signal now: they wait with the others.
          }
        }
        if (!isPlanChanged(error) && remoteErrorKind(error) === 'rejected') {
          // Refused for good: say so, and show what the server has.
          this.queue = this.queue.filter((q) => !batch.includes(q));
          this.failure.set('rejected');
          this.show(campId);
          continue;
        }
        this.planState.set('unsaved');
        return;
      }
    }
    this.planState.set('saved');
  }

  /** The camps as the server has them, with this phone's changes on top. */
  private takeCamps(camps: readonly Camp[]): void {
    for (const c of camps) {
      this.server.set(c.id, { plan: c.plan, version: c.planVersion });
    }
    this.camps.set(
      camps.map((c) => ({ ...c, plan: this.withWaiting(c.id, c.plan) })),
    );
  }

  private show(campId: string): void {
    const base = this.server.get(campId);
    if (!base) return;
    this.camps.update((all) =>
      all.map((c) =>
        c.id === campId
          ? {
              ...c,
              plan: this.withWaiting(campId, base.plan),
              planVersion: base.version,
            }
          : c,
      ),
    );
  }

  private withWaiting(campId: string, plan: CampPlan): CampPlan {
    return this.queue
      .filter((q) => q.campId === campId)
      .reduce((p, q) => q.change(p), plan);
  }
}
