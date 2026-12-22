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
  formatDinars,
  type Lang,
  type Localized,
  parkJsonLd,
  pathOf,
  text,
} from '@ah/products/gabes/domain/site';
import { SiteStore } from '../data/site-store';
import { UI } from '../i18n/ui-copy';
import { PageMetaService } from '../seo/page-meta';
import { FaqList } from '../ui/faq-list';
import { HoursTable } from '../ui/hours-table';
import { Icon } from '../ui/icon';
import { PageHead } from '../ui/page-head';
import { describe, directionsOf, IN_GABES, keywordsOf } from './page-kit';

/** Plan your visit: hours, prices, the questions people ask, the way there. */
@Component({
  selector: 'gs-info-page',
  imports: [RouterLink, PageHead, HoursTable, FaqList, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <gs-page-head
      [title]="ui().nav.info"
      [lead]="t(c().texts.hoursNote) || t(c().texts.tagline)"
      [trail]="trail()"
      [trailLabel]="ui().crumbs.label"
    />
    <section class="section first">
      <div class="wrap two">
        <div class="card pad">
          <h2><gs-icon name="clock" /> {{ t(c().texts.hoursTitle) }}</h2>
          <gs-hours-table [lang]="lang()" />
        </div>
        <div class="card pad">
          <h2><gs-icon name="ticket" /> {{ ui().hours.prices }}</h2>
          @if (groups().length) {
            @for (g of groups(); track g.title) {
              <h3>{{ g.title }}</h3>
              <ul class="prices">
                @for (p of g.prices; track $index) {
                  <li>
                    <span>{{ p.name }}</span
                    ><strong
                      ><bdi>{{ p.amount }}</bdi></strong
                    >
                  </li>
                }
              </ul>
            }
          } @else {
            <p class="muted">{{ ui().hours.noPrices }}</p>
          }
          <a class="btn" [routerLink]="bookPath()">{{ ui().nav.book }}</a>
        </div>
      </div>
    </section>

    <section class="section where" aria-labelledby="where-title">
      <div class="wrap two">
        <div>
          <h2 id="where-title">{{ t(c().texts.locationTitle) }}</h2>
          @if (t(c().contact.address); as address) {
            <address><gs-icon name="pin" /> {{ address }}</address>
          }
          <div class="cta">
            <a class="btn" [href]="directions()" target="_blank" rel="noopener"
              ><gs-icon name="pin" /> {{ ui().common.directions }}</a
            >
            @if (whatsapp()) {
              <a
                class="btn wa"
                [href]="'https://wa.me/' + whatsapp()"
                target="_blank"
                rel="noopener"
                ><gs-icon name="whatsapp" /> {{ ui().common.whatsapp }}</a
              >
            }
            @if (c().contact.phone) {
              <a class="btn ghost" [href]="phoneHref()"
                ><gs-icon name="phone" /> <bdi>{{ c().contact.phone }}</bdi></a
              >
            }
          </div>
        </div>
        @if (c().faq.length) {
          <div>
            <h2>{{ t(c().texts.faqTitle) }}</h2>
            <gs-faq-list [lang]="lang()" [faq]="c().faq" />
          </div>
        }
      </div>
    </section>
  `,
  styles: `
    .first {
      padding-block-start: 2rem;
    }
    h2 {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      font-size: 1.35rem;
      margin: 0 0 1rem;
    }
    h2 gs-icon {
      color: var(--accent);
    }
    h3 {
      font-size: 1rem;
      margin: 1.1rem 0 0.4rem;
      color: rgb(36 21 44 / 70%);
    }
    .prices {
      list-style: none;
      padding: 0;
      margin: 0 0 1rem;
    }
    .prices li {
      display: flex;
      justify-content: space-between;
      gap: 1rem;
      padding-block: 0.5rem;
      border-block-end: 1px dashed rgb(36 21 44 / 15%);
    }
    .muted {
      color: color-mix(in oklab, var(--ink) 80%, transparent);
    }
    .card .btn {
      margin-block-start: 1rem;
    }
    .where {
      background: #fff;
    }
    address {
      display: flex;
      gap: 0.5rem;
      font-style: normal;
      font-size: 1.1rem;
      margin-block-end: 1.25rem;
    }
    address gs-icon {
      color: var(--accent);
      flex: none;
    }
    .cta {
      display: flex;
      flex-wrap: wrap;
      gap: 0.75rem;
    }
  `,
})
export class InfoPage {
  readonly lang = input.required<Lang>();

  private readonly store = inject(SiteStore);
  private readonly meta = inject(PageMetaService);

  protected readonly ui = computed(() => UI[this.lang()]);
  protected readonly c = this.store.content;
  protected readonly t = (l: Localized | null | undefined) =>
    text(l, this.lang());
  protected readonly bookPath = computed(() => pathOf(this.lang(), 'book'));
  protected readonly directions = computed(() => directionsOf(this.c()));
  protected readonly whatsapp = computed(() =>
    this.c().contact.whatsapp.replace(/\D/g, ''),
  );
  protected readonly phoneHref = computed(
    () => `tel:${this.c().contact.phone.replace(/[^\d+]/g, '')}`,
  );

  /** Prices by activity, the park's own first. */
  protected readonly groups = computed(() => {
    const lang = this.lang();
    const prices = this.store.site().prices;
    const named = new Map(
      this.c()
        .activities.filter((a) => a.activityId)
        .map((a) => [a.activityId as string, text(a.name, lang)]),
    );
    const out = new Map<
      string,
      { title: string; prices: { name: string; amount: string }[] }
    >();
    for (const p of prices) {
      const title =
        p.activityId === null
          ? this.ui().hours.wholePark
          : (named.get(p.activityId) ?? '');
      const g = out.get(title) ?? { title, prices: [] };
      g.prices.push({
        name: text(p.name, lang),
        amount: formatDinars(p.amountMillimes, lang),
      });
      out.set(title, g);
    }
    return [...out.values()];
  });

  protected readonly trail = computed(() => [
    { name: this.ui().crumbs.home, path: pathOf(this.lang(), 'home') },
    { name: this.ui().nav.info, path: pathOf(this.lang(), 'info') },
  ]);

  constructor() {
    effect(() => {
      const lang = this.lang();
      const c = this.c();
      const site = this.store.site();
      this.meta.set({
        lang,
        page: 'info',
        brand: c.brandName,
        title: `${UI[lang].nav.info} · ${text(c.texts.hoursTitle, lang)} ${IN_GABES[lang]}`,
        description: describe(
          text(c.texts.hoursTitle, lang),
          text(c.texts.hoursNote, lang),
          text(c.contact.address, lang),
        ),
        keywords: keywordsOf(c, lang),
        jsonLd: [
          parkJsonLd(c, lang, site.week, site.prices),
          faqJsonLd(c, lang),
          breadcrumbJsonLd(this.trail()),
        ],
      });
    });
  }
}
