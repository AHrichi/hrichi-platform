import { computed, inject, Injectable, signal } from '@angular/core';
import { remoteErrorKind } from '@ah/products/gabes/data-access';
import {
  type AppPermission,
  passwordAllowed,
  loginOf,
  type Me,
} from '@ah/products/gabes/domain';
import type { Session } from '@supabase/supabase-js';
import { CheckSync } from './check-sync';
import { ParkClient } from './park-client';
import { PARK_REMOTE } from './park-remote.token';

/**
 * - `starting`: reading the stored session;
 * - `signed-out`: nobody on this phone;
 * - `needs-password`: signed in with a one-time password, which must be
 *   replaced first;
 * - `not-staff`: signed in, but not active staff (dismissed, say);
 * - `ready`: someone the app knows, with their permissions.
 */
export type SessionStatus =
  'starting' | 'signed-out' | 'needs-password' | 'not-staff' | 'ready';

export type SignInProblem = 'wrong' | 'offline' | 'failed';
export type PasswordProblem =
  'weak' | 'mismatch' | 'wrongCurrent' | 'same' | 'offline' | 'failed';

/** Who was signed in last, so the phone still knows them with no signal. */
const ME_KEY = 'gabes-me';

/**
 * Who is using this phone and what they may do (ADR-0035). The app shows
 * screens from `can()`; the database's policies are what actually decide.
 * In the demo there's no sign-in: the made-up owner may do everything.
 */
@Injectable({ providedIn: 'root' })
export class ParkSession {
  private readonly client = inject(ParkClient);
  private readonly remote = inject(PARK_REMOTE);
  private readonly sync = inject(CheckSync);
  private started: Promise<void> | null = null;
  private readonly leaving: (() => Promise<void>)[] = [];

  readonly enabled = this.client.enabled;
  readonly status = signal<SessionStatus>('starting');
  readonly me = signal<Me | null>(null);
  readonly ready = computed(() => this.status() === 'ready');

  /** Restores the session once; every guard waits on this. */
  start(): Promise<void> {
    this.started ??= this.restore();
    return this.started;
  }

  can(permission: AppPermission): boolean {
    return this.me()?.permissions.includes(permission) ?? false;
  }

  async signIn(name: string, password: string): Promise<SignInProblem | null> {
    try {
      const auth = (await this.client.get()).auth;
      const { data, error } = await auth.signInWithPassword({
        email: loginOf(name),
        password,
      });
      if (error) {
        return /fetch|network|load failed/i.test(error.message)
          ? 'offline'
          : error.status === 400
            ? 'wrong'
            : 'failed';
      }
      await this.settle(data.session);
      return null;
    } catch {
      return 'offline';
    }
  }

  /** Replaces a one-time password with the person's own. */
  async changePassword(
    password: string,
    again: string,
    current: string | null = null,
  ): Promise<PasswordProblem | null> {
    if (!passwordAllowed(password, await this.names())) return 'weak';
    if (password !== again) return 'mismatch';
    if (current !== null && current === password) return 'same';
    if (!this.enabled) return null; // the demo has no passwords
    try {
      if (current !== null) {
        const checked = await this.check(current);
        if (checked) return checked;
      }
      const auth = (await this.client.get()).auth;
      const { error } = await auth.updateUser({
        password,
        data: { temporary_password: false },
      });
      if (error) {
        return /fetch|network|load failed/i.test(error.message)
          ? 'offline'
          : error.code === 'weak_password'
            ? 'weak'
            : 'failed';
      }
      const { data } = await auth.getSession();
      const userId = data.session?.user.id;
      await this.settle(data.session);
      // For the action log; a password saved without it is still saved.
      if (userId) {
        await this.remote.notePassword(userId, 'chosen').catch(() => undefined);
      }
      return null;
    } catch {
      return 'offline';
    }
  }

  /** The person's names, which a password must not contain. */
  private async names(): Promise<string[]> {
    const names = [this.me()?.fullName ?? ''];
    if (this.enabled) {
      try {
        const { data } = await (await this.client.get()).auth.getSession();
        names.push((data.session?.user.email ?? '').split('@')[0] ?? '');
      } catch {
        // Only the full name, then.
      }
    }
    return names.filter(Boolean);
  }

  /** Whether `password` is this person's, on a client of its own. */
  private async check(password: string): Promise<PasswordProblem | null> {
    const { data } = await (await this.client.get()).auth.getSession();
    const email = data.session?.user.email;
    if (!email) return 'failed';
    const probe = await this.client.probe();
    const { error } = await probe.auth.signInWithPassword({ email, password });
    if (error) {
      return /fetch|network|load failed/i.test(error.message)
        ? 'offline'
        : error.status === 400
          ? 'wrongCurrent'
          : 'failed';
    }
    await probe.auth.signOut({ scope: 'local' }).catch(() => undefined);
    return null;
  }

  /** Something to undo while this person can still be named to the server. */
  onSignOut(work: () => Promise<void>): void {
    this.leaving.push(work);
  }

  /**
   * Signs out on this phone only. Refused while events wait to be sent:
   * they belong to this person and would be refused under anyone else.
   */
  async signOut(): Promise<boolean> {
    if (this.sync.pendingCount() > 0) return false;
    for (const work of this.leaving) await work().catch(() => undefined);
    if (this.enabled) {
      await (await this.client.get()).auth.signOut({ scope: 'local' });
    }
    this.forget();
    this.status.set(this.enabled ? 'signed-out' : 'ready');
    return true;
  }

  private async restore(): Promise<void> {
    if (!this.enabled) {
      this.me.set(await this.remote.me());
      this.status.set('ready');
      return;
    }
    try {
      const { data } = await (await this.client.get()).auth.getSession();
      await this.settle(data.session);
    } catch {
      this.status.set('signed-out');
    }
  }

  /** From a session (or none) to a status, asking the server who it is. */
  private async settle(session: Session | null): Promise<void> {
    if (!session) {
      this.forget();
      this.status.set('signed-out');
      return;
    }
    if (session.user.user_metadata?.['temporary_password'] === true) {
      this.status.set('needs-password');
      return;
    }
    try {
      const me = await this.remote.me();
      this.me.set(me);
      if (me) this.remember(me);
      else this.forget();
      this.status.set(me ? 'ready' : 'not-staff');
    } catch (error) {
      // No signal: the person last signed in here, as they were then. The
      // server still checks every write against who they are now.
      const cached = this.cached(session.user.id);
      if (cached && remoteErrorKind(error) === 'offline') {
        this.me.set(cached);
        this.status.set('ready');
      } else {
        this.status.set('signed-out');
      }
    }
  }

  private remember(me: Me): void {
    try {
      localStorage.setItem(ME_KEY, JSON.stringify(me));
    } catch {
      // Blocked storage: the phone just won't know them offline.
    }
  }

  private cached(userId: string): Me | null {
    try {
      const me = JSON.parse(
        localStorage.getItem(ME_KEY) ?? 'null',
      ) as Me | null;
      return me?.staffId === userId ? me : null;
    } catch {
      return null;
    }
  }

  private forget(): void {
    this.me.set(null);
    try {
      localStorage.removeItem(ME_KEY);
    } catch {
      // Nothing to forget.
    }
  }
}
