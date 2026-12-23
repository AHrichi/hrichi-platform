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
  activityJsonLd,
  breadcrumbJsonLd,
  formatDinars,
  type Lang,
  type Localized,
  paragraphs,
  pathOf,
  priceFrom,
  shownActivities,
  text,
  whatsAppLink,
} from '@ah/products/gabes/domain/site';
import { SiteStore } from '../data/site-store';
import { UI } from '../i18n/ui-copy';
import { PageMetaService } from '../seo/page-meta';
import { ActivityArt } from '../ui/activity-art';
import { Icon } from '../ui/icon';
import { NotFoundBlock } from '../ui/not-found-block';
import { PageHead } from '../ui/page-head';
import { SiteCard } from '../ui/site-card';
import { CAMPING } from '../i18n/camping-copy';
import { CampingBlock } from './camping-block';
import { activityChips, describe, IN_GABES, keywordsOf } from './page-kit';

/** One activity: what it is, who can do it, its prices, and booking. */
@Component({
  selector: 'gs-activity-page',
  imports: [
    RouterLink,
    PageHead,
    SiteCard,
    ActivityArt,
    CampingBlock,
    Icon,
    NotFoundBlock,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './activity-page.html',
  styleUrl: './detail-page.scss',
})
export class ActivityPage {
  readonly lang = input.required<Lang>();
  readonly slug = input.required<string>();

  private readonly store = inject(SiteStore);
  private readonly meta = inject(PageMetaService);

  protected readonly ui = computed(() => UI[this.lang()]);
  protected readonly c = this.store.content;
  protected readonly t = (l: Localized | null | undefined) =>
    text(l, this.lang());

  protected readonly activity = computed(
    () => shownActivities(this.c()).find((a) => a.slug === this.slug()) ?? null,
  );
  /** The camping site and its open camps, on camping's own page. */
  protected readonly camping = computed(() =>
    this.activity()?.kind === 'camping' ? this.store.site().camping : null,
  );
  protected readonly seeCamps = computed(() =>
    this.camping()?.camps.length ? CAMPING[this.lang()].seeCamps : '',
  );
  protected readonly body = computed(() =>
    paragraphs(this.t(this.activity()?.body)),
  );
  protected readonly chips = computed(() => {
    const a = this.activity();
    return a ? activityChips(a, this.lang(), this.store.site().prices) : [];
  });
  protected readonly prices = computed(() => {
    const id = this.activity()?.activityId;
    if (!id) return [];
    return this.store
      .site()
      .prices.filter((p) => p.activityId === id)
      .map((p) => ({
        name: this.t(p.name),
        amount: formatDinars(p.amountMillimes, this.lang()),
      }));
  });
  protected readonly related = computed(() =>
    shownActivities(this.c())
      .filter((a) => a.slug !== this.slug())
      .slice(0, 3),
  );
  protected readonly bookQuery = computed(() => ({ a: this.slug() }));
  protected readonly bookPath = computed(() => pathOf(this.lang(), 'book'));
  protected readonly whatsapp = computed(() => {
    const a = this.activity();
    return a
      ? whatsAppLink(
          this.c().contact.whatsapp,
          this.ui().book.whatsappMessage(this.t(a.name)),
        )
      : null;
  });
  protected readonly path = (slug: string) =>
    pathOf(this.lang(), 'activity', slug);

  protected readonly trail = computed(() => {
    const lang = this.lang();
    const a = this.activity();
    return [
      { name: this.ui().crumbs.home, path: pathOf(lang, 'home') },
      { name: this.ui().nav.activities, path: pathOf(lang, 'activities') },
      ...(a
        ? [{ name: this.t(a.name), path: pathOf(lang, 'activity', a.slug) }]
        : []),
    ];
  });

  protected toCamps(): void {
    globalThis.document
      ?.getElementById('camps')
      ?.scrollIntoView({ behavior: 'smooth' });
  }

  constructor() {
    effect(() => {
      const lang = this.lang();
      const c = this.c();
      const a = this.activity();
      if (!a) {
        this.meta.set({
          lang,
          page: 'activities',
          brand: c.brandName,
          title: UI[lang].notFound.title,
          description: UI[lang].notFound.body,
          noindex: true,
        });
        return;
      }
      const from = a.activityId
        ? priceFrom(this.store.site().prices, a.activityId)
        : null;
      this.meta.set({
        lang,
        page: 'activity',
        id: a.slug,
        brand: c.brandName,
        title: `${text(a.name, lang)} ${IN_GABES[lang]}`,
        description: describe(
          text(a.short, lang),
          paragraphs(text(a.body, lang))[0] ?? '',
        ),
        keywords: keywordsOf(c, lang, text(a.keywords, lang)),
        image: a.image?.url ?? null,
        jsonLd: [
          activityJsonLd(c, a, lang, from),
          breadcrumbJsonLd(this.trail()),
        ],
      });
    });
  }
}
