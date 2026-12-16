import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { AhBadge, AhButton } from '@ah/ui';
import { GabesI18n } from '../i18n/gabes-i18n';
import { type ChapterId, minutesFor } from './gabes-wizard';
import { WizardService } from './wizard.service';

/**
 * The wizard's start page (`/tour`): the whole tour in one go, or the
 * parts someone picks. Each part says how long it is and whether it's
 * been seen on this phone. Only the parts for this person's role show.
 */
@Component({
  selector: 'ga-tour-screen',
  imports: [AhBadge, AhButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tour-screen.html',
  styleUrls: ['../inputs/inputs.scss', './tour-screen.scss'],
})
export class TourScreen {
  protected readonly i18n = inject(GabesI18n);
  protected readonly wizard = inject(WizardService);

  /** Chosen parts; starts with the ones not seen yet. */
  protected readonly chosen = signal<ReadonlySet<ChapterId>>(this.unseen());
  protected readonly message = signal('');
  protected readonly problem = signal('');

  protected readonly allSteps = computed(() => this.wizard.stepCount());

  protected readonly chosenSteps = computed(() =>
    this.wizard.stepCount([...this.chosen()]),
  );

  protected minutes(steps: number): string {
    return this.i18n.num(minutesFor(steps));
  }

  protected toggle(id: ChapterId, on: boolean): void {
    this.problem.set('');
    this.chosen.update((set) => {
      const next = new Set(set);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  protected chooseAll(): void {
    this.chosen.set(new Set(this.wizard.chapters().map((c) => c.id)));
  }

  protected chooseNone(): void {
    this.chosen.set(new Set());
  }

  protected chooseUnseen(): void {
    this.chosen.set(this.unseen());
  }

  protected startAll(opener: HTMLElement): void {
    this.message.set('');
    this.wizard.start(undefined, opener);
  }

  protected startChosen(opener: HTMLElement): void {
    this.message.set('');
    if (this.chosen().size === 0) {
      this.problem.set(this.i18n.t().tour.noneChosen);
      return;
    }
    this.wizard.start([...this.chosen()], opener);
  }

  protected reset(): void {
    this.wizard.reset();
    this.chooseUnseen();
    this.message.set(this.i18n.t().tour.resetDone);
  }

  private unseen(): Set<ChapterId> {
    const done = this.wizard.done();
    return new Set(
      this.wizard
        .chapters()
        .map((c) => c.id)
        .filter((id) => !done.has(id)),
    );
  }
}
