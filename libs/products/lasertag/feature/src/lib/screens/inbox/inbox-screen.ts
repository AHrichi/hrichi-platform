import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import type { InboxView, NoticeView } from '@ah/products/lasertag/domain';
import { AhAlert, AhButton } from '@ah/ui';
import { BarqI18n } from '../../i18n/barq-i18n';
import { BarqSession, problemOf } from '../../state/barq-session';
import { InboxCount } from '../../state/inbox-count';

/** What happened while you were away, each line a link to it. */
@Component({
  selector: 'lt-inbox-screen',
  imports: [AhAlert, AhButton, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './inbox-screen.html',
  styleUrls: ['../screen.scss', '../social.scss', './inbox-screen.scss'],
})
export class InboxScreen {
  protected readonly i18n = inject(BarqI18n);
  protected readonly session = inject(BarqSession);
  private readonly count = inject(InboxCount);

  protected readonly view = signal<InboxView | null>(null);
  protected readonly problem = signal<string | null>(null);

  constructor() {
    void this.run((api) => api.inbox());
  }

  protected markRead(): void {
    void this.run((api) => api.readInbox());
  }

  protected text(n: NoticeView): string {
    const k = this.i18n.t().inbox.kinds;
    const d = n.data;
    const at = (key: string) => (d[key] ? this.i18n.venueDateTime(d[key]) : '');
    const who = this.i18n.ltr(d['who'] ?? '');
    const tag = this.i18n.ltr(d['tag'] ?? '');
    const own = (key: string) => (d[key] ? this.i18n.own(d[key]) : '');
    const title = own('title');
    switch (n.kind) {
      case 'friend-request':
        return k['friend-request'](who);
      case 'friend-accepted':
        return k['friend-accepted'](who);
      case 'clan-invite':
        return k['clan-invite'](tag);
      case 'clan-request':
        return k['clan-request'](who, tag);
      case 'clan-joined':
        return k['clan-joined'](tag);
      case 'meeting-planned':
        return k['meeting-planned'](tag, at('start'));
      case 'booking-invite':
        return k['booking-invite'](who, at('start'));
      case 'booking-reminder':
        return k['booking-reminder'](at('start'));
      case 'fight-challenge':
        return k['fight-challenge'](tag);
      case 'fight-accepted':
        return k['fight-accepted'](tag, at('start'));
      case 'fight-result':
        return k['fight-result'](
          this.i18n.ltr(d['challenger'] ?? ''),
          this.i18n.ltr(d['challenged'] ?? ''),
        );
      // Evenings speak in the manager's own words (ADR-0070).
      case 'event-announced':
        return [title, at('start'), own('place')].filter(Boolean).join(' · ');
      case 'event-message':
        return `${title}: ${own('text')}`;
      case 'event-cancelled':
        return `${title} · ${this.i18n.t().bookings.cancelled} · ${own('text')}`;
    }
  }

  protected link(n: NoticeView): string[] {
    const d = n.data;
    switch (n.kind) {
      case 'friend-request':
      case 'friend-accepted':
        return ['/friends'];
      case 'clan-request':
      case 'clan-joined':
        return d['tag'] ? ['/clans', d['tag']] : ['/clan'];
      case 'meeting-planned':
        return d['meetingId'] ? ['/meetings', d['meetingId']] : ['/clan'];
      case 'booking-invite':
      case 'booking-reminder':
        return d['bookingId'] ? ['/bookings', d['bookingId']] : ['/bookings'];
      case 'event-announced':
      case 'event-message':
      case 'event-cancelled':
        return d['eventId'] ? ['/events', d['eventId']] : ['/events'];
      default:
        return ['/clan'];
    }
  }

  private async run(
    call: (api: Awaited<ReturnType<BarqSession['api']>>) => Promise<InboxView>,
  ): Promise<void> {
    if (!this.session.player()) return;
    try {
      const view = await call(await this.session.api());
      this.view.set(view);
      this.count.unread.set(view.unread);
    } catch (error) {
      this.problem.set(this.i18n.problem(problemOf(error)));
    }
  }
}
