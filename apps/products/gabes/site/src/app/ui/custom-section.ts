import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  type CustomSection,
  type Lang,
  type Localized,
  paragraphs,
  pathOf,
  text,
} from '@ah/products/gabes/domain/site';
import { SiteStore } from '../data/site-store';
import { linkOf } from '../pages/page-kit';
import { Icon } from './icon';

/** Where a section's button takes the visitor: a page here, or a link. */
interface ButtonLink {
  readonly route: string | null;
  readonly query: Record<string, string>;
  readonly href: string;
  readonly external: boolean;
}

const href = (h: string, external: boolean): ButtonLink => ({
  route: null,
  query: {},
  href: h,
  external,
});

/**
 * A section the owner made in the design engine (ADR-0042): a text, a
 * photo beside a text, a banner, cards or a quote, with an optional
 * button. Its background, width and room come from the wrapper the home
 * page puts around every section.
 */
@Component({
  selector: 'gs-custom-section',
  imports: [RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let s = section();
    <section
      class="section custom"
      [attr.data-layout]="s.layout"
      [attr.aria-labelledby]="key() + '-title'"
    >
      <div
        class="wrap"
        [class.split]="photo()"
        [class.end]="s.layout === 'photo-end'"
      >
        @if (photo() && s.image; as img) {
          <img
            class="photo"
            [src]="img.url"
            [alt]="t(img.alt)"
            loading="lazy"
            decoding="async"
            width="800"
            height="600"
          />
        }
        <div class="body">
          @if (s.layout === 'quote') {
            <figure class="quote">
              <blockquote>
                @for (p of paras(); track $index) {
                  <p>{{ p }}</p>
                }
              </blockquote>
              <figcaption [id]="key() + '-title'">{{ t(s.title) }}</figcaption>
            </figure>
          } @else {
            <header class="section-head">
              <h2 [id]="key() + '-title'">{{ t(s.title) }}</h2>
            </header>
            @for (p of paras(); track $index) {
              <p class="text">{{ p }}</p>
            }
          }
          @if (s.layout === 'cards' && s.items.length) {
            <ul class="items">
              @for (it of s.items; track $index) {
                <li>
                  @if (it.image; as img) {
                    <img
                      [src]="img.url"
                      [alt]="t(img.alt)"
                      loading="lazy"
                      decoding="async"
                      width="480"
                      height="320"
                    />
                  }
                  <h3>{{ t(it.title) }}</h3>
                  @if (t(it.body); as b) {
                    <p>{{ b }}</p>
                  }
                </li>
              }
            </ul>
          }
          @if (button(); as b) {
            <p class="act">
              @if (b.link.route; as route) {
                <a
                  class="btn"
                  [routerLink]="route"
                  [queryParams]="b.link.query"
                  >{{ b.label }}</a
                >
              } @else {
                <a
                  class="btn"
                  [class.wa]="b.whatsapp"
                  [href]="b.link.href"
                  [attr.target]="b.link.external ? '_blank' : null"
                  [attr.rel]="b.link.external ? 'noopener' : null"
                >
                  @if (b.whatsapp) {
                    <gs-icon name="whatsapp" />
                  }
                  {{ b.label }}</a
                >
              }
            </p>
          }
        </div>
      </div>
    </section>
  `,
  styles: `
    :host {
      display: block;
    }
    .split {
      display: grid;
      gap: clamp(1.5rem, 1rem + 3vw, 3.5rem);
      align-items: center;
    }
    @media (min-width: 860px) {
      .split {
        grid-template-columns: 1fr 1fr;
      }
      .split.end .photo {
        order: 2;
      }
    }
    .photo {
      inline-size: 100%;
      block-size: auto;
      aspect-ratio: 4 / 3;
      object-fit: cover;
      border-radius: var(--gs-radius);
      box-shadow: var(--gs-shadow);
    }
    .text {
      max-inline-size: 46rem;
      font-size: 1.1rem;
    }
    [data-layout='banner'] .section-head {
      margin-block-end: 0.75rem;
    }
    [data-layout='banner'] .text {
      font-size: 1.2rem;
    }
    .items {
      list-style: none;
      padding: 0;
      margin: 0.5rem 0 0;
      display: grid;
      gap: 1.25rem;
      grid-template-columns: repeat(auto-fit, minmax(min(220px, 100%), 1fr));
    }
    .items li {
      padding: 1.5rem;
      border-radius: var(--gs-radius);
      background: var(--color-neutral-0);
      color: var(--ink);
      box-shadow: var(--gs-shadow);
      text-align: start;
    }
    .items img {
      display: block;
      inline-size: calc(100% + 3rem);
      max-inline-size: none;
      block-size: auto;
      aspect-ratio: 3 / 2;
      object-fit: cover;
      margin: -1.5rem -1.5rem 1rem;
      border-radius: var(--gs-radius) var(--gs-radius) 0 0;
    }
    .items h3 {
      margin-block-end: 0.35em;
    }
    .items p {
      margin: 0;
      color: color-mix(in oklab, var(--ink) 75%, transparent);
    }
    .quote {
      margin: 0;
      max-inline-size: 44rem;
    }
    blockquote {
      margin: 0 0 1rem;
      font-size: clamp(1.35rem, 1.1rem + 1.2vw, 2rem);
      font-weight: 700;
      line-height: 1.35;
    }
    blockquote p::before {
      content: '“';
      color: var(--accent);
    }
    blockquote p::after {
      content: '”';
      color: var(--accent);
    }
    [dir='rtl'] blockquote p::before {
      content: '«';
    }
    [dir='rtl'] blockquote p::after {
      content: '»';
    }
    figcaption {
      font-weight: 700;
      opacity: 0.8;
    }
    figcaption::before {
      content: '— ';
    }
    .act {
      margin: 1.5rem 0 0;
    }
  `,
})
export class CustomSectionView {
  readonly section = input.required<CustomSection>();
  /** The section's id, for its heading's id. */
  readonly key = input.required<string>();
  readonly lang = input.required<Lang>();

  private readonly store = inject(SiteStore);

  protected readonly t = (l: Localized | null | undefined) =>
    text(l, this.lang());
  protected readonly photo = computed(() => {
    const l = this.section().layout;
    return (l === 'photo-start' || l === 'photo-end') && !!this.section().image;
  });
  protected readonly paras = computed(() =>
    paragraphs(text(this.section().body, this.lang())),
  );

  protected readonly button = computed(() => {
    const b = this.section().button;
    if (!b) return null;
    const label = text(b.label, this.lang());
    const link = this.linkOf(b.target, b.url);
    return label && link
      ? { label, link, whatsapp: b.target === 'whatsapp' }
      : null;
  });

  private linkOf(target: string, url: string): ButtonLink | null {
    const lang = this.lang();
    const contact = this.store.content().contact;
    switch (target) {
      case 'book':
      case 'cinema':
      case 'activities':
      case 'check': {
        const l = linkOf(pathOf(lang, target));
        return { route: l.path, query: l.query, href: '', external: false };
      }
      case 'whatsapp': {
        const n = contact.whatsapp.replace(/\D/g, '');
        return n ? href(`https://wa.me/${n}`, true) : null;
      }
      case 'phone': {
        const n = contact.phone.replace(/[^\d+]/g, '');
        return n ? href(`tel:${n}`, false) : null;
      }
      case 'url':
        return /^https:\/\/\S+$/.test(url) ? href(url, true) : null;
      default:
        return null;
    }
  }
}
