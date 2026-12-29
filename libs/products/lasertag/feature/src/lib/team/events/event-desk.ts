import { inject, Injectable, signal } from '@angular/core';
import {
  type EventBody,
  FIRST_VENUE_SLUG,
  type NewsView,
  type TeamEventsView,
} from '@ah/products/lasertag/domain';
import { BarqSession, type Problem, problemOf } from '../../state/barq-session';
import { VenueToday } from '../../state/venue-today';

type BarqApi = Awaited<ReturnType<BarqSession['api']>>;

/**
 * The venue's evenings as its team sees them (ADR-0070), shared by the
 * pages that need them: the list, one event, the way from start to finish.
 */
@Injectable()
export class EventDesk {
  private readonly session = inject(BarqSession);
  private readonly today = inject(VenueToday);

  readonly slug = FIRST_VENUE_SLUG;
  readonly view = signal<TeamEventsView | null>(null);
  readonly busy = signal(false);
  readonly problem = signal<Problem | null>(null);
  /** The piece of news whose phones are being woken now. */
  readonly waking = signal<string | null>(null);

  private async run<T>(action: (api: BarqApi) => Promise<T>) {
    this.busy.set(true);
    this.problem.set(null);
    try {
      return await action(await this.session.api());
    } catch (error) {
      this.problem.set(problemOf(error));
      return null;
    } finally {
      this.busy.set(false);
    }
  }

  private async change(
    action: (api: BarqApi) => Promise<TeamEventsView>,
  ): Promise<boolean> {
    const view = await this.run(action);
    if (view) {
      this.view.set(view);
      // The next event and its theme show in the manager's app too.
      void this.today.refresh(true);
    }
    return view !== null;
  }

  /**
   * What is known stays on screen while it is read again. A page of the
   * team starts for a moment before the sign-in takes its place: nothing is
   * asked for a visitor then.
   */
  async load(): Promise<void> {
    if (!this.session.player()) return;
    try {
      const api = await this.session.api();
      this.view.set(await api.teamEvents(this.slug));
    } catch (error) {
      this.problem.set(problemOf(error));
    }
  }

  /** Makes a draft; the new event's id, or null when it was refused. */
  async create(body: EventBody): Promise<string | null> {
    const known = new Set(this.view()?.events.map((e) => e.id));
    const done = await this.change((api) => api.createEvent(this.slug, body));
    if (!done) return null;
    return this.view()?.events.find((e) => !known.has(e.id))?.id ?? null;
  }

  edit(id: string, body: EventBody): Promise<boolean> {
    return this.change((api) => api.changeEvent(id, body));
  }

  delete(id: string): Promise<boolean> {
    return this.change((api) => api.deleteEvent(id));
  }

  /** Shows it to everyone, then wakes the phones that asked for news. */
  async announce(id: string): Promise<boolean> {
    const done = await this.change((api) => api.announce(id));
    if (done) await this.wakeNewest(id);
    return done;
  }

  async tell(id: string, text: string): Promise<boolean> {
    const done = await this.change((api) => api.sendNews(id, text));
    if (done) await this.wakeNewest(id);
    return done;
  }

  async cancel(id: string, text: string): Promise<boolean> {
    const done = await this.change((api) => api.cancelEvent(id, text));
    if (done) await this.wakeNewest(id);
    return done;
  }

  private async wakeNewest(eventId: string): Promise<void> {
    const event = this.view()?.events.find((e) => e.id === eventId);
    const newest = event?.news.reduce((a, b) => (b.at >= a.at ? b : a));
    if (newest && this.view()?.pushOn) await this.wake(newest.id);
  }

  /**
   * Wakes phones a few at a time until everyone was tried. Closing the page
   * in the middle loses nothing: the button goes on from there.
   */
  async wake(newsId: string): Promise<void> {
    if (this.waking()) return;
    this.waking.set(newsId);
    this.problem.set(null);
    try {
      const api = await this.session.api();
      for (;;) {
        const news = await api.pushNews(newsId);
        this.keep(news);
        if (news.done) return;
      }
    } catch (error) {
      this.problem.set(problemOf(error));
    } finally {
      this.waking.set(null);
    }
  }

  private keep(news: NewsView): void {
    this.view.update(
      (view) =>
        view && {
          ...view,
          events: view.events.map((e) => ({
            ...e,
            news: e.news.map((n) => (n.id === news.id ? news : n)),
          })),
        },
    );
  }
}
