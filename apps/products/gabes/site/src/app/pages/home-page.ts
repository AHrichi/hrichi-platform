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
  faqJsonLd,
  type Lang,
  type Localized,
  parkJsonLd,
  pathOf,
  screeningsJsonLd,
  shownActivities,
  type SitePage,
  text,
  pageSections,
  styleOf,
} from '@ah/products/gabes/domain/site';
import { SiteStore } from '../data/site-store';
import { UI } from '../i18n/ui-copy';
import { PageMetaService } from '../seo/page-meta';
import { FaqList } from '../ui/faq-list';
import { HoursTable } from '../ui/hours-table';
import { Icon } from '../ui/icon';
import { CustomSectionView } from '../ui/custom-section';
import { Motif } from '../ui/motif';
import { SeasonSky } from '../ui/season-sky';
import { SiteCard } from '../ui/site-card';
import {
  activityChips,
  describe,
  directionsOf,
  keywordsOf,
  linkOf,
  offerArt,
  screeningWhen,
} from './page-kit';

/**
 * The home page (ADR-0041): the sections the owner chose, in their order,
 * with their hero and card styles, in the season's colours.
 */
@Component({
  selector: 'gs-home-page',
  imports: [
    RouterLink,
    SeasonSky,
    SiteCard,
    HoursTable,
    FaqList,
    Icon,
    Motif,
    CustomSectionView,
  ],
  templateUrl: './home-page.html',
  styleUrl: './home-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomePage {
  readonly lang = input.required<Lang>();

  protected readonly store = inject(SiteStore);
  private readonly meta = inject(PageMetaService);

  protected readonly ui = computed(() => UI[this.lang()]);
  protected readonly c = this.store.content;
  protected readonly sections = computed(() => pageSections(this.c()));
  protected readonly styleOf = styleOf;
  protected readonly hero = computed(() => this.c().layout.hero);
  /** The season's drawings, or null when the owner turned them off. */
  protected readonly motifs = computed(() =>
    this.c().theme.motifs ? this.store.look().motifs : null,
  );
  protected readonly rail = computed(() => this.c().layout.cards === 'rail');

  protected readonly t = (l: Localized | null | undefined) =>
    text(l, this.lang());
  protected readonly path = (page: SitePage, id?: string) =>
    pathOf(this.lang(), page, id);
  protected readonly link = (page: SitePage, id?: string) =>
    linkOf(pathOf(this.lang(), page, id));

  protected readonly activities = computed(() =>
    shownActivities(this.c()).map((a) => ({
      a,
      chips: activityChips(a, this.lang(), this.store.site().prices),
    })),
  );
  protected readonly offers = computed(() =>
    this.c().offers.filter((o) => o.visible),
  );
  protected readonly art = offerArt;

  protected readonly nights = computed(() =>
    this.store
      .site()
      .screenings.slice(0, 3)
      .map((s) => ({ s, when: screeningWhen(s.startsAt, this.lang()) })),
  );

  protected readonly directions = computed(() => directionsOf(this.c()));
  protected readonly whatsapp = computed(() =>
    this.c().contact.whatsapp.replace(/\D/g, ''),
  );
  protected readonly phoneHref = computed(
    () => `tel:${this.c().contact.phone.replace(/[^\d+]/g, '')}`,
  );

  constructor() {
    effect(() => {
      const lang = this.lang();
      const c = this.c();
      const site = this.store.site();
      const tagline = text(c.texts.tagline, lang);
      this.meta.set({
        lang,
        page: 'home',
        brand: c.brandName,
        title: text(c.seo.title, lang) || `${c.brandName} · ${tagline}`,
        fullTitle: true,
        description: describe(
          text(c.seo.description, lang) || text(c.texts.heroSubtitle, lang),
        ),
        keywords: keywordsOf(c, lang),
        image: c.seo.shareImage || c.heroImage?.url || null,
        jsonLd: [
          parkJsonLd(c, lang, site.week, site.prices),
          faqJsonLd(c, lang),
          ...screeningsJsonLd(c, site.screenings, lang),
        ],
      });
    });
  }
}
