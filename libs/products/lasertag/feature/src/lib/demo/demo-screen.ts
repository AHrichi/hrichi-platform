import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AhAlert, AhButton } from '@ah/ui';
import { BarqI18n } from '../i18n/barq-i18n';
import {
  ADDRESS_IN,
  BARQ_APP,
  DEMO_ADDRESS,
  LEAVE_FOR,
} from '../state/barq-app';
import { BarqSession } from '../state/barq-session';
import { DemoMode } from './demo-mode';

/**
 * The demo's door (ADR-0069): pick a side and look around, with no account.
 * `/demo?as=player` and `/demo?as=manager` open a side straight away, so a
 * link can be shared; the side that this app doesn't show opens in the
 * other one (ADR-0072).
 */
@Component({
  selector: 'lt-demo-screen',
  imports: [AhAlert, AhButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './demo-screen.html',
  styleUrls: ['../screens/screen.scss', './demo-screen.scss'],
})
export class DemoScreen {
  protected readonly i18n = inject(BarqI18n);
  protected readonly mode = inject(DemoMode);
  private readonly session = inject(BarqSession);
  private readonly router = inject(Router);
  private readonly own = inject(BARQ_APP).demo;
  private readonly address = inject(DEMO_ADDRESS);

  protected readonly workshop = {
    title: 'How the gear works',
    lead: 'Follow a shot, see every wire, shape the blaster’s shell in 3D.',
    open: 'Open the Workshop',
    address: inject(ADDRESS_IN)('team', '/workshop'),
  };
  protected readonly here = computed(() => this.session.demo() !== null);
  /** This app's side opens here: it has no address of its own. */
  protected readonly sides = computed(() => {
    const t = this.i18n.t().demo;
    const elsewhere = (as: 'player' | 'manager') =>
      as === this.own ? null : this.address(as);
    return [
      {
        as: 'player',
        title: t.asPlayer,
        lead: t.asPlayerLead,
        address: elsewhere('player'),
      },
      {
        as: 'manager',
        title: t.asManager,
        lead: t.asManagerLead,
        address: elsewhere('manager'),
      },
    ] as const;
  });

  constructor() {
    const as = inject(ActivatedRoute).snapshot.queryParamMap.get('as');
    if (as === this.own) void this.open();
    else if (as === 'player' || as === 'manager') {
      inject(LEAVE_FOR)(this.address(as));
    }
  }

  protected async open(): Promise<void> {
    if (this.mode.starting()) return;
    if (!this.here() && !(await this.mode.start())) return;
    await this.router.navigateByUrl('/', { replaceUrl: true });
  }
}
