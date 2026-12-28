import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import {
  featuresAt,
  LAUNCH_STEPS,
  launchStep,
} from '@ah/products/lasertag/domain';
import { AhAlert, AhButton } from '@ah/ui';
import { BarqI18n } from '../../i18n/barq-i18n';
import { VenueDesk } from '../../state/venue-desk';
import { TeamI18n } from '../team-i18n';

/**
 * What the players' app shows, opened one step at a time (ADR-0070), so
 * people get to know each thing before the next one arrives.
 */
@Component({
  selector: 'lt-launch-page',
  imports: [AhAlert, AhButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './launch-page.html',
  styleUrls: [
    '../../screens/screen.scss',
    '../pages/pages.scss',
    './launch-page.scss',
  ],
})
export class LaunchPage {
  protected readonly i18n = inject(BarqI18n);
  protected readonly team = inject(TeamI18n);
  protected readonly desk = inject(VenueDesk);

  protected readonly said = signal('');
  /** Nobody chose yet: the whole app is open. */
  protected readonly unchosen = computed(
    () => this.desk.venue()?.launch === null,
  );
  protected readonly steps = computed(() => {
    const t = this.team.t().launch;
    const at = launchStep(this.desk.venue()?.launch ?? null);
    return LAUNCH_STEPS.map((step, i) => ({
      id: step.id,
      index: i,
      number: this.i18n.num(i + 1),
      ...t.steps[step.id],
      state: i <= at ? 'open' : i === at + 1 ? 'next' : 'later',
      /** The last open one closes first; the first one never does. */
      closes: i === at && i > 0,
    })) as readonly (typeof t.steps.stats & {
      readonly id: string;
      readonly index: number;
      readonly number: string;
      readonly state: 'open' | 'next' | 'later';
      readonly closes: boolean;
    })[];
  });

  /** Opens everything up to a step, and nothing after it. */
  protected async upTo(index: number): Promise<void> {
    this.said.set('');
    const done = await this.desk.manage((api, slug) =>
      api.setLaunch(slug, featuresAt(index)),
    );
    if (done) this.said.set(this.team.t().launch.saved);
  }
}
