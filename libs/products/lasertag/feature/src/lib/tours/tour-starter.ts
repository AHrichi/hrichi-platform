import { inject, Injectable, Injector, signal } from '@angular/core';
import { BARQ_APP } from '../state/barq-app';
import { type AppTour, stepAt } from './app-tour';

/** Starts this app's tour, loading what it needs the first time. */
@Injectable({ providedIn: 'root' })
export class TourStarter {
  private readonly injector = inject(Injector);
  private readonly app = inject(BARQ_APP);
  /** Set once someone asked for it: the frame may load the card. */
  readonly tour = signal<AppTour | null>(null);

  /**
   * From the start, or from the page at `path`. `opener` gets the focus
   * back at the end.
   */
  async start(opener: HTMLElement | null, path?: string): Promise<void> {
    const [{ TourService }, tour] = await Promise.all([
      import('./tour-kit'),
      this.app.tour(),
    ]);
    this.tour.set(tour);
    this.injector
      .get(TourService)
      .start(tour.definition, opener, path ? stepAt(tour.definition, path) : 0);
  }
}
