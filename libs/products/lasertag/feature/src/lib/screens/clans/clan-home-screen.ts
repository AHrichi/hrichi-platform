import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  type ClanSummary,
  FIRST_VENUE_SLUG,
  type MyClanView,
} from '@ah/products/lasertag/domain';
import { AhAlert, AhButton } from '@ah/ui';
import { BarqI18n } from '../../i18n/barq-i18n';
import { BarqSession, problemOf } from '../../state/barq-session';

/**
 * The player's clan at a glance: their clan or the clans recruiting, the
 * transfer window, invitations and requests, and their clan history.
 */
@Component({
  selector: 'lt-clan-home-screen',
  imports: [AhAlert, AhButton, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './clan-home-screen.html',
  styleUrls: ['../screen.scss', '../social.scss'],
})
export class ClanHomeScreen {
  protected readonly i18n = inject(BarqI18n);
  protected readonly session = inject(BarqSession);
  private readonly router = inject(Router);

  protected readonly mine = signal<MyClanView | null>(null);
  protected readonly recruiting = signal<readonly ClanSummary[]>([]);
  protected readonly problem = signal<string | null>(null);
  protected readonly busy = signal(false);

  protected readonly name = signal('');
  protected readonly tag = signal('');
  protected readonly motto = signal('');

  constructor() {
    void this.load();
  }

  private async load(): Promise<void> {
    if (!this.session.player()) return;
    await this.attempt(async (api) => {
      const [mine, clans] = await Promise.all([api.myClan(), api.clans(true)]);
      this.mine.set(mine);
      this.recruiting.set(clans);
    });
  }

  protected asked(clanId: string): boolean {
    return (this.mine()?.requests ?? []).some((r) => r.clanId === clanId);
  }

  protected async found(event: Event): Promise<void> {
    event.preventDefault();
    await this.attempt(async (api) => {
      const view = await api.createClan({
        name: this.name(),
        tag: this.tag(),
        motto: this.motto(),
        venue: FIRST_VENUE_SLUG,
      });
      await this.router.navigate(['/clans', view.clan.tag]);
    });
  }

  protected ask(clanId: string): void {
    void this.attempt(async (api) =>
      this.mine.set(await api.askToJoin(clanId)),
    );
  }

  protected answer(requestId: string, accept: boolean): void {
    void this.attempt(async (api) => {
      this.mine.set(await api.answerRequest(requestId, accept));
      this.recruiting.set(await api.clans(true));
    });
  }

  private async attempt(
    work: (api: Awaited<ReturnType<BarqSession['api']>>) => Promise<void>,
  ): Promise<void> {
    this.busy.set(true);
    this.problem.set(null);
    try {
      await work(await this.session.api());
    } catch (error) {
      this.problem.set(this.i18n.problem(problemOf(error)));
    } finally {
      this.busy.set(false);
    }
  }
}
