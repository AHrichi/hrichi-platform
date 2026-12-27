import { inject, Injectable, Injector, signal } from '@angular/core';
import type { TourSide } from './tours';

/** Starts a tour, loading what tours need the first time. */
@Injectable({ providedIn: 'root' })
export class TourStarter {
  private readonly injector = inject(Injector);
  /** Someone asked for a tour: the shell may load the card that shows it. */
  readonly asked = signal(false);

  /**
   * From the start, or from the page at `path`. `opener` gets the focus
   * back at the end.
   */
  async start(
    side: TourSide,
    opener: HTMLElement | null,
    path?: string,
  ): Promise<void> {
    const { stepAt, TOURS, TourService } = await import('./tour-kit');
    this.asked.set(true);
    this.injector
      .get(TourService)
      .start(TOURS[side], opener, path ? stepAt(side, path) : 0);
  }
}
