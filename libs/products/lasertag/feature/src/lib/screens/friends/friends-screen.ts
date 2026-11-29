import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import type { FriendsView } from '@ah/products/lasertag/domain';
import { AhAlert, AhButton } from '@ah/ui';
import { BarqI18n } from '../../i18n/barq-i18n';
import { BarqSession, problemOf } from '../../state/barq-session';

/** Friend requests by handle, and the list of friends. */
@Component({
  selector: 'lt-friends-screen',
  imports: [AhAlert, AhButton, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './friends-screen.html',
  styleUrls: ['../screen.scss', '../social.scss'],
})
export class FriendsScreen {
  protected readonly i18n = inject(BarqI18n);
  protected readonly session = inject(BarqSession);

  protected readonly view = signal<FriendsView | null>(null);
  protected readonly handle = signal('');
  protected readonly busy = signal(false);
  protected readonly problem = signal<string | null>(null);
  protected readonly status = signal<string | null>(null);

  constructor() {
    void this.run((api) => api.friends());
  }

  protected async add(event: Event): Promise<void> {
    event.preventDefault();
    const handle = this.handle().trim();
    if (!handle) return;
    const done = await this.run((api) => api.addFriend(handle));
    if (done) {
      this.handle.set('');
      this.status.set(this.i18n.t().friends.sent(handle));
    }
  }

  protected accept(id: string): void {
    void this.run((api) => api.acceptFriend(id));
  }

  protected remove(id: string): void {
    void this.run((api) => api.removeFriend(id));
  }

  private async run(
    call: (
      api: Awaited<ReturnType<BarqSession['api']>>,
    ) => Promise<FriendsView>,
  ): Promise<boolean> {
    if (!this.session.player()) return false;
    this.busy.set(true);
    this.problem.set(null);
    this.status.set(null);
    try {
      this.view.set(await call(await this.session.api()));
      return true;
    } catch (error) {
      this.problem.set(this.i18n.problem(problemOf(error)));
      return false;
    } finally {
      this.busy.set(false);
    }
  }
}
