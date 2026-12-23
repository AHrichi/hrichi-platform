import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  breadcrumbJsonLd,
  formatDinars,
  type Lang,
  type Localized,
  pathOf,
  nightPlacesLeft,
  screeningsJsonLd,
  text,
} from '@ah/products/gabes/domain/site';
import { GsChoiceGroup } from '@ah/products/gabes/site-ui';
import { SITE_API } from '../data/site-api';
import { SiteStore } from '../data/site-store';
import { type CalendarFilm, FilmCalendar } from '../ui/film-calendar';
import { UI } from '../i18n/ui-copy';
import { PageMetaService } from '../seo/page-meta';
import { TrailerPlayer } from '../ui/trailer-player';
import { PageHead } from '../ui/page-head';
import {
  describe,
  filmDay,
  filmSoon,
  IN_GABES,
  keywordsOf,
  linkOf,
  screeningWhen,
} from './page-kit';

/** The open-air cinema: the coming nights and the places to sit. */
@Component({
  selector: 'gs-cinema-page',
  imports: [RouterLink, PageHead, TrailerPlayer, GsChoiceGroup, FilmCalendar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './cinema-page.scss',
  template: `
    <gs-page-head
      [eyebrow]="ui().nav.cinema"
      [title]="t(c().texts.cinemaTitle)"
      [lead]="t(c().texts.cinemaIntro)"
      [trail]="trail()"
      [trailLabel]="ui().crumbs.label"
    />

    <section class="section programme" aria-labelledby="programme-title">
      <div class="wrap">
        <div class="programme-head">
          <h2 id="programme-title">{{ ui().cinema.programme }}</h2>
          @if (nights().length) {
            <gs-choice-group
              class="views"
              name="cinema-view"
              [label]="ui().cinema.view.label"
              [options]="views()"
              [(value)]="view"
            />
          }
        </div>
        @if (!store.live() && !nights().length) {
          <p class="muted">{{ ui().common.loading }}</p>
        }
        @if (view() === 'calendar' && nights().length) {
          <gs-film-calendar
            [films]="calendar()"
            [lang]="lang()"
            [today]="store.today()"
          />
        } @else {
          <ol class="nights">
            @for (n of nights(); track n.s.id) {
              <li class="night">
                <div class="poster" [class.blank]="!n.s.posterUrl">
                  @if (n.s.posterUrl) {
                    <img
                      [src]="n.s.posterUrl"
                      [alt]="n.s.title"
                      loading="lazy"
                      width="400"
                      height="600"
                    />
                  } @else {
                    <span aria-hidden="true">{{ n.s.title.charAt(0) }}</span>
                  }
                </div>
                <div class="info">
                  <p class="when">
                    <span class="soon" [attr.data-soon]="n.soon">{{
                      ui().cinema.soon[n.soon]
                    }}</span>
                    <time [attr.datetime]="n.s.startsAt"
                      >{{ n.when.day }} · <bdi>{{ n.when.time }}</bdi></time
                    >
                  </p>
                  <h3>{{ n.s.title }}</h3>
                  @if (t(n.s.synopsis); as syn) {
                    <p class="syn">{{ syn }}</p>
                  }
                  <div class="act">
                    @if (n.s.trailer; as tr) {
                      <gs-trailer-player
                        [trailer]="tr"
                        [lang]="lang()"
                        [label]="ui().cinema.trailer"
                        [title]="ui().cinema.trailerOf(n.s.title)"
                        [closeLabel]="ui().cinema.closeTrailer"
                      />
                    }
                    @if (!n.s.bookable) {
                      <span class="chip">{{ ui().cinema.notOpen }}</span>
                    } @else if (n.places === 0) {
                      <span class="chip out">{{ ui().cinema.soldOut }}</span>
                    } @else {
                      <a
                        class="btn"
                        [routerLink]="n.link.path"
                        [queryParams]="n.link.query"
                        >{{ ui().cinema.pickSeats }}</a
                      >
                      <!-- Said once the seats are known: the seat plan's number. -->
                      @if (n.places !== null) {
                        <span class="left">{{
                          ui().cinema.left(n.places)
                        }}</span>
                      }
                    }
                  </div>
                </div>
              </li>
            } @empty {
              @if (store.live()) {
                <li class="empty card pad">{{ ui().home.noNights }}</li>
              }
            }
          </ol>
        }
      </div>
    </section>

    <section class="section zones-sec" aria-labelledby="zones-title">
      <div class="wrap">
        <h2 id="zones-title">{{ ui().cinema.pickZone }}</h2>
        <ul class="zones">
          @for (z of zones(); track z.id) {
            <li class="zone" [style.--zone]="z.color">
              <span
                class="zone-kind"
                [attr.data-kind]="z.kind"
                aria-hidden="true"
              ></span>
              <h3>{{ t(z.name) }}</h3>
              <p>{{ t(z.blurb) }}</p>
              <p class="price">
                @if (z.price) {
                  <strong>{{ ui().cinema.perSeat(z.price) }}</strong>
                  @if (z.seatsPer > 1) {
                    <span> · {{ ui().cinema.forTwo }}</span>
                  }
                } @else {
                  <span>{{ ui().common.payOnSite }}</span>
                }
              </p>
            </li>
          }
        </ul>
      </div>
    </section>
  `,
})
export class CinemaPage {
  readonly lang = input.required<Lang>();

  protected readonly store = inject(SiteStore);
  private readonly meta = inject(PageMetaService);

  protected readonly ui = computed(() => UI[this.lang()]);
  protected readonly c = this.store.content;
  protected readonly t = (l: Localized | null | undefined) =>
    text(l, this.lang());

  private readonly api = inject(SITE_API);

  /** The programme as a list (the default) or as a month's calendar. */
  protected readonly view = signal<'list' | 'calendar'>('list');
  protected readonly views = computed(() => {
    const v = this.ui().cinema.view;
    return [
      { value: 'list' as const, label: v.list },
      { value: 'calendar' as const, label: v.calendar },
    ];
  });

  /** The seats taken on each bookable night, once the browser asked. */
  private readonly taken = signal<
    Readonly<Record<string, ReadonlySet<string>>>
  >({});

  protected readonly nights = computed(() => {
    const lang = this.lang();
    const today = this.store.today();
    const taken = this.taken();
    const live = this.store.live();
    return this.store.site().screenings.map((s) => {
      const day = filmDay(s.startsAt);
      const seats = taken[s.id];
      return {
        s,
        day,
        soon: filmSoon(day, today),
        when: screeningWhen(s.startsAt, lang),
        link: linkOf(pathOf(lang, 'seats', s.id)),
        // Null until the browser knows: the built page's count is old.
        places:
          !live || !s.bookable
            ? null
            : s.capacityLeft <= 0
              ? 0
              : seats
                ? nightPlacesLeft(
                    s.seating ?? this.c().cinema,
                    seats,
                    s.capacityLeft,
                  )
                : null,
      };
    });
  });

  protected readonly calendar = computed<CalendarFilm[]>(() => {
    const u = this.ui().cinema;
    return this.nights().map((n) => ({
      id: n.s.id,
      title: n.s.title,
      day: n.day,
      time: n.when.time,
      link: n.s.bookable && n.places !== 0 ? n.link : null,
      state: !n.s.bookable
        ? u.notOpen
        : n.places === 0
          ? u.soldOut
          : n.places === null
            ? ''
            : u.left(n.places),
    }));
  });
  protected readonly zones = computed(() =>
    this.c().cinema.zones.map((z) => ({
      ...z,
      price:
        z.priceMillimes === null
          ? null
          : formatDinars(z.priceMillimes, this.lang()),
    })),
  );
  protected readonly trail = computed(() => [
    { name: this.ui().crumbs.home, path: pathOf(this.lang(), 'home') },
    { name: this.ui().nav.cinema, path: pathOf(this.lang(), 'cinema') },
  ]);

  constructor() {
    // Each bookable night's taken seats, so its places left match the plan.
    effect(() => {
      if (!this.store.live()) return;
      const ids = this.store
        .site()
        .screenings.filter((s) => s.bookable && s.capacityLeft > 0)
        .map((s) => s.id);
      untracked(() => {
        for (const id of ids) {
          if (this.taken()[id]) continue;
          this.api
            .takenSeats(id)
            .then((seats) =>
              this.taken.update((all) => ({ ...all, [id]: new Set(seats) })),
            )
            .catch(() => {
              // Not known: the line stays away rather than say a wrong number.
            });
        }
      });
    });
    effect(() => {
      const lang = this.lang();
      const c = this.c();
      this.meta.set({
        lang,
        page: 'cinema',
        brand: c.brandName,
        title: `${text(c.texts.cinemaTitle, lang)} ${IN_GABES[lang]}`,
        description: describe(text(c.texts.cinemaIntro, lang)),
        keywords: keywordsOf(
          c,
          lang,
          text(c.activities.find((a) => a.kind === 'cinema')?.keywords, lang),
        ),
        jsonLd: [
          breadcrumbJsonLd(this.trail()),
          ...screeningsJsonLd(c, this.store.site().screenings, lang),
        ],
      });
    });
  }
}
