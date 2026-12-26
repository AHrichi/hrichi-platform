import {
  computed,
  inject,
  Injectable,
  InjectionToken,
  signal,
} from '@angular/core';
import { SwPush } from '@angular/service-worker';
import {
  DemoNotices,
  type NoticeRemote,
  type PushAddress,
  remoteErrorKind,
  SupabaseNotices,
} from '@ah/products/gabes/data-access';
import {
  deviceOf,
  type NoticeDevice,
  NOTICE_TOPICS,
  type NoticeTopic,
  topicsFor,
} from '@ah/products/gabes/domain';
import { type BrowserLike, WebPushDevice } from '@ah/platform/web-push';
import { ParkClient } from '../../park/park-client';
import { ParkSession } from '../../park/park-session';
import { BuildI18n } from '../build-i18n';

export const NOTICE_REMOTE = new InjectionToken<NoticeRemote>('NOTICE_REMOTE', {
  providedIn: 'root',
  factory: () => {
    const client = inject(ParkClient);
    return client.enabled
      ? new SupabaseNotices(() => client.get())
      : new DemoNotices();
  },
});

/** This browser's push, injectable for tests. */
export const PUSH_BROWSER = new InjectionToken<WebPushDevice>('PUSH_BROWSER', {
  providedIn: 'root',
  factory: () => new WebPushDevice(globalThis as unknown as BrowserLike),
});

/**
 * Where notifications stand on this device:
 * - `checking`: asking the browser and the server;
 * - `on` / `off`;
 * - `stopped`: they were on, and the browser dropped them by itself (a
 *   phone does, when an app isn't opened for long);
 * - `blocked`: refused in the browser's or the phone's settings;
 * - `install-first`: an iPhone only tells apps on its Home Screen;
 * - `no-worker`: this copy of the app isn't installed (a preview);
 * - `unsupported`: this browser has no push;
 * - `demo`: the demo park sends nothing.
 */
export type NotificationState =
  | 'checking'
  | 'on'
  | 'off'
  | 'stopped'
  | 'blocked'
  | 'install-first'
  | 'no-worker'
  | 'unsupported'
  | 'demo';

export type NotificationProblem = 'offline' | 'failed' | 'gone';

/** What this device was last told to listen for, kept on it. */
interface Kept {
  readonly topics: readonly NoticeTopic[];
  readonly lang: string;
  readonly at: number;
  /** Every topic there was to choose from then. */
  readonly knew?: readonly NoticeTopic[];
}

/** The topics from before a choice also kept what it was made from. */
const FIRST_TOPICS: readonly NoticeTopic[] = [
  'requests',
  'cinema',
  'open-day',
  'camps',
  'courses',
];

/**
 * What a phone listens for, of what its person may hear about: what was
 * chosen on it, and what didn't exist when they chose (nudges, ADR-0066).
 */
function stillWanted(
  kept: Kept,
  may: readonly NoticeTopic[],
): readonly NoticeTopic[] {
  const knew = kept.knew ?? FIRST_TOPICS;
  return may.filter((t) => kept.topics.includes(t) || !knew.includes(t));
}

const KEPT = 'gabes-notifications';
const LATER = 'gabes-notifications-later';
const DAY = 24 * 60 * 60 * 1000;

function read<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') as T | null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): void {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Blocked storage: the server still knows this device.
  }
}

/**
 * Notifications on this phone when someone books (ADR-0049) or a teammate
 * nudges (ADR-0066). The
 * browser holds the subscription, the server knows whose it is and what it
 * wants, and this keeps the two in step.
 */
@Injectable({ providedIn: 'root' })
export class TeamNotifications {
  private readonly remote = inject(NOTICE_REMOTE);
  private readonly push = inject(PUSH_BROWSER);
  private readonly session = inject(ParkSession);
  private readonly i18n = inject(BuildI18n);
  private readonly worker = inject(SwPush, { optional: true });

  readonly state = signal<NotificationState>('checking');
  readonly devices = signal<readonly NoticeDevice[]>([]);
  /** This device's push address, once subscribed. */
  readonly endpoint = signal<string | null>(null);
  readonly busy = signal(false);
  readonly problem = signal<NotificationProblem | null>(null);
  /** Goes up when a notification arrives while the app is open. */
  readonly arrived = signal(0);

  /** What this person may be told about. */
  readonly offered = computed(() => {
    const me = this.session.me();
    return me ? topicsFor((p) => me.permissions.includes(p)) : [];
  });
  /** What this device listens for, or would, once on. */
  readonly topics = signal<readonly NoticeTopic[]>([]);
  readonly others = computed(() =>
    this.devices().filter((d) => d.endpoint !== this.endpoint()),
  );

  private readonly later = signal(!!read<boolean>(LATER));
  /** Worth offering on a page: it can be turned on, and isn't. */
  readonly invite = computed(
    () =>
      this.offered().length > 0 &&
      (this.state() === 'stopped' ||
        (!this.later() && ['off', 'install-first'].includes(this.state()))),
  );

  /** Fetched before the tap: Safari only asks for permission in the tap. */
  private key: string | null = null;

  constructor() {
    this.session.onSignOut(() => this.forgetDevice());
    if (this.worker?.isEnabled) {
      this.worker.messages.subscribe(() => this.arrived.update((n) => n + 1));
    }
  }

  /** Reads where this device stands; the page and the invitation call it. */
  async check(): Promise<void> {
    this.problem.set(null);
    this.topics.set(this.wanted());
    if (this.remote.demo) {
      this.state.set('demo');
      return;
    }
    const support = this.push.support();
    if (support !== 'ready') {
      this.state.set(support === 'no-service-worker' ? 'no-worker' : support);
      return;
    }
    if (!(await this.push.registration())) {
      this.state.set('no-worker');
      return;
    }
    const current = await this.push.current().catch(() => null);
    this.endpoint.set(current?.endpoint ?? null);
    let known: readonly NoticeDevice[] | null = null;
    try {
      known = await this.remote.devices();
      this.devices.set(known);
    } catch {
      // No signal: the browser's word is enough to say on or off.
    }
    const here = known?.find((d) => d.endpoint === current?.endpoint);
    if (here) this.topics.set(here.topics);
    if (current && (here || !known)) this.state.set('on');
    else if (this.push.permission() === 'denied') this.state.set('blocked');
    else this.state.set(read<Kept>(KEPT) && !current ? 'stopped' : 'off');
    if (this.state() !== 'on' && this.state() !== 'blocked') {
      this.key = await this.remote.key().catch(() => null);
    }
  }

  async turnOn(): Promise<boolean> {
    return this.run(async () => {
      const key = this.key ?? (await this.remote.key());
      let address: PushAddress;
      try {
        address = await this.push.subscribe(key);
      } catch (error) {
        if (this.push.permission() === 'denied') {
          this.state.set('blocked');
          return;
        }
        // The question was closed without an answer: nothing went wrong.
        if (this.push.permission() !== 'granted') return;
        throw error;
      }
      try {
        await this.save(address, this.topics());
      } catch (error) {
        await this.push.unsubscribe();
        throw error;
      }
      this.state.set('on');
    });
  }

  async turnOff(): Promise<boolean> {
    return this.run(async () => {
      const endpoint = this.endpoint();
      // The server first: if it can't be told, the phone stays as it was.
      if (endpoint) await this.remote.remove(endpoint);
      await this.push.unsubscribe();
      write(KEPT, null);
      this.endpoint.set(null);
      this.devices.update((all) => all.filter((d) => d.endpoint !== endpoint));
      this.state.set('off');
      this.key = await this.remote.key().catch(() => null);
    });
  }

  /** One topic more or less; the last one stays (turning off is a button). */
  async setTopic(topic: NoticeTopic, on: boolean): Promise<boolean> {
    const next = NOTICE_TOPICS.filter((t) =>
      t === topic ? on : this.topics().includes(t),
    );
    if (!next.length) return false;
    if (this.state() !== 'on') {
      this.topics.set(next);
      return true;
    }
    return this.run(async () => {
      const address = await this.push.current();
      if (!address) {
        this.state.set('stopped');
        return;
      }
      await this.save(address, next);
    });
  }

  async test(): Promise<boolean> {
    return this.run(async () => {
      const endpoint = this.endpoint();
      if (!endpoint) return;
      try {
        await this.remote.test(endpoint);
      } catch (error) {
        if ((error as Error).message === 'gone') {
          this.problem.set('gone');
          this.state.set('stopped');
          return;
        }
        throw error;
      }
    });
  }

  /** Stops them on another of this person's devices (a lost phone). */
  async removeDevice(device: NoticeDevice): Promise<boolean> {
    return this.run(async () => {
      await this.remote.remove(device.endpoint);
      this.devices.update((all) => all.filter((d) => d.id !== device.id));
    });
  }

  /** "Not now" on the invitation: the page in the menu stays. */
  notNow(): void {
    this.later.set(true);
    write(LATER, true);
    if (this.state() === 'stopped') {
      write(KEPT, null);
      this.state.set('off');
    }
  }

  /**
   * Once a day, when the app opens on a device that has them on: tells the
   * server again, with today's language and the server's current key. A
   * browser may change its address on its own, and this catches it.
   */
  async keep(now = Date.now()): Promise<void> {
    const kept = read<Kept>(KEPT);
    if (!kept || this.remote.demo || !this.session.ready()) return;
    if (now - kept.at < DAY && kept.lang === this.i18n.lang()) return;
    if (this.push.permission() !== 'granted') return;
    try {
      const address = await this.push.subscribe(await this.remote.key());
      const topics = stillWanted(kept, this.offered());
      if (topics.length) await this.save(address, topics, now);
    } catch {
      // No signal, or the browser is busy: tomorrow does.
    }
  }

  /** A phone nobody is signed in on hears nothing. */
  private async forgetDevice(): Promise<void> {
    if (this.remote.demo || !read<Kept>(KEPT)) return;
    const address = await this.push.current().catch(() => null);
    if (address) await this.remote.remove(address.endpoint).catch(() => null);
    // Even if the server couldn't be told: its next send finds it gone.
    await this.push.unsubscribe().catch(() => null);
    write(KEPT, null);
    this.endpoint.set(null);
    this.devices.set([]);
    this.state.set('checking');
  }

  /** What was chosen before, or everything this person may hear about. */
  private wanted(): readonly NoticeTopic[] {
    const may = this.offered();
    const kept = read<Kept>(KEPT);
    const topics = kept ? stillWanted(kept, may) : [];
    return topics.length ? topics : may;
  }

  private async save(
    address: PushAddress,
    topics: readonly NoticeTopic[],
    now = Date.now(),
  ): Promise<void> {
    const lang = this.i18n.lang();
    const label = deviceOf(globalThis.navigator?.userAgent ?? '');
    await this.remote.save(address, { topics, lang, label });
    write(KEPT, {
      topics,
      lang,
      at: now,
      knew: NOTICE_TOPICS,
    } satisfies Kept);
    this.topics.set(topics);
    this.endpoint.set(address.endpoint);
    this.devices.set(await this.remote.devices().catch(() => this.devices()));
  }

  /** False when it went wrong; `problem` says how. */
  private async run(work: () => Promise<void>): Promise<boolean> {
    if (this.busy()) return false;
    this.busy.set(true);
    this.problem.set(null);
    try {
      await work();
      return this.problem() === null;
    } catch (error) {
      this.problem.set(
        remoteErrorKind(error) === 'offline' ? 'offline' : 'failed',
      );
      return false;
    } finally {
      this.busy.set(false);
    }
  }
}
