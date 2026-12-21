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
  faqJsonLd,
  type Lang,
  lines,
  type Localized,
  offerJsonLd,
  paragraphs,
  pathOf,
  offerActivities,
  offerEnded,
  type SiteOffer,
  text,
  type VisitKind,
  whatsAppLink,
} from '@ah/products/gabes/domain/site';
import { SiteStore } from '../data/site-store';
import { UI } from '../i18n/ui-copy';
import { PageMetaService } from '../seo/page-meta';
import { ActivityArt } from '../ui/activity-art';
import { FaqList } from '../ui/faq-list';
import { Icon } from '../ui/icon';
import { NotFoundBlock } from '../ui/not-found-block';
import { PageHead } from '../ui/page-head';
import { SiteCard } from '../ui/site-card';
import { dealOf, describe, IN_GABES, keywordsOf, offerArt } from './page-kit';

/** Which kind of visit the request form starts with, from the offer. */
export function visitKindOf(o: SiteOffer): VisitKind {
  switch (offerArt(o)) {
    case 'team':
      return 'team-building';
    case 'party':
      return 'birthday';
    case 'school':
      return 'school';
    default:
      return 'family';
  }
}

/**
 * A group offer (`/fr/team-building`): the pages companies, schools and
 * parents land on from a search, so each has its own words and address.
 */
@Component({
  selector: 'gs-offer-page',
  imports: [
    RouterLink,
    PageHead,
    SiteCard,
    ActivityArt,
    Icon,
    NotFoundBlock,
    FaqList,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './detail-page.scss',
  template: `
    @if (offer(); as o) {
      <gs-page-head
        [eyebrow]="ui().nav.groups"
        [title]="t(o.name)"
        [lead]="t(o.short)"
        [trail]="trail()"
        [trailLabel]="ui().crumbs.label"
      />
      <section class="section detail">
        <div class="wrap detail-grid">
          <div class="main">
            <figure class="media">
              @if (o.image; as img) {
                <img
                  [src]="img.url"
                  [alt]="t(img.alt) || t(o.name)"
                  width="1200"
                  height="750"
                  fetchpriority="high"
                />
              } @else {
                <gs-activity-art [kind]="art(o)" />
              }
            </figure>
            <div class="prose">
              @for (p of body(); track $index) {
                <p>{{ p }}</p>
              }
            </div>
          </div>
          <aside class="side card pad">
            @if (deal(); as d) {
              <div class="deal">
                @if (d.save) {
                  <span class="save">{{ d.save }}</span>
                }
                @if (d.price) {
                  <p class="price">
                    <b>{{ d.price }}</b>
                    @if (d.note) {
                      <span>{{ d.note }}</span>
                    }
                  </p>
                }
                @if (d.was) {
                  <p class="was">
                    <s>{{ d.was }}</s>
                  </p>
                }
                @if (ended()) {
                  <p class="until ended">{{ ui().deal.ended }}</p>
                } @else if (d.until) {
                  <p class="until">{{ d.until }}</p>
                }
              </div>
            }
            @if (points().length) {
              <h2>{{ ui().common.included }}</h2>
              <ul class="points">
                @for (p of points(); track $index) {
                  <li>
                    <gs-icon name="check" /> <span>{{ p }}</span>
                  </li>
                }
              </ul>
            }
            <div class="side-cta">
              @if (!ended()) {
                <a
                  class="btn"
                  [routerLink]="bookPath()"
                  [queryParams]="bookQuery()"
                  >{{ ui().common.askQuote }}</a
                >
              }
              @if (whatsapp(); as wa) {
                <a class="btn wa" [href]="wa" target="_blank" rel="noopener">
                  <gs-icon name="whatsapp" /> {{ ui().common.whatsapp }}
                </a>
              }
            </div>
          </aside>
        </div>
      </section>
      <section class="section related" aria-labelledby="with-title">
        <div class="wrap">
          <h2 id="with-title">
            {{ named() ? ui().common.inOffer : t(c().texts.activitiesTitle) }}
          </h2>
          <ul class="cards">
            @for (a of activities(); track a.slug) {
              <li>
                <gs-site-card
                  [lang]="lang()"
                  [name]="t(a.name)"
                  [short]="t(a.short)"
                  [link]="activityPath(a.slug)"
                  [image]="a.image"
                  [art]="a.kind"
                />
              </li>
            }
          </ul>
        </div>
      </section>
      @if (c().faq.length) {
        <section class="section">
          <div class="narrow">
            <h2>{{ t(c().texts.faqTitle) }}</h2>
            <gs-faq-list [lang]="lang()" [faq]="c().faq" />
          </div>
        </section>
      }
    } @else {
      <gs-not-found-block [lang]="lang()" />
    }
  `,
})
export class OfferPage {
  readonly lang = input.required<Lang>();
  /** The route's `:offerSlug`: any word after the language lands here. */
  readonly offerSlug = input.required<string>();

  private readonly store = inject(SiteStore);
  private readonly meta = inject(PageMetaService);

  protected readonly ui = computed(() => UI[this.lang()]);
  protected readonly c = this.store.content;
  protected readonly t = (l: Localized | null | undefined) =>
    text(l, this.lang());
  protected readonly art = offerArt;

  protected readonly offer = computed(
    () =>
      this.c().offers.find((o) => o.visible && o.slug === this.offerSlug()) ??
      null,
  );
  protected readonly deal = computed(() => {
    const o = this.offer();
    return o ? dealOf(o, this.lang()) : null;
  });
  /** Past its last day: the page stays (links, searches), the ask goes. */
  protected readonly ended = computed(() => {
    const o = this.offer();
    return !!o && offerEnded(o, this.store.now());
  });
  protected readonly body = computed(() =>
    paragraphs(this.t(this.offer()?.body)),
  );
  protected readonly points = computed(() =>
    lines(this.t(this.offer()?.points)),
  );
  private readonly included = computed(() => {
    const o = this.offer();
    return o ? offerActivities(this.c(), o) : { list: [], named: false };
  });
  protected readonly activities = computed(() => this.included().list);
  /** The offer names its activities: "In this offer", not the park's. */
  protected readonly named = computed(() => this.included().named);
  protected readonly bookPath = computed(() => pathOf(this.lang(), 'book'));
  protected readonly bookQuery = computed(() => {
    const o = this.offer();
    if (!o) return {};
    const inc = this.included();
    return inc.named
      ? { k: visitKindOf(o), a: inc.list.map((a) => a.slug).join(',') }
      : { k: visitKindOf(o) };
  });
  protected readonly whatsapp = computed(() => {
    const o = this.offer();
    return o
      ? whatsAppLink(
          this.c().contact.whatsapp,
          this.ui().book.whatsappMessage(this.t(o.name)),
        )
      : null;
  });
  protected readonly activityPath = (slug: string) =>
    pathOf(this.lang(), 'activity', slug);

  protected readonly trail = computed(() => {
    const lang = this.lang();
    const o = this.offer();
    return [
      { name: this.ui().crumbs.home, path: pathOf(lang, 'home') },
      ...(o
        ? [{ name: this.t(o.name), path: pathOf(lang, 'offer', o.slug) }]
        : []),
    ];
  });

  constructor() {
    effect(() => {
      const lang = this.lang();
      const c = this.c();
      const o = this.offer();
      if (!o) {
        this.meta.set({
          lang,
          page: 'home',
          brand: c.brandName,
          title: UI[lang].notFound.title,
          description: UI[lang].notFound.body,
          noindex: true,
        });
        return;
      }
      this.meta.set({
        lang,
        page: 'offer',
        id: o.slug,
        brand: c.brandName,
        title: `${text(o.name, lang)} ${IN_GABES[lang]}`,
        description: describe(
          text(o.short, lang),
          paragraphs(text(o.body, lang))[0] ?? '',
        ),
        keywords: keywordsOf(c, lang, text(o.keywords, lang)),
        image: o.image?.url ?? null,
        jsonLd: [
          offerJsonLd(c, o, lang),
          breadcrumbJsonLd(this.trail()),
          faqJsonLd(c, lang),
        ],
      });
    });
  }
}
