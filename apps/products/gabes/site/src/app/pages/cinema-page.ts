import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  breadcrumbJsonLd,
  formatDinars,
  type Lang,
  type Localized,
  pathOf,
  screeningsJsonLd,
  text,
} from '@ah/products/gabes/domain/site';
import { SiteStore } from '../data/site-store';
import { UI } from '../i18n/ui-copy';
import { PageMetaService } from '../seo/page-meta';
import { TrailerPlayer } from '../ui/trailer-player';
import { PageHead } from '../ui/page-head';
import {
  describe,
  IN_GABES,
  keywordsOf,
  linkOf,
  screeningWhen,
} from './page-kit';

/** The open-air cinema: the coming nights and the places to sit. */
@Component({
  selector: 'gs-cinema-page',
  imports: [RouterLink, PageHead, TrailerPlayer],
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
        <h2 id="programme-title">{{ ui().cinema.programme }}</h2>
        @if (!store.live() && !nights().length) {
          <p class="muted">{{ ui().common.loading }}</p>
        }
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
                  } @else if (n.s.capacityLeft <= 0) {
                    <span class="chip out">{{ ui().cinema.soldOut }}</span>
                  } @else {
                    <a
                      class="btn"
                      [routerLink]="n.link.path"
                      [queryParams]="n.link.query"
                      >{{ ui().cinema.pickSeats }}</a
                    >
                    @if (n.s.capacityLeft <= 20) {
                      <span class="left">{{
                        ui().cinema.left(n.s.capacityLeft)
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

  protected readonly nights = computed(() =>
    this.store.site().screenings.map((s) => ({
      s,
      when: screeningWhen(s.startsAt, this.lang()),
      link: linkOf(pathOf(this.lang(), 'seats', s.id)),
    })),
  );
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
