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
  type NudgeWords,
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
export type WordsProblem = 'empty' | 'too-many' | 'offline' | 'failed';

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
  /** What to say beyond the five: the team's, then this person's own. */
  readonly words = signal<readonly NudgeWords[]>([]);
  readonly busy = signal(false);
  /** The time "8 min ago" is counted from; moves on with each reading. */
  readonly now = signal(new Date());

  readonly me = computed(() => this.session.me()?.staffId ?? null);
  readonly canLocate = computed(() => this.session.can('team.locate'));
  /** Everyone a nudge to the whole team goes to (ADR-0068). */
  readonly reachable = computed(() =>
    this.team().filter((t) => t.opens && t.id !== this.me()),
  );
  readonly canShareWords = computed(() => this.session.can('staff.manage'));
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
      this.words.set([]);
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

  async readWords(): Promise<void> {
    await this.session.start();
    if (!this.session.ready()) return;
    try {
      this.words.set(await this.remote.words());
    } catch {
      // No signal: the five are always there, and what was read stays.
    }
  }

  /** Adds to the list; its id, or why it wasn't kept. */
  async addWords(
    words: string,
    everyone: boolean,
  ): Promise<{ readonly id: string } | { readonly problem: WordsProblem }> {
    if (this.busy()) return { problem: 'failed' };
    this.busy.set(true);
    try {
      const id = await this.remote.addWords(words, everyone);
      await this.readWords();
      return { id };
    } catch (error) {
      if ((error as Error).message === 'too-many') {
        return { problem: 'too-many' };
      }
      return {
        problem: remoteErrorKind(error) === 'offline' ? 'offline' : 'failed',
      };
    } finally {
      this.busy.set(false);
    }
  }

  /** False when it couldn't be taken off; it then stays. */
  async removeWords(id: string): Promise<boolean> {
    if (this.busy()) return false;
    this.busy.set(true);
    try {
      await this.remote.removeWords(id);
      await this.readWords();
      return true;
    } catch {
      return false;
    } finally {
      this.busy.set(false);
    }
  }

  /** Sends it; whether a phone rings, or why it didn't go. */
  async nudge(
    to: string,
    say: NudgeKind | NudgeWords,
  ): Promise<{ readonly hears: boolean } | NudgeProblem> {
    return this.send(() =>
      typeof say === 'string'
        ? this.remote.nudge(to, say)
        : this.remote.nudgeWith(to, say.id),
    );
  }

  /** To everyone at once: null when it went, or why it didn't. */
  async nudgeTeam(say: NudgeKind | NudgeWords): Promise<NudgeProblem | null> {
    return this.send(() => this.remote.nudgeTeam(say).then(() => null));
  }

  private async send<T>(go: () => Promise<T>): Promise<T | NudgeProblem> {
    if (this.busy()) return 'too-soon';
    this.busy.set(true);
    try {
      return await go();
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
