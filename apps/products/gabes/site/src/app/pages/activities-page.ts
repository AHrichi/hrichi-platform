import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
} from '@angular/core';
import {
  absolute,
  breadcrumbJsonLd,
  type Lang,
  type Localized,
  pathOf,
  shownActivities,
  text,
  shownOffers,
  type SiteOffer,
} from '@ah/products/gabes/domain/site';
import { SiteStore } from '../data/site-store';
import { UI } from '../i18n/ui-copy';
import { PageMetaService } from '../seo/page-meta';
import { PageHead } from '../ui/page-head';
import { SiteCard } from '../ui/site-card';
import {
  activityChips,
  dealOf,
  describe,
  keywordsOf,
  offerArt,
} from './page-kit';

/** Every activity, then the group offers: the page "activités Gabès" lands on. */
@Component({
  selector: 'gs-activities-page',
  imports: [PageHead, SiteCard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <gs-page-head
      [title]="t(c().texts.activitiesTitle)"
      [lead]="t(c().texts.activitiesIntro)"
      [trail]="trail()"
      [trailLabel]="ui().crumbs.label"
    />
    <section class="section">
      <div class="wrap">
        <ul class="cards">
          @for (x of activities(); track x.a.slug) {
            <li>
              <gs-site-card
                [lang]="lang()"
                [name]="t(x.a.name)"
                [short]="t(x.a.short)"
                [link]="path(x.a.slug)"
                [image]="x.a.image"
                [art]="x.a.kind"
                [chips]="x.chips"
              />
            </li>
          }
        </ul>
      </div>
    </section>
    @if (offers().length) {
      <section class="section groups" aria-labelledby="groups-title">
        <div class="wrap">
          <header class="section-head">
            <h2 id="groups-title">{{ t(c().texts.offersTitle) }}</h2>
            <p>{{ t(c().texts.offersIntro) }}</p>
          </header>
          <ul class="cards">
            @for (o of offers(); track o.slug) {
              <li>
                <gs-site-card
                  [lang]="lang()"
                  [name]="t(o.name)"
                  [short]="t(o.short)"
                  [link]="offerPath(o.slug)"
                  [image]="o.image"
                  [art]="art(o)"
                  [deal]="deal(o)"
                />
              </li>
            }
          </ul>
        </div>
      </section>
    }
  `,
  styles: `
    .section:first-of-type {
      padding-block-start: 2rem;
    }
    .groups {
      background: #fff;
    }
  `,
})
export class ActivitiesPage {
  readonly lang = input.required<Lang>();

  private readonly store = inject(SiteStore);
  private readonly meta = inject(PageMetaService);

  protected readonly ui = computed(() => UI[this.lang()]);
  protected readonly c = this.store.content;
  protected readonly t = (l: Localized | null | undefined) =>
    text(l, this.lang());
  protected readonly path = (slug: string) =>
    pathOf(this.lang(), 'activity', slug);
  protected readonly offerPath = (slug: string) =>
    pathOf(this.lang(), 'offer', slug);
  protected readonly art = offerArt;

  protected readonly activities = computed(() =>
    shownActivities(this.c()).map((a) => ({
      a,
      chips: activityChips(a, this.lang(), this.store.site().prices),
    })),
  );
  protected readonly offers = computed(() =>
    shownOffers(this.c(), this.store.now()),
  );
  protected readonly deal = (o: SiteOffer) => dealOf(o, this.lang());
  protected readonly trail = computed(() => [
    { name: this.ui().crumbs.home, path: pathOf(this.lang(), 'home') },
    { name: this.ui().nav.activities, path: pathOf(this.lang(), 'activities') },
  ]);

  constructor() {
    effect(() => {
      const lang = this.lang();
      const c = this.c();
      const list = shownActivities(c);
      this.meta.set({
        lang,
        page: 'activities',
        brand: c.brandName,
        title: `${text(c.texts.activitiesTitle, lang)} · Gabès`,
        description: describe(
          text(c.texts.activitiesIntro, lang),
          list.map((a) => text(a.name, lang)).join(', '),
        ),
        keywords: keywordsOf(
          c,
          lang,
          ...list.map((a) => text(a.keywords, lang)),
        ),
        jsonLd: [
          breadcrumbJsonLd(this.trail()),
          {
            '@context': 'https://schema.org',
            '@type': 'ItemList',
            itemListElement: list.map((a, i) => ({
              '@type': 'ListItem',
              position: i + 1,
              name: text(a.name, lang),
              url: absolute(pathOf(lang, 'activity', a.slug)),
            })),
          },
        ],
      });
    });
  }
}
