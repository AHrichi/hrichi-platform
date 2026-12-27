import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AhAlert, AhButton } from '@ah/ui';
import { BarqI18n } from '../i18n/barq-i18n';
import { BarqSession, type DemoRole } from '../state/barq-session';
import { DemoMode } from './demo-mode';

/**
 * The demo's door (ADR-0069): pick a side and look around, with no account.
 * `/demo?as=player` and `/demo?as=manager` open a side straight away, so a
 * link can be shared.
 */
@Component({
  selector: 'lt-demo-screen',
  imports: [AhAlert, AhButton, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './demo-screen.html',
  styleUrls: ['../screens/screen.scss', './demo-screen.scss'],
})
export class DemoScreen {
  protected readonly i18n = inject(BarqI18n);
  protected readonly mode = inject(DemoMode);
  private readonly session = inject(BarqSession);
  private readonly router = inject(Router);

  protected readonly workshop = {
    title: 'How the gear works',
    lead: 'Follow a shot, see every wire, shape the blaster’s shell in 3D.',
    open: 'Open the Workshop',
  };
  protected readonly current = computed(() => this.session.demo()?.as ?? null);
  protected readonly sides = computed(() => {
    const t = this.i18n.t().demo;
    return [
      { as: 'player' as const, title: t.asPlayer, lead: t.asPlayerLead },
      { as: 'manager' as const, title: t.asManager, lead: t.asManagerLead },
    ];
  });

  constructor() {
    const as = inject(ActivatedRoute).snapshot.queryParamMap.get('as');
    if (as === 'player' || as === 'manager') void this.open(as);
  }

  protected async open(as: DemoRole): Promise<void> {
    if (this.mode.starting()) return;
    if (this.current() !== as && !(await this.mode.start(as))) return;
    await this.router.navigateByUrl(as === 'manager' ? '/staff' : '/', {
      replaceUrl: true,
    });
  }
}
