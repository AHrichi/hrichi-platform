import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  EVENT_LIMITS,
  type EventBody,
  FIRST_VENUE_BOOKING,
  localDay,
  type TeamEventView,
} from '@ah/products/lasertag/domain';
import { AhAlert, AhButton, AhModal, AhProgressBar } from '@ah/ui';
import { map } from 'rxjs';
import { BarqI18n } from '../../i18n/barq-i18n';
import { ADDRESS_IN } from '../../state/barq-app';
import { BarqSession } from '../../state/barq-session';
import { VenueDesk } from '../../state/venue-desk';
import { copyText } from '../../ui/copy-text';
import { ArenaWords } from '../arena/arena-words';
import { TeamI18n } from '../team-i18n';
import { pageOf } from '../team-map';
import { EventDesk } from './event-desk';
import { draftOf, newDraft } from './event-draft';
import { EventForm } from './event-form';

/** What someone is about to do, and is asked about first. */
type Asking = 'announce' | 'delete' | 'cancel';

/**
 * One evening, from its draft to the day after: change it, announce it,
 * share it, talk to the people who are coming, or cancel it.
 */
@Component({
  selector: 'lt-event-page',
  imports: [AhAlert, AhButton, AhModal, AhProgressBar, EventForm, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './event-page.html',
  styleUrls: [
    '../../screens/screen.scss',
    '../pages/pages.scss',
    './event-page.scss',
  ],
})
export class EventPage {
  protected readonly i18n = inject(BarqI18n);
  protected readonly team = inject(TeamI18n);
  protected readonly arena = inject(ArenaWords);
  protected readonly venue = inject(VenueDesk);
  protected readonly desk = inject(EventDesk);
  private readonly router = inject(Router);

  private readonly id = toSignal(
    inject(ActivatedRoute).paramMap.pipe(map((p) => p.get('id') ?? '')),
    { initialValue: '' },
  );
  protected readonly isNew = computed(() => this.id() === 'new');
  protected readonly event = computed<TeamEventView | null>(
    () => this.desk.view()?.events.find((e) => e.id === this.id()) ?? null,
  );
  protected readonly over = computed(() => {
    const event = this.event();
    return event !== null && Date.parse(event.end) <= Date.now();
  });
  /** The form's first values. */
  protected readonly start = computed(() => {
    const event = this.event();
    return event
      ? draftOf(event)
      : newDraft(this.desk.view()?.events ?? [], new Date());
  });
  protected readonly locked = computed(
    () => !this.venue.manager() || this.desk.busy(),
  );
  /** It can still change: nobody rewrites an evening that was. */
  protected readonly alive = computed(
    () =>
      this.venue.manager() &&
      !this.over() &&
      this.event()?.status !== 'cancelled',
  );

  /** The form shows in place of the facts. */
  protected readonly changing = linkedSignal<string, boolean>({
    source: this.id,
    computation: () => false,
  });
  protected readonly asking = signal<Asking | null>(null);
  protected readonly saved = signal(false);
  /** Beside the link: "Copied", or how to do it by hand. */
  protected readonly copied = signal('');
  protected readonly message = signal('');
  protected readonly why = signal('');
  protected readonly newsLength = EVENT_LIMITS.news;

  protected readonly facts = computed(() => {
    const event = this.event();
    if (!event) return null;
    const t = this.team.t();
    const day = localDay(new Date(event.start), FIRST_VENUE_BOOKING);
    const time = (iso: string) => this.i18n.venueTime(iso);
    const { price } = event;
    return {
      kind: t.events.kinds[event.kind],
      when: `${this.i18n.day(day)}, ${time(event.start)} – ${time(event.end)}`,
      price:
        price === null
          ? null
          : price === 0
            ? t.events.free
            : this.i18n.money(price, this.desk.view()?.currency ?? 'TND'),
      places: event.status === 'draft' ? this.i18n.num(event.places) : null,
      theme: event.theme && this.arena.t().themes.names[event.theme],
      state:
        this.over() && event.status === 'announced'
          ? t.events.over
          : t.events.statuses[event.status],
    };
  });
  /** The demo's evenings are in this page only: nobody else can look. */
  protected readonly inDemo = inject(BarqSession).demo() !== null;
  private readonly address = inject(ADDRESS_IN);
  /** In the players' app; everyone can open it, without an account. */
  protected readonly link = computed(() =>
    this.address('players', `/events/${this.id()}`),
  );
  protected readonly news = computed(() => {
    const t = this.team.t().events;
    const n = (value: number) => this.i18n.num(value);
    // Two in the same second: the later one is the later in the list.
    return [...(this.event()?.news ?? [])]
      .reverse()
      .sort((a, b) => b.at.localeCompare(a.at))
      .map((item) => ({
        ...item,
        name: t.newsKinds[item.kind],
        when: this.i18n.venueDateTime(item.at),
        reach: [
          t.read(t.people(n(item.people))),
          ...(item.phones > 0 ? [t.sent(n(item.phones))] : []),
          ...(item.missed > 0 ? [t.missed(n(item.missed))] : []),
        ].join(' · '),
      }));
  });

  constructor() {
    void this.desk.load();
  }

  protected async save(body: EventBody): Promise<void> {
    this.saved.set(false);
    if (this.isNew()) {
      const id = await this.desk.create(body);
      if (id) {
        await this.router.navigate([pageOf('events').path, id], {
          replaceUrl: true,
        });
      }
      return;
    }
    if (await this.desk.edit(this.id(), body)) {
      this.changing.set(false);
      this.saved.set(true);
    }
  }

  protected change(): void {
    this.saved.set(false);
    this.changing.set(true);
  }

  protected ask(what: Asking): void {
    this.why.set('');
    this.asking.set(what);
  }

  /** Does what was asked about; the question closes either way. */
  protected async answer(what: Asking): Promise<void> {
    const id = this.id();
    const why = this.why().trim();
    if (what === 'cancel' && why.length < 2) return;
    this.asking.set(null);
    if (what === 'announce') await this.desk.announce(id);
    if (what === 'cancel') await this.desk.cancel(id, why);
    if (what === 'delete' && (await this.desk.delete(id))) {
      await this.router.navigateByUrl(pageOf('events').path);
    }
  }

  protected async tell(event: Event): Promise<void> {
    event.preventDefault();
    const text = this.message().trim();
    if (text.length < 2) return;
    if (await this.desk.tell(this.id(), text)) this.message.set('');
  }

  protected async copy(): Promise<void> {
    const t = this.team.t().events;
    this.copied.set((await copyText(this.link())) ? t.copied : t.copyFailed);
  }
}
