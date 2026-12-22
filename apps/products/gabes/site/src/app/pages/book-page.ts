import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  Injector,
  input,
  signal,
  untracked,
} from '@angular/core';
import {
  breadcrumbJsonLd,
  DAY_SLOTS,
  type DaySlot,
  type Lang,
  type Localized,
  MAX_CAMP_NIGHTS,
  MAX_DAYS_AHEAD,
  MAX_PEOPLE,
  pathOf,
  type ReservationDraft,
  reservationInput,
  reservationProblems,
  shownActivities,
  text,
  VISIT_KINDS,
  type VisitKind,
  whatsAppLink,
} from '@ah/products/gabes/domain/site';
import { RouterLink } from '@angular/router';
import {
  GsChoiceGroup,
  GsNumberStepper,
  GsStepCard,
  GsToggleChips,
} from '@ah/products/gabes/site-ui';
import { SITE_API, SiteError, type SiteErrorKind } from '../data/site-api';
import { SiteStore } from '../data/site-store';
import { UI } from '../i18n/ui-copy';
import { PageMetaService } from '../seo/page-meta';
import { ActivityArt, type ArtKind } from '../ui/activity-art';
import { Icon } from '../ui/icon';
import { PageHead } from '../ui/page-head';
import { describe, keywordsOf, rememberRequest } from './page-kit';

const KIND_ART: Readonly<Record<VisitKind, ArtKind>> = {
  family: 'group',
  friends: 'paintball',
  'team-building': 'team',
  birthday: 'party',
  school: 'school',
  other: 'other',
};

function addDays(day: string, n: number): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/**
 * Ask for a visit (ADR-0041): who, what, when, how many, a phone. The team
 * calls back or writes on WhatsApp to confirm; nothing is paid online.
 * With no server yet, the same request goes out as a WhatsApp message.
 */
@Component({
  selector: 'gs-book-page',
  imports: [
    PageHead,
    ActivityArt,
    Icon,
    RouterLink,
    GsStepCard,
    GsNumberStepper,
    GsChoiceGroup,
    GsToggleChips,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './book-page.html',
  styleUrl: './book-page.scss',
})
export class BookPage {
  readonly lang = input.required<Lang>();
  /** `?a=`: the activities to start with, by slug, comma separated. */
  readonly a = input<string | undefined>();
  /** `?k=`: the kind of visit to start with. */
  readonly k = input<string | undefined>();

  protected readonly store = inject(SiteStore);
  private readonly api = inject(SITE_API);
  private readonly injector = inject(Injector);
  private readonly meta = inject(PageMetaService);

  protected readonly ui = computed(() => UI[this.lang()]);
  protected readonly c = this.store.content;
  protected readonly t = (l: Localized | null | undefined) =>
    text(l, this.lang());
  protected readonly kinds = VISIT_KINDS;
  protected readonly slots = DAY_SLOTS;
  protected readonly kindArt = KIND_ART;
  protected readonly maxPeople = MAX_PEOPLE;
  protected readonly maxNights = MAX_CAMP_NIGHTS;

  protected readonly kind = signal<VisitKind | null>(null);
  protected readonly chosen = signal<readonly string[]>([]);
  protected readonly day = signal('');
  protected readonly slot = signal<DaySlot>('any');
  protected readonly people = signal('2');
  protected readonly peopleCount = computed(() => Number(this.people()) || 0);
  protected readonly slotChoices = computed(() =>
    this.slots.map((s) => ({ value: s, label: this.ui().book.slots[s] })),
  );
  protected readonly activityChoices = computed(() =>
    this.activities().map((a) => ({ value: a.slug, label: this.t(a.name) })),
  );
  /** Asked only when camping is among the activities chosen (ADR-0050). */
  protected readonly nights = signal(1);
  protected readonly camping = computed(() =>
    this.activities().some(
      (a) => a.kind === 'camping' && this.chosen().includes(a.slug),
    ),
  );
  protected readonly name = signal('');
  protected readonly phone = signal('');
  protected readonly note = signal('');
  protected readonly consent = signal(false);
  protected readonly tried = signal(false);
  protected readonly sending = signal(false);
  protected readonly error = signal<SiteErrorKind | null>(null);
  protected readonly sentRef = signal<string | null>(null);

  protected readonly activities = computed(() => shownActivities(this.c()));
  protected readonly today = computed(() => this.store.today());
  protected readonly lastDay = computed(() =>
    addDays(this.today(), MAX_DAYS_AHEAD),
  );

  protected readonly draft = computed<ReservationDraft>(() => ({
    kind: this.kind(),
    activities: this.chosen(),
    day: this.day(),
    slot: this.slot(),
    people: this.people(),
    name: this.name(),
    phone: this.phone(),
    note: this.note(),
    nights: this.camping() ? this.nights() : null,
    consent: this.consent(),
  }));
  protected readonly problems = computed(() =>
    reservationProblems(this.draft(), this.today()),
  );
  protected readonly shown = computed(() =>
    this.tried() ? this.problems() : [],
  );
  protected readonly has = (p: string) => this.shown().includes(p as never);

  /** The request in one line, for WhatsApp. */
  protected readonly summary = computed(() => {
    const ui = this.ui().book;
    const k = this.kind();
    const names = this.chosen()
      .map((slug) => this.activities().find((a) => a.slug === slug))
      .filter((a) => !!a)
      .map((a) => this.t(a.name));
    return [
      k ? ui.kinds[k] : '',
      this.day() ? `${this.day()} (${ui.slots[this.slot()]})` : '',
      this.people() ? `${this.people()} ${ui.people.toLowerCase()}` : '',
      names.join(', '),
      this.camping() ? `${this.nights()} × ${ui.night}` : '',
      this.name().trim(),
      this.note().trim(),
    ]
      .filter(Boolean)
      .join(' · ');
  });
  protected readonly whatsapp = computed(() =>
    whatsAppLink(
      this.c().contact.whatsapp,
      this.ui().book.whatsappMessage(this.summary()),
    ),
  );

  protected readonly checkPath = computed(() => pathOf(this.lang(), 'check'));
  protected readonly trail = computed(() => [
    { name: this.ui().crumbs.home, path: pathOf(this.lang(), 'home') },
    { name: this.ui().nav.book, path: pathOf(this.lang(), 'book') },
  ]);

  constructor() {
    // The form's puzzle (ADR-0048) is solved while the visitor fills it in.
    afterNextRender(() => this.api.prepareForm());
    // What the page was opened for: an activity, or a kind of visit.
    effect(() => {
      const a = this.a();
      const k = this.k();
      untracked(() => {
        const wanted = (a ?? '')
          .split(',')
          .filter(
            (s) =>
              this.activities().some((x) => x.slug === s) &&
              !this.chosen().includes(s),
          );
        if (wanted.length) {
          this.chosen.update((list) => [...new Set([...list, ...wanted])]);
        }
        if (k && (VISIT_KINDS as readonly string[]).includes(k))
          this.kind.set(k as VisitKind);
      });
    });
    effect(() => {
      const lang = this.lang();
      const c = this.c();
      this.meta.set({
        lang,
        page: 'book',
        brand: c.brandName,
        title: text(c.texts.bookTitle, lang),
        description: describe(text(c.texts.bookIntro, lang)),
        keywords: keywordsOf(c, lang),
        jsonLd: [breadcrumbJsonLd(this.trail())],
      });
    });
  }

  protected async send(): Promise<void> {
    this.tried.set(true);
    if (this.problems().length || this.sending()) {
      // Take the visitor to the first thing to fix, once it is drawn:
      // before that the first failed send has nothing marked yet.
      afterNextRender(
        () =>
          document
            .querySelector<HTMLElement>('[aria-invalid="true"], .problem')
            ?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
        { injector: this.injector },
      );
      return;
    }
    this.sending.set(true);
    this.error.set(null);
    try {
      const ref = await this.api.requestReservation(
        reservationInput(this.draft(), this.lang()),
      );
      rememberRequest(ref);
      this.sentRef.set(ref);
      afterNextRender(() => window.scrollTo({ top: 0, behavior: 'smooth' }), {
        injector: this.injector,
      });
    } catch (e) {
      this.error.set(e instanceof SiteError ? e.kind : 'offline');
    } finally {
      this.sending.set(false);
    }
  }
}
