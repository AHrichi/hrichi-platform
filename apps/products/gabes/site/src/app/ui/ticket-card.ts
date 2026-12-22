import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import {
  type BookingStatus,
  designFor,
  type Lang,
  payByLabel,
  siteLogo,
  type TicketFace,
  text,
} from '@ah/products/gabes/domain/site';
import { GsTicket } from '@ah/products/gabes/site-ui';
import { SiteStore } from '../data/site-store';
import { UI } from '../i18n/ui-copy';

/**
 * A movie night's ticket, drawn from the owner's design (the same one the
 * park prints its chair tickets with), and, while it waits to be paid,
 * when to pay by and how.
 */
@Component({
  selector: 'gs-ticket-card',
  imports: [GsTicket],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './ticket-card.scss',
  template: `
    <gs-ticket
      [design]="design()"
      [face]="face()"
      [attr.data-status]="status()"
    />
    @if (toPay()) {
      <aside class="pay" role="note">
        <p class="pay-by">
          <strong>{{ ui().ticket.payBy(payByText()) }}</strong>
        </p>
        @if (payNote()) {
          <p class="pay-how">
            <span class="sr-only">{{ ui().ticket.payHow }}: </span
            >{{ payNote() }}
          </p>
        }
      </aside>
    } @else if (status() === 'expired') {
      <p class="pay expired" role="alert">{{ ui().ticket.expiredHelp }}</p>
    }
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
  /** When it must be paid by; null: no limit. */
  readonly payBy = input<string | null>(null);
  readonly paid = input(false);

  protected readonly store = inject(SiteStore);
  protected readonly ui = computed(() => UI[this.lang()]);
  /** The film's own design if it has one (ADR-0046), else the site's. */
  protected readonly design = computed(() =>
    designFor(this.store.content().tickets, this.title()),
  );

  protected readonly toPay = computed(
    () => this.status() === 'booked' && !this.paid() && !!this.payBy(),
  );
  protected readonly payByText = computed(() => {
    const at = this.payBy();
    return at ? payByLabel(at, this.lang()) : '';
  });
  protected readonly payNote = computed(() =>
    text(this.store.content().tickets.payNote, this.lang()),
  );

  protected readonly face = computed<TicketFace>(() => {
    const ui = this.ui();
    const status = this.status();
    return {
      lang: this.lang(),
      brand: this.brand(),
      logoUrl: siteLogo(this.store.content()),
      film: this.title(),
      when: this.when(),
      seatLabel: ui.ticket.seats,
      seat: this.seats().join(', '),
      zone: '',
      people: ui.cinema.people(this.people()),
      price: this.total(),
      name: this.name(),
      pay: this.paid()
        ? ui.ticket.paid
        : this.toPay()
          ? ui.ticket.payBy(this.payByText())
          : '',
      codeLabel: ui.ticket.code,
      code: this.code(),
      qrText: this.url(),
      scan: ui.ticket.show,
      stamp: status === 'booked' ? '' : ui.ticket.status[status],
    };
  });
}
