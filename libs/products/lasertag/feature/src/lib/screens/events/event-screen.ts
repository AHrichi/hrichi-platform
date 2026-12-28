import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ARENA_THEMES } from '@ah/products/lasertag/domain';
import { AhAlert, AhButton } from '@ah/ui';
import { BarqI18n } from '../../i18n/barq-i18n';
import { EVENING_EN } from '../../i18n/evening-words';
import { BarqSession, problemOf } from '../../state/barq-session';
import { Evenings } from '../../state/evenings';
import { copyText } from '../../ui/copy-text';
import { InEnglish } from '../../ui/in-english';
import { EventCup } from './event-cup';
import { FollowCard } from './follow-card';

/**
 * One evening (ADR-0070): when, where, and one thing to press, "I'm coming".
 * A visitor who got the link sees all of it, and signs in or makes a badge
 * from here without losing the page.
 */
@Component({
  selector: 'lt-event-screen',
  imports: [AhAlert, AhButton, EventCup, FollowCard, InEnglish, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './event-screen.html',
  styleUrls: ['../screen.scss', './event-screen.scss'],
})
export class EventScreen {
  protected readonly i18n = inject(BarqI18n);
  protected readonly evenings = inject(Evenings);
  protected readonly session = inject(BarqSession);
  private readonly document = inject(DOCUMENT);
  protected readonly words = EVENING_EN;

  /** From the route (`/events/:id`); another event makes the page again. */
  private readonly id =
    inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '';
  protected readonly here = `/events/${this.id}`;
  protected readonly event = computed(
    () => this.evenings.view()?.events.find((e) => e.id === this.id) ?? null,
  );
  protected readonly going = computed(() => this.evenings.isGoing(this.id));
  protected readonly left = computed(() => {
    const e = this.event();
    return e ? Math.max(0, e.places - e.going) : 0;
  });
  protected readonly over = computed(() => {
    const e = this.event();
    return !!e && Date.parse(e.end) <= Date.now();
  });
  /** The poster wears the evening's theme, whatever the arena wears today. */
  protected readonly look = computed(() => {
    const theme = this.event()?.theme ?? null;
    return theme && ARENA_THEMES[theme].look;
  });
  /** Null when it's free or when the venue doesn't say. */
  protected readonly price = computed(() => {
    const amount = this.event()?.price ?? null;
    const currency = this.evenings.view()?.currency;
    return amount && currency ? this.i18n.money(amount, currency) : null;
  });

  protected readonly signing = signal(false);
  protected readonly problem = signal<string | null>(null);
  /** Whether the link could be copied, once someone asked for it. */
  protected readonly shared = signal<'copied' | 'by-hand' | null>(null);
  protected readonly link = `${this.document.location.origin}${this.here}`;

  constructor() {
    this.evenings.show();
  }

  protected async answer(on: boolean): Promise<void> {
    this.problem.set(null);
    if (await this.evenings.setGoing(this.id, on)) return;
    const problem = this.evenings.problem();
    // Someone else took the last place: read again, the page then says so.
    if (problem?.code === 'BOOKING_REFUSED') await this.evenings.load();
    if (problem && problem.detail !== 'full') {
      this.problem.set(this.i18n.problem(problem));
    }
  }

  protected async signIn(): Promise<void> {
    this.signing.set(true);
    this.problem.set(null);
    try {
      await this.session.signIn();
    } catch (error) {
      this.problem.set(this.i18n.error(problemOf(error).code));
    } finally {
      this.signing.set(false);
    }
  }

  /** The phone's own way to send a link, or the link copied. */
  protected async share(): Promise<void> {
    const event = this.event();
    if (!event) return;
    const data = { title: event.title, url: this.link };
    const { navigator } = globalThis;
    if (navigator.canShare?.(data)) {
      try {
        await navigator.share(data);
      } catch {
        // Closed without sending it: nothing to say.
      }
      return;
    }
    this.shared.set((await copyText(this.link)) ? 'copied' : 'by-hand');
  }

  protected retry(): void {
    void this.evenings.load();
  }
}
