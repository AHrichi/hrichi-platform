import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { crossroadsRound, seededRandom } from '@ah/products/code-route/domain';
import { AhButton } from '@ah/ui';
import { RouteI18n } from '../i18n/route-i18n';
import { ProgressStore } from '../state/progress-store';
import { CrossroadsPicture } from '../ui/crossroads-picture';
import { CrIcon } from '../ui/icon';

/** A new crossroads each time: tap the cars in the order they go. */
@Component({
  selector: 'cr-crossroads-screen',
  imports: [AhButton, CrIcon, CrossroadsPicture, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './crossroads-screen.html',
  styleUrls: ['./screen.scss', './crossroads-screen.scss'],
})
export class CrossroadsScreen {
  protected readonly i18n = inject(RouteI18n);
  private readonly progress = inject(ProgressStore);
  private readonly random = seededRandom(Math.floor(Math.random() * 1e9));

  protected readonly round = signal(crossroadsRound(this.random));
  /** The cars tapped so far, in order; only right ones stay. */
  protected readonly tapped = signal<readonly string[]>([]);
  protected readonly missed = signal<string | null>(null);
  private readonly clean = signal(true);
  protected readonly streak = signal(0);

  protected readonly places = computed(() =>
    Object.fromEntries(this.tapped().map((id, i) => [id, i + 1])),
  );
  protected readonly done = computed(
    () => this.tapped().length === this.round().cars.length,
  );
  protected readonly why = computed(() => {
    const t = this.i18n.t().crossroads;
    return this.round().order.map((step) => {
      const car = this.colour(step.car);
      // The last car it waited for is the one that decided its place.
      const reason = step.waited[step.waited.length - 1];
      return reason
        ? t.waits(car, this.colour(reason.car), t.reasons[reason.why])
        : t.first(car);
    });
  });

  private colour(id: string): string {
    const car = this.round().cars.find((c) => c.id === id);
    return car ? this.i18n.t().crossroads.colours[car.colour] : '';
  }

  protected pick(id: string): void {
    if (this.done() || this.tapped().includes(id)) return;
    const next = this.round().order[this.tapped().length].car;
    if (id !== next) {
      this.missed.set(this.i18n.t().crossroads.wrong(this.colour(next)));
      if (this.clean()) this.mark(false);
      this.clean.set(false);
      return;
    }
    this.missed.set(null);
    this.tapped.update((all) => [...all, id]);
    if (this.done() && this.clean()) this.mark(true);
  }

  private mark(right: boolean): void {
    this.streak.update((n) => (right ? n + 1 : 0));
    this.progress.addMarks([{ skill: 'priority', right }]);
  }

  protected next(): void {
    this.round.set(crossroadsRound(this.random));
    this.tapped.set([]);
    this.missed.set(null);
    this.clean.set(true);
  }
}
