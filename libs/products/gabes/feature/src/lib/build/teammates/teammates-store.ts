import {
  computed,
  effect,
  inject,
  Injectable,
  InjectionToken,
  signal,
  untracked,
} from '@angular/core';
import {
  DemoTeammates,
  remoteErrorKind,
  SupabaseTeammates,
  type TeammateRemote,
} from '@ah/products/gabes/data-access';
import {
  type Nudge,
  type NudgeAnswer,
  type NudgeKind,
  type Teammate,
  waitingFor,
} from '@ah/products/gabes/domain';
import { ParkClient } from '../../park/park-client';
import { ParkSession } from '../../park/park-session';
import { TeamNotifications } from '../notifications/team-notifications';

export const TEAMMATE_REMOTE = new InjectionToken<TeammateRemote>(
  'TEAMMATE_REMOTE',
  {
    providedIn: 'root',
    factory: () => {
      const client = inject(ParkClient);
      return client.enabled
        ? new SupabaseTeammates(() => client.get())
        : new DemoTeammates();
    },
  },
);

export type NudgeProblem = 'too-soon' | 'too-many' | 'offline' | 'failed';

/** How often an open app asks for nudges, for who has notifications off. */
export const NUDGES_EVERY_MS = 60_000;

const hidden = () => globalThis.document?.visibilityState === 'hidden';

/**
 * The team, and the nudges to and from this person (ADR-0066). The nudges
 * are read wherever they are in the app, since the bar is over every page;
 * the team only where it is shown.
 */
@Injectable({ providedIn: 'root' })
export class TeammatesStore {
  private readonly remote = inject(TEAMMATE_REMOTE);
  private readonly session = inject(ParkSession);
  private readonly notifications = inject(TeamNotifications);
  readonly demo = this.remote.demo;

  readonly team = signal<readonly Teammate[]>([]);
  readonly state = signal<'loading' | 'ready' | 'offline' | 'failed'>(
    'loading',
  );
  readonly nudges = signal<readonly Nudge[]>([]);
  readonly busy = signal(false);
  /** The time "8 min ago" is counted from; moves on with each reading. */
  readonly now = signal(new Date());

  readonly me = computed(() => this.session.me()?.staffId ?? null);
  readonly canLocate = computed(() => this.session.can('team.locate'));
  /** Nudges asking for an answer, the newest first. */
  readonly waiting = computed(() => {
    const me = this.me();
    return me ? waitingFor(this.nudges(), me, this.now()) : [];
  });

  private started = false;

  constructor() {
    this.session.onSignOut(async () => {
      this.team.set([]);
      this.nudges.set([]);
      this.state.set('loading');
    });
    // A notification came while the app is open: it may be a nudge.
    effect(() => {
      if (this.notifications.arrived() > 0) {
        untracked(() => void this.readNudges());
      }
    });
  }

  /** From the app's frame: keeps the bar up to date, while in front. */
  keep(): void {
    if (this.started) return;
    this.started = true;
    const look = () => {
      if (!hidden()) void this.readNudges();
    };
    setInterval(look, NUDGES_EVERY_MS);
    globalThis.document?.addEventListener('visibilitychange', look);
    globalThis.addEventListener?.('online', look);
    look();
  }

  async readNudges(): Promise<void> {
    await this.session.start();
    if (!this.session.ready()) return;
    try {
      this.nudges.set([...(await this.remote.nudges())]);
    } catch {
      // No signal: what is on screen stays, and the next look tries again.
    }
    this.now.set(new Date());
  }

  async readTeam(): Promise<void> {
    await this.session.start();
    if (!this.session.ready()) return;
    try {
      this.team.set(await this.remote.team());
      this.state.set('ready');
    } catch (error) {
      // What was read stays, with its age; only an empty page says why.
      if (!this.team().length) {
        this.state.set(
          remoteErrorKind(error) === 'offline' ? 'offline' : 'failed',
        );
      }
    }
    this.now.set(new Date());
  }

  /** Sends it; whether a phone rings, or why it didn't go. */
  async nudge(
    to: string,
    kind: NudgeKind,
  ): Promise<{ readonly hears: boolean } | NudgeProblem> {
    if (this.busy()) return 'too-soon';
    this.busy.set(true);
    try {
      return await this.remote.nudge(to, kind);
    } catch (error) {
      const said = (error as Error).message;
      if (said === 'too-soon' || said === 'too-many') return said;
      return remoteErrorKind(error) === 'offline' ? 'offline' : 'failed';
    } finally {
      this.busy.set(false);
      void this.readNudges();
    }
  }

  /** False when it couldn't be sent; the nudge then stays. */
  async answer(nudge: Nudge, answer: NudgeAnswer): Promise<boolean> {
    if (this.busy()) return false;
    this.busy.set(true);
    try {
      await this.remote.answer(nudge.id, answer);
      await this.readNudges();
      return true;
    } catch {
      return false;
    } finally {
      this.busy.set(false);
    }
  }
}
