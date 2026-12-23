import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import {
  breadcrumbJsonLd,
  courseJsonLd,
  coursesJsonLd,
  formatDinars,
  type Lang,
  type Localized,
  pathOf,
  type PublicCourse,
  text,
  whatsAppLink,
} from '@ah/products/gabes/domain/site';
import { SiteStore } from '../data/site-store';
import { COURSES } from '../i18n/courses-copy';
import { UI } from '../i18n/ui-copy';
import { PageMetaService } from '../seo/page-meta';
import { Icon } from '../ui/icon';
import { PageHead } from '../ui/page-head';
import { SiteCard } from '../ui/site-card';
import { CourseDetail } from './course-detail';
import { describe, keywordsOf, longDay } from './page-kit';

/**
 * The park's courses (ADR-0056): all of them, or the one `?c=` names. One
 * prerendered page for both: a course the owner adds is on the site as soon
 * as it is published, with no build. The HTML is the list; the browser
 * turns to the course once it has taken the page over, so the two match.
 */
@Component({
  selector: 'gs-courses-page',
  imports: [CourseDetail, Icon, PageHead, SiteCard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (one of shown(); track one.id) {
      <gs-course-detail [lang]="lang()" [course]="one" />
    } @empty {
      <gs-page-head
        [title]="copy().title"
        [lead]="copy().lead"
        [trail]="trail()"
        [trailLabel]="ui().crumbs.label"
      />
      <section class="section">
        <div class="wrap">
          @if (looking()) {
            <p role="status">{{ ui().common.loading }}</p>
          } @else {
            @if (gone()) {
              <p class="notice gone" role="status">{{ copy().gone }}</p>
            }
            @if (cards().length) {
              <ul class="cards">
                @for (x of cards(); track x.c.id) {
                  <li>
                    <gs-site-card
                      [lang]="lang()"
                      [name]="t(x.c.title)"
                      [short]="t(x.c.body.summary)"
                      [link]="here()"
                      [query]="{ c: x.c.slug }"
                      [image]="x.image"
                      art="course"
                      [chips]="x.chips"
                    />
                  </li>
                }
              </ul>
            } @else {
              <div class="none card pad">
                <p>{{ copy().none }}</p>
                @if (whatsapp(); as wa) {
                  <a class="btn wa" [href]="wa" target="_blank" rel="noopener">
                    <gs-icon name="whatsapp" /> {{ ui().common.askUs }}
                  </a>
                }
              </div>
            }
          }
        </div>
      </section>
    }
  `,
  styles: `
    :host {
      display: block;
    }
    .section {
      padding-block-start: 2rem;
    }
    .gone {
      margin: 0 0 1.5rem;
    }
    .none {
      display: grid;
      gap: 1rem;
      justify-items: start;
    }
    .none p {
      margin: 0;
    }
  `,
})
export class CoursesPage {
  readonly lang = input.required<Lang>();
  /** `?c=`: the course to read, by its slug. */
  readonly c = input<string | undefined>();

  private readonly store = inject(SiteStore);
  private readonly meta = inject(PageMetaService);
  /** False until the HTML is taken over: a page reached by a link is. */
  private readonly ready = signal(inject(Router).navigated);

  protected readonly ui = computed(() => UI[this.lang()]);
  protected readonly copy = computed(() => COURSES[this.lang()]);
  protected readonly t = (l: Localized | null | undefined) =>
    text(l, this.lang());
  protected readonly here = computed(() => pathOf(this.lang(), 'courses'));

  private readonly wanted = computed(() =>
    this.ready() ? (this.c() ?? '') : '',
  );
  private readonly course = computed(
    () =>
      this.store.site().courses.find((x) => x.slug === this.wanted()) ?? null,
  );
  /** None or one, by its id: another course starts with a fresh form. */
  protected readonly shown = computed(() => {
    const one = this.course();
    return one ? [one] : [];
  });
  /** Not in what the site was built with: the server may know it. */
  protected readonly looking = computed(
    () => !!this.wanted() && !this.course() && !this.store.live(),
  );
  protected readonly gone = computed(
    () => !!this.wanted() && !this.course() && this.store.live(),
  );

  protected readonly cards = computed(() =>
    this.store.site().courses.map((c) => ({
      c,
      image: c.body.pictureUrl
        ? { url: c.body.pictureUrl, alt: { fr: '', ar: '', en: '' } }
        : null,
      chips: this.chipsOf(c),
    })),
  );
  protected readonly whatsapp = computed(() =>
    whatsAppLink(this.store.content().contact.whatsapp, this.copy().title),
  );
  protected readonly trail = computed(() => [
    { name: this.ui().crumbs.home, path: pathOf(this.lang(), 'home') },
    { name: this.copy().title, path: this.here() },
  ]);

  constructor() {
    afterNextRender(() => this.ready.set(true));
    effect(() => {
      const lang = this.lang();
      const copy = this.copy();
      const site = this.store.content();
      const all = this.store.site().courses;
      const one = this.course();
      const names = all.map((x) => text(x.title, lang));
      this.meta.set(
        one
          ? {
              lang,
              page: 'courses',
              id: one.slug,
              brand: site.brandName,
              title: text(one.title, lang),
              description: describe(
                text(one.body.summary, lang) || text(one.title, lang),
              ),
              keywords: keywordsOf(site, lang, text(one.title, lang)),
              image: one.body.pictureUrl,
              jsonLd: [
                breadcrumbJsonLd([
                  ...this.trail(),
                  {
                    name: text(one.title, lang),
                    path: pathOf(lang, 'courses', one.slug),
                  },
                ]),
                courseJsonLd(site, one, lang),
              ],
            }
          : {
              lang,
              page: 'courses',
              brand: site.brandName,
              title: copy.seoTitle,
              description: describe(copy.lead, names.join(', ')),
              keywords: keywordsOf(site, lang, ...names),
              // Nothing to find until the park gives one.
              noindex: all.length === 0,
              jsonLd: [
                breadcrumbJsonLd(this.trail()),
                all.length ? coursesJsonLd(all, lang) : null,
              ],
            },
      );
    });
  }

  /** What decides someone: when, how much, for how long. */
  private chipsOf(c: PublicCourse): string[] {
    const t = this.copy();
    const next = c.sessions.find((s) => s.placesLeft > 0);
    const out = [
      next ? t.next(longDay(next.startsOn, this.lang())) : t.toAgree,
      c.personMillimes === null
        ? t.askPrice
        : t.person(formatDinars(c.personMillimes, this.lang())),
    ];
    if (c.body.durationMinutes !== null) {
      out.push(this.ui().common.duration(c.body.durationMinutes));
    }
    return out;
  }
}
