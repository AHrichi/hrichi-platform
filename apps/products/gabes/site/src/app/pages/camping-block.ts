import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  type ElementRef,
  inject,
  Injector,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { GsNumberStepper } from '@ah/products/gabes/site-ui';
import {
  type CampBookingDraft,
  type CampBooked,
  campBookingInput,
  campBookingProblems,
  campEnds,
  campTotal,
  formatDinars,
  type Lang,
  lines,
  MAX_CAMP_PARTY,
  pathOf,
  type PublicCamp,
  type PublicCamping,
  text,
  whatsAppLink,
} from '@ah/products/gabes/domain/site';
import { SITE_API, SiteError, type SiteErrorKind } from '../data/site-api';
import { SiteStore } from '../data/site-store';
import { CAMPING } from '../i18n/camping-copy';
import { UI } from '../i18n/ui-copy';
import { Icon } from '../ui/icon';
import { longDay, rememberRequest } from './page-kit';

/**
 * The camping page's own part (ADR-0050): the open camps with their
 * places and prices, booking one, and what to know before coming. The
 * server counts the places; nothing is paid here.
 */
@Component({
  selector: 'gs-camping-block',
  imports: [GsNumberStepper, Icon, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './camping-block.html',
  styleUrl: './camping-block.scss',
})
export class CampingBlock {
  readonly lang = input.required<Lang>();
  readonly camping = input.required<PublicCamping>();
  /** The activity's slug, for a group's own request. */
  readonly slug = input.required<string>();

  private readonly api = inject(SITE_API);
  private readonly store = inject(SiteStore);
  private readonly injector = inject(Injector);
  private readonly formTop = viewChild<ElementRef<HTMLElement>>('formTop');

  protected readonly t = computed(() => CAMPING[this.lang()]);
  protected readonly ui = computed(() => UI[this.lang()]);
  protected readonly site = computed(() => this.camping().site);
  protected readonly camps = computed(() =>
    this.camping().camps.map((c) => ({
      camp: c,
      from: this.t().from(longDay(c.startsOn, this.lang()), c.arrive),
      until: this.t().until(
        longDay(campEnds(c.startsOn, c.nights), this.lang()),
        c.leave,
      ),
      story: text(c.story, this.lang()),
      open: c.bookable && c.placesLeft > 0,
    })),
  );
  protected readonly lists = computed(() => {
    const s = this.site();
    const t = this.t();
    return [
      { title: t.included, items: lines(text(s.included, this.lang())) },
      { title: t.bring, items: lines(text(s.bring, this.lang())) },
      { title: t.rules, items: lines(text(s.rules, this.lang())) },
    ].filter((l) => l.items.length);
  });

  // -------------------------------------------------------- the booking --

  private readonly chosenId = signal<string | null>(null);
  protected readonly chosen = computed(
    () => this.camping().camps.find((c) => c.id === this.chosenId()) ?? null,
  );
  protected readonly adults = signal(2);
  protected readonly children = signal(0);
  protected readonly ownTent = signal(false);
  protected readonly extras = signal<Readonly<Record<string, number>>>({});
  protected readonly name = signal('');
  protected readonly phone = signal('');
  protected readonly note = signal('');
  protected readonly consent = signal(false);
  protected readonly tried = signal(false);
  protected readonly sending = signal(false);
  protected readonly error = signal<SiteErrorKind | null>(null);
  protected readonly done = signal<(CampBooked & { camp: string }) | null>(
    null,
  );

  protected readonly most = computed(() =>
    Math.min(MAX_CAMP_PARTY, this.chosen()?.placesLeft ?? MAX_CAMP_PARTY),
  );
  private readonly draft = computed<CampBookingDraft>(() => ({
    campId: this.chosenId() ?? '',
    adults: this.adults(),
    children: this.children(),
    ownTent: this.ownTent(),
    extras: this.extras(),
    name: this.name(),
    phone: this.phone(),
    note: this.note(),
    consent: this.consent(),
  }));
  private readonly found = computed(() =>
    campBookingProblems(this.draft(), this.chosen()),
  );
  protected readonly problems = computed(() =>
    this.tried() ? this.found() : [],
  );
  protected readonly has = (p: string) => this.problems().includes(p as never);

  protected readonly total = computed(() => {
    const camp = this.chosen();
    const sum = camp ? campTotal(camp, this.site().extras, this.draft()) : null;
    return sum === null ? this.t().totalLater : this.t().total(this.money(sum));
  });
  protected readonly errorText = computed(() => {
    const e = this.error();
    const t = this.t();
    if (!e) return '';
    if (e === 'closed') return t.closed;
    if (e === 'full') return t.fullNow;
    if (e === 'limit') return t.limit;
    return this.ui().errors[e];
  });
  protected readonly whatsapp = computed(() => {
    const c = this.chosen();
    return whatsAppLink(
      this.store.content().contact.whatsapp,
      c ? `${c.title} · ${longDay(c.startsOn, this.lang())}` : '',
    );
  });
  protected readonly bookPath = computed(() => pathOf(this.lang(), 'book'));
  protected readonly checkPath = computed(() => pathOf(this.lang(), 'check'));

  constructor() {
    // The form's puzzle (ADR-0048) is solved while the visitor reads.
    afterNextRender(() => {
      if (this.camping().camps.some((c) => c.bookable)) this.api.prepareForm();
    });
  }

  protected money(millimes: number): string {
    return formatDinars(millimes, this.lang());
  }

  protected nameOf(x: { readonly name: PublicCamp['story'] }): string {
    return text(x.name, this.lang());
  }

  protected choose(camp: PublicCamp): void {
    this.chosenId.set(camp.id);
    this.done.set(null);
    this.error.set(null);
    this.adults.update((n) => Math.min(n, this.most()));
    this.children.update((n) => Math.min(n, this.most() - this.adults()));
    this.show();
  }

  protected setExtra(id: string, n: number): void {
    this.extras.update((all) => ({ ...all, [id]: n }));
  }

  protected async send(): Promise<void> {
    this.tried.set(true);
    const camp = this.chosen();
    if (!camp || this.sending()) return;
    if (this.found().length) {
      afterNextRender(
        () =>
          this.formTop()
            ?.nativeElement.querySelector<HTMLElement>(
              '[aria-invalid="true"], .error-text',
            )
            ?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
        { injector: this.injector },
      );
      return;
    }
    this.sending.set(true);
    this.error.set(null);
    try {
      const booked = await this.api.bookCamp(
        campBookingInput(this.draft(), this.lang()),
      );
      rememberRequest(booked.ref);
      this.done.set({ ...booked, camp: camp.title });
      this.chosenId.set(null);
      this.tried.set(false);
      this.show();
    } catch (e) {
      this.error.set(e instanceof SiteError ? e.kind : 'offline');
    } finally {
      this.sending.set(false);
    }
  }

  /** To the form, or what came of it, with the focus for a screen reader. */
  private show(): void {
    afterNextRender(
      () => {
        const top = this.formTop()?.nativeElement;
        top?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        top?.focus({ preventScroll: true });
      },
      { injector: this.injector },
    );
  }
}
