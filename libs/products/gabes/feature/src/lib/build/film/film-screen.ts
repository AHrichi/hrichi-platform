import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  holdsSeats,
  remoteErrorKind,
  type SiteBooking,
  type SiteScreening,
} from '@ah/products/gabes/data-access';
import {
  FILM_STEPS,
  filmLeft,
  type FilmStep,
  type Lang,
  parkDay,
  type Screening,
  screeningDay,
} from '@ah/products/gabes/domain';
import { AhBadge, AhButton, AhFoldSection, AhHint } from '@ah/ui';
import { map } from 'rxjs';
import { GabesI18n } from '../../i18n/gabes-i18n';
import { PARK_REMOTE } from '../../park/park-remote.token';
import { ParkSession } from '../../park/park-session';
import { ScreeningForm } from '../../screenings/screening-form';
import { CalendarBack, CalendarReturn } from '../calendar/calendar-back';
import { ChairTickets } from '../website/chair-tickets';
import { SITE_ADMIN } from '../website/site-admin.token';
import { WebsiteI18n } from '../website/website-i18n';
import { FILM_AR } from './i18n/film-copy.ar';
import { FILM_EN, type FilmCopy } from './i18n/film-copy.en';
import { FILM_FR } from './i18n/film-copy.fr';
import { NightBookings } from './night-bookings';
import { NightWebsite } from './night-website';
import { Unsaved } from '../shared/unsaved';

export const FILM_COPY: Readonly<Record<Lang, FilmCopy>> = {
  en: FILM_EN,
  fr: FILM_FR,
  ar: FILM_AR,
};

/** Where each thing left to do is done, on the page. */
const WHERE: Readonly<Record<FilmStep, 'night' | 'site'>> = {
  licence: 'night',
  'on-site': 'site',
  poster: 'site',
  story: 'site',
};

/**
 * One film, everything about its night in one place (ADR-0052): what is
 * left before the evening, its own facts, what visitors see, who booked,
 * and its tickets. On the day, the way to the gate comes first.
 */
@Component({
  selector: 'ga-film-screen',
  imports: [
    AhBadge,
    AhButton,
    AhFoldSection,
    AhHint,
    CalendarBack,
    ChairTickets,
    NightBookings,
    NightWebsite,
    RouterLink,
    ScreeningForm,
    Unsaved,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './film-screen.html',
  styleUrls: ['../build.scss', './film.scss'],
})
export class FilmScreen {
  protected readonly i18n = inject(GabesI18n);
  protected readonly copy = inject(WebsiteI18n);
  protected readonly session = inject(ParkSession);
  private readonly remote = inject(PARK_REMOTE);
  private readonly site = inject(SITE_ADMIN);
  private readonly route = inject(ActivatedRoute);
  private readonly toCalendar = inject(CalendarReturn);

  /** The page stays while its address goes to another film (the search). */
  private readonly id = toSignal(
    this.route.paramMap.pipe(map((p) => p.get('id') ?? '')),
    { initialValue: '' },
  );
  protected readonly t = computed(() => FILM_COPY[this.i18n.lang()]);
  protected readonly n = computed(() => this.i18n.t().screenings);

  protected readonly film = signal<Screening | null>(null);
  protected readonly night = signal<SiteScreening | null>(null);
  protected readonly bookings = signal<readonly SiteBooking[]>([]);
  protected readonly loaded = signal(false);
  protected readonly problem = signal('');
  protected readonly message = signal('');
  protected readonly busy = signal(false);
  /** The film's own facts are being changed. */
  protected readonly editing = signal(false);
  protected readonly cancelling = signal(false);
  protected readonly printing = signal(false);
  private readonly today = parkDay(new Date());

  protected readonly backTo = this.route.snapshot.queryParamMap.has('back');
  protected readonly when = computed(() => {
    const s = this.film();
    return s
      ? this.n().when(
          this.i18n.day(screeningDay(s)),
          this.i18n.time(s.startsAt),
        )
      : '';
  });
  protected readonly state = computed(() => {
    const s = this.film();
    if (!s) return 'past';
    if (s.cancelled) return 'cancelled';
    const day = screeningDay(s);
    return day === this.today
      ? 'today'
      : day > this.today
        ? 'upcoming'
        : 'past';
  });
  protected readonly left = computed(() => {
    const s = this.film();
    return s && this.state() !== 'past' ? filmLeft(s, this.night()) : [];
  });
  /** The four steps, done or not; the website's are out if it can't be read. */
  protected readonly steps = computed(() =>
    FILM_STEPS.filter((step) => step === 'licence' || !!this.night()).map(
      (step) => ({ step, done: !this.left().includes(step) }),
    ),
  );
  protected readonly nightSummary = computed(() => {
    const s = this.film();
    const t = this.t();
    return s
      ? [
          this.when(),
          t.places(this.i18n.num(s.capacity)),
          s.licenceRef ? t.licence : t.noLicence,
        ].join(' · ')
      : '';
  });
  protected readonly siteSummary = computed(() => {
    const t = this.t();
    const missing = this.left().filter((step) => WHERE[step] === 'site');
    return missing.length
      ? t.missing(this.i18n.list(missing.map((step) => t.steps[step])))
      : t.complete;
  });
  protected readonly bookedSummary = computed(() => {
    const taken = this.bookings().reduce(
      (sum, b) => (holdsSeats(b) ? sum + b.people : sum),
      0,
    );
    return this.t().booked(
      this.i18n.num(taken),
      this.i18n.num(this.film()?.capacity ?? 0),
    );
  });

  constructor() {
    effect(() => {
      this.id();
      untracked(() => {
        this.film.set(null);
        this.night.set(null);
        this.bookings.set([]);
        this.loaded.set(false);
        this.message.set('');
        this.cancelling.set(false);
        this.printing.set(false);
        this.editing.set(this.route.snapshot.queryParamMap.has('edit'));
        void this.load();
      });
    });
  }

  private readonly form = viewChild(ScreeningForm);
  private readonly website = viewChild(NightWebsite);
  private readonly unsaved = viewChild.required(Unsaved);
  /** Something typed on the page isn't saved. */
  protected readonly dirty = computed(
    () =>
      (!this.done() && !!this.form()?.changed()) || !!this.website()?.edited(),
  );
  /** The form was saved or given up: nothing in it to ask about. */
  private readonly done = signal(false);
  private leaving = false;

  /** Leaving asks first when something isn't saved. */
  mayLeave(): boolean | Promise<boolean> {
    return !this.dirty() || this.unsaved().ask();
  }

  protected readonly saveFirst = async (): Promise<boolean> => {
    this.leaving = true;
    try {
      if (this.website()?.edited() && !(await this.website()?.save())) {
        return false;
      }
      return !this.form()?.changed() || !!(await this.form()?.store());
    } finally {
      this.leaving = false;
    }
  };

  /** Opens the part where a step is done, and goes to it. */
  protected goTo(step: FilmStep): void {
    if (step === 'licence') {
      this.editing.set(true);
      setTimeout(() => document.getElementById('show-licence')?.focus());
      return;
    }
    const title = document.getElementById(`film-${WHERE[step]}`);
    title
      ?.closest('ah-fold-section')
      ?.dispatchEvent(new CustomEvent('ah-reveal'));
    title?.scrollIntoView?.({ block: 'start' });
    title?.querySelector('button')?.focus({ preventScroll: true });
  }

  protected async onSaved(saved: Screening): Promise<void> {
    // Saved on the way out: they already chose where to go.
    if (this.leaving) return;
    this.done.set(true);
    if (this.toCalendar.go(this.route, screeningDay(saved))) return;
    this.editing.set(false);
    this.message.set(this.t().saved);
    await this.load();
  }

  protected leave(): void {
    this.done.set(true);
    if (!this.toCalendar.go(this.route)) this.editing.set(false);
  }

  protected onNight(n: SiteScreening): void {
    this.night.set(n);
  }

  protected onBooking(b: SiteBooking): void {
    this.bookings.update((all) => all.map((x) => (x.id === b.id ? b : x)));
  }

  protected async setCancelled(cancelled: boolean): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      await this.remote.setScreeningCancelled(this.id(), cancelled);
      this.cancelling.set(false);
      const n = this.n();
      this.message.set(cancelled ? n.cancelledDone : n.restoredDone);
      await this.load();
    } catch (error) {
      this.problem.set(this.said(error));
    } finally {
      this.busy.set(false);
    }
  }

  protected async load(): Promise<void> {
    const id = this.id();
    // Another film was opened meanwhile: this answer is not for the page.
    const late = () => this.id() !== id;
    this.problem.set('');
    try {
      const log = await this.remote.screenings();
      if (late()) return;
      this.film.set(log.screenings.find((s) => s.id === id) ?? null);
      // Each may not be theirs, or not be read: the rest still shows.
      const [nights, bookings] = await Promise.all([
        this.site.screenings().catch(() => []),
        this.session.can('bookings.manage')
          ? this.site.bookings().catch(() => [])
          : [],
      ]);
      if (late()) return;
      this.night.set(nights.find((n) => n.id === id) ?? null);
      this.bookings.set(bookings.filter((b) => b.screeningId === id));
    } catch (error) {
      if (!late()) this.problem.set(this.said(error));
    } finally {
      if (!late()) this.loaded.set(true);
    }
  }

  private said(error: unknown): string {
    return remoteErrorKind(error) === 'offline'
      ? this.t().offline
      : this.t().failed;
  }
}
