import { computed, inject, Injectable, signal } from '@angular/core';
import { type Reading, remoteErrorKind } from '@ah/products/gabes/data-access';
import {
  PLACE_EVERY_MS,
  type SentPlace,
  worthSending,
} from '@ah/products/gabes/domain';
import { ParkSession } from '../../park/park-session';
import { TEAMMATE_REMOTE } from './teammates-store';

export type SharingProblem =
  | 'denied'
  | 'unavailable'
  | 'unsupported'
  | 'offline'
  | 'failed'
  /** Stopped here, and the server not told yet. */
  | 'stop-later';

/** What this phone keeps: a reload goes on sharing, until the end. */
interface Kept {
  readonly who: string;
  readonly until: string;
  /** Stopped with no signal: the server is still to be told. */
  readonly stop?: boolean;
}

const KEPT = 'gabes-sharing';
/** How long a first position may take, ms: a cold GPS needs a while. */
const FIRST_MS = 25_000;

function readKept(): Kept | null {
  try {
    return JSON.parse(localStorage.getItem(KEPT) ?? 'null') as Kept | null;
  } catch {
    return null;
  }
}

function writeKept(kept: Kept | null): void {
  try {
    if (kept) localStorage.setItem(KEPT, JSON.stringify(kept));
    else localStorage.removeItem(KEPT);
  } catch {
    // Blocked storage: sharing ends with this visit.
  }
}

const reading = (p: GeolocationPosition): Reading => ({
  lat: p.coords.latitude,
  lon: p.coords.longitude,
  accuracyM: Math.max(p.coords.accuracy, 1),
});

/**
 * This person's own place, shared from this phone (ADR-0066): only once
 * they turn it on, and until the time they chose. It runs in the whole app,
 * so going to another page doesn't stop it; a locked phone or a closed app
 * does, since a web app can't read the GPS then.
 */
@Injectable({ providedIn: 'root' })
export class PlaceSharing {
  private readonly remote = inject(TEAMMATE_REMOTE);
  private readonly session = inject(ParkSession);

  /** When it ends; null when this phone shares nothing. */
  readonly until = signal<string | null>(null);
  readonly on = computed(() => this.until() !== null);
  /** Where this phone is, once it knows. */
  readonly here = signal<Reading | null>(null);
  readonly busy = signal(false);
  readonly problem = signal<SharingProblem | null>(null);

  private watch: number | null = null;
  private beat: ReturnType<typeof setInterval> | null = null;
  private last: SentPlace | null = null;
  private sending = false;
  private kept = false;

  constructor() {
    this.session.onSignOut(async () => {
      if (this.on() || readKept()) await this.stop();
    });
  }

  /** From the app's frame: goes on after a reload, and when back in front. */
  keep(): void {
    if (this.kept) return;
    this.kept = true;
    const look = () => void this.resume();
    globalThis.document?.addEventListener('visibilitychange', look);
    globalThis.addEventListener?.('online', look);
    look();
  }

  /** In the tap: the phone asks its question, then the server is told. */
  async start(hours: number): Promise<boolean> {
    if (this.busy()) return false;
    const geo = globalThis.navigator?.geolocation;
    const who = this.session.me()?.staffId;
    this.problem.set(null);
    if (!geo || !who) {
      this.problem.set(geo ? 'failed' : 'unsupported');
      return false;
    }
    this.busy.set(true);
    try {
      // The position first: refused, and nobody hears of it.
      const first = await new Promise<Reading>((resolve, reject) =>
        geo.getCurrentPosition((p) => resolve(reading(p)), reject, {
          enableHighAccuracy: true,
          maximumAge: 10_000,
          timeout: FIRST_MS,
        }),
      );
      this.here.set(first);
      const until = await this.remote.share(hours * 60);
      this.until.set(until);
      writeKept({ who, until });
      this.last = null;
      await this.tell(first);
      // Ended already (stopped on another phone): the GPS stays off.
      if (this.on()) this.listen();
      return this.on();
    } catch (error) {
      this.problem.set(this.why(error));
      return false;
    } finally {
      this.busy.set(false);
    }
  }

  /** Stops at once here; the last place goes with the server's answer. */
  async stop(): Promise<void> {
    const kept = readKept();
    const who = kept?.who ?? this.session.me()?.staffId;
    this.quiet();
    this.until.set(null);
    this.here.set(null);
    this.last = null;
    this.problem.set(null);
    // Kept first: closed before the answer, the next visit tells the server.
    if (who) {
      writeKept({
        who,
        until: kept?.until ?? new Date().toISOString(),
        stop: true,
      });
    }
    try {
      await this.remote.stopSharing();
      writeKept(null);
    } catch {
      this.problem.set('stop-later');
    }
  }

  private async resume(): Promise<void> {
    if (globalThis.document?.visibilityState === 'hidden') {
      this.quiet();
      return;
    }
    const kept = readKept();
    if (!kept) return;
    await this.session.start();
    if (!this.session.ready()) return;
    // Someone else's phone now: theirs isn't this person's place.
    if (kept.who !== this.session.me()?.staffId) {
      writeKept(null);
      return;
    }
    if (kept.stop) {
      await this.stop();
      return;
    }
    if (Date.parse(kept.until) <= Date.now()) {
      this.ended();
      return;
    }
    this.until.set(kept.until);
    this.listen();
  }

  private listen(): void {
    const geo = globalThis.navigator?.geolocation;
    if (!geo || this.watch !== null) return;
    const heard = (p: GeolocationPosition) => {
      // Asked before Stop, answered after: no longer anyone's business.
      if (!this.on()) return;
      this.problem.set(null);
      this.here.set(reading(p));
      void this.tell(reading(p));
    };
    this.watch = geo.watchPosition(
      heard,
      (error) => {
        // Taken back in the phone's settings: that is a no.
        if (error.code === error.PERMISSION_DENIED) {
          void this.stop().then(() => this.problem.set('denied'));
        }
      },
      { enableHighAccuracy: true, maximumAge: 5000 },
    );
    // Someone standing still: the watch says nothing, and they are there.
    this.beat = setInterval(() => {
      const until = this.until();
      if (until && Date.parse(until) <= Date.now()) {
        this.ended();
        return;
      }
      geo.getCurrentPosition(heard, () => undefined, {
        enableHighAccuracy: true,
        maximumAge: PLACE_EVERY_MS,
        timeout: FIRST_MS,
      });
    }, PLACE_EVERY_MS);
  }

  /** Reads the GPS no more; what is shared stays as it was. */
  private quiet(): void {
    if (this.watch !== null) {
      globalThis.navigator?.geolocation?.clearWatch(this.watch);
    }
    if (this.beat !== null) clearInterval(this.beat);
    this.watch = null;
    this.beat = null;
  }

  private ended(): void {
    this.quiet();
    this.until.set(null);
    this.here.set(null);
    this.last = null;
    writeKept(null);
  }

  private async tell(at: Reading): Promise<void> {
    if (this.sending || !this.on()) return;
    const now = Date.now();
    if (!worthSending(this.last, at, now)) return;
    this.sending = true;
    try {
      const until = await this.remote.here(at);
      // Stopped here while it was on its way: nothing to go on with.
      if (!this.on()) return;
      // Null: stopped on another phone, or the time is up.
      if (until === null) this.ended();
      else this.last = { ...at, at: now };
    } catch {
      // No signal: the next reading tries again.
    } finally {
      this.sending = false;
    }
  }

  private why(error: unknown): SharingProblem {
    const code = (error as GeolocationPositionError | null)?.code;
    if (code === 1) return 'denied';
    if (code === 2 || code === 3) return 'unavailable';
    return remoteErrorKind(error) === 'offline' ? 'offline' : 'failed';
  }
}
