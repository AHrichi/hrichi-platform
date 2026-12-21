import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import type { BookingStatus, Lang } from '@ah/products/gabes/domain/site';
import { UI } from '../i18n/ui-copy';
import { QrCode } from './qr-code';

/** A movie night's ticket: the night on one side, the QR code on the other. */
@Component({
  selector: 'gs-ticket-card',
  imports: [QrCode],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './ticket-card.scss',
  template: `
    <article
      class="ticket"
      [attr.data-status]="status()"
      [attr.aria-label]="ui().ticket.title"
    >
      <div class="stub-main">
        <p class="brand">{{ brand() }} · {{ ui().nav.cinema }}</p>
        <h2>{{ title() }}</h2>
        @if (when()) {
          <p class="t-when">{{ when() }}</p>
        }
        <dl>
          <div>
            <dt>{{ ui().ticket.seats }}</dt>
            <dd>
              @for (s of seats(); track s) {
                <span class="seat-tag">{{ s }}</span>
              }
            </dd>
          </div>
          <div>
            <dt>{{ ui().cinema.total }}</dt>
            <dd>
              <bdi>{{ total() }}</bdi> · {{ ui().cinema.people(people()) }}
            </dd>
          </div>
          @if (name()) {
            <div>
              <dt>{{ ui().cinema.yourName }}</dt>
              <dd>{{ name() }}</dd>
            </div>
          }
        </dl>
        @if (status() !== 'booked') {
          <p class="status" [attr.data-status]="status()">
            {{ ui().ticket.status[status()] }}
          </p>
        }
      </div>
      <div class="stub-qr">
        <gs-qr-code [text]="url()" [label]="ui().ticket.code + ' ' + code()" />
        <p class="code">
          <span>{{ ui().ticket.code }}</span>
          <strong dir="ltr">{{ code() }}</strong>
        </p>
        <p class="show-hint">{{ ui().ticket.show }}</p>
      </div>
    </article>
  `,
})
export class TicketCard {
  readonly lang = input.required<Lang>();
  readonly brand = input.required<string>();
  readonly title = input.required<string>();
  readonly when = input('');
  readonly seats = input.required<readonly string[]>();
  readonly total = input.required<string>();
  readonly people = input.required<number>();
  readonly name = input('');
  readonly code = input.required<string>();
  /** What the QR code holds: the ticket page's address. */
  readonly url = input.required<string>();
  readonly status = input<BookingStatus>('booked');

  protected readonly ui = computed(() => UI[this.lang()]);
}
