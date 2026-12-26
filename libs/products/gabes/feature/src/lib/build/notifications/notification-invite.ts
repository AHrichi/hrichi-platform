import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { AhButton } from '@ah/ui';
import { BuildI18n } from '../build-i18n';
import { BuildIcon } from '../shared/build-icon';
import { NOTIFICATIONS_COPY } from './notifications-i18n';
import { TeamNotifications } from './team-notifications';

/**
 * On the pages where bookings or nudges come in: turn notifications on, in one
 * tap, until they are on or the person says not now. It comes back only if
 * the phone drops them by itself.
 */
@Component({
  selector: 'ga-notification-invite',
  imports: [AhButton, BuildIcon, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (n.invite()) {
      @let c = t();
      <section class="invite" [attr.aria-label]="c.title">
        <ga-icon name="notifications" />
        <div class="words">
          <p class="title">
            {{ about() === 'nudges' ? c.inviteNudges : c.inviteTitle }}
          </p>
          <p>
            {{ n.state() === 'stopped' ? c.inviteStopped : c.inviteBody }}
          </p>
          @if (n.problem(); as p) {
            <p class="problem" role="alert">{{ c.problems[p] }}</p>
          }
        </div>
        <div class="actions">
          @if (n.state() === 'install-first') {
            <a ahButton routerLink="/notifications">{{ c.inviteHow }}</a>
          } @else {
            <button
              ahButton
              type="button"
              [disabled]="n.busy()"
              (click)="n.turnOn()"
            >
              {{ n.busy() ? c.turningOn : c.turnOn }}
            </button>
          }
          <button ahButton="ghost" type="button" (click)="n.notNow()">
            {{ c.notNow }}
          </button>
        </div>
      </section>
    }
  `,
  styles: `
    .invite {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-3);
      align-items: center;
      margin-block-end: var(--space-4);
      padding: var(--space-3) var(--space-4);
      border: 1px solid var(--color-border-default);
      border-inline-start: var(--space-1) solid var(--color-accent-default);
      border-radius: var(--radius-md);
      background: var(--color-bg-surface);
    }

    .words {
      flex: 1 1 16rem;
    }

    p {
      margin: 0;
    }

    .title {
      font-weight: var(--font-weight-semibold);
    }

    .problem {
      color: var(--color-danger-default);
    }

    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
    }
  `,
})
export class NotificationInvite {
  protected readonly n = inject(TeamNotifications);
  /** What the page they are offered on would be told about. */
  readonly about = input<'bookings' | 'nudges'>('bookings');
  private readonly i18n = inject(BuildI18n);
  protected readonly t = computed(() => NOTIFICATIONS_COPY[this.i18n.lang()]);

  constructor() {
    void this.n.check();
  }
}
