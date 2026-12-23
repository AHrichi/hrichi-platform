import { DOCUMENT } from '@angular/common';
import { inject, Injectable } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import {
  absolute,
  alternatesOf,
  DEFAULT_SITE_LANG,
  type Lang,
  SITE_LANGS,
  type SitePage,
} from '@ah/products/gabes/domain/site';

export interface PageMeta {
  readonly lang: Lang;
  readonly page: SitePage;
  readonly id?: string;
  /** Without the park's name: it is added. The home page gives its own. */
  readonly title: string;
  readonly fullTitle?: boolean;
  readonly description: string;
  readonly keywords?: string;
  readonly image?: string | null;
  /** Seat picking and tickets: kept out of search results. */
  readonly noindex?: boolean;
  readonly brand: string;
  /** schema.org blocks for this page; any earlier page's are removed. */
  readonly jsonLd?: readonly (object | null)[];
}

const OG_LOCALE: Readonly<Record<Lang, string>> = {
  fr: 'fr_TN',
  ar: 'ar_TN',
  en: 'en_GB',
};

/**
 * What search engines and link previews read, per page (ADR-0041). Runs
 * during prerendering, so the HTML carries it without JavaScript: title,
 * description, canonical address, the page in the other languages
 * (hreflang), Open Graph and schema.org.
 */
@Injectable({ providedIn: 'root' })
export class PageMetaService {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly doc = inject(DOCUMENT);

  set(p: PageMeta): void {
    const full = p.fullTitle ? p.title : `${p.title} · ${p.brand}`;
    const alternates = alternatesOf(p.page, p.id);
    const canonical = absolute(alternates[p.lang]);

    this.title.setTitle(full);
    this.name('description', p.description);
    if (p.keywords) this.name('keywords', p.keywords);
    else this.meta.removeTag('name="keywords"');
    this.name(
      'robots',
      p.noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large',
    );
    this.property('og:type', 'website');
    this.property('og:site_name', p.brand);
    this.property('og:title', full);
    this.property('og:description', p.description);
    this.property('og:url', canonical);
    this.property('og:locale', OG_LOCALE[p.lang]);
    if (p.image) {
      this.property('og:image', absolute(p.image));
      this.name('twitter:card', 'summary_large_image');
    } else {
      this.meta.removeTag('property="og:image"');
      this.name('twitter:card', 'summary');
    }

    this.link('canonical', canonical);
    for (const lang of SITE_LANGS) {
      this.alternate(lang, absolute(alternates[lang]));
    }
    this.alternate('x-default', absolute(alternates[DEFAULT_SITE_LANG]));

    for (const old of Array.from(
      this.doc.head.querySelectorAll('script[type="application/ld+json"]'),
    )) {
      old.remove();
    }
    for (const block of p.jsonLd ?? []) {
      if (!block) continue;
      const script = this.doc.createElement('script');
      script.setAttribute('type', 'application/ld+json');
      // `<` written as \u003c: a text can never close the script early.
      script.textContent = JSON.stringify(block).replace(/</g, '\\u003c');
      this.doc.head.appendChild(script);
    }
  }

  private name(name: string, content: string): void {
    this.meta.updateTag({ name, content });
  }

  private property(property: string, content: string): void {
    this.meta.updateTag({ property, content });
  }

  private link(rel: string, href: string): void {
    let el = this.doc.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
    if (!el) {
      el = this.doc.createElement('link');
      el.setAttribute('rel', rel);
      this.doc.head.appendChild(el);
    }
    el.setAttribute('href', href);
  }

  private alternate(hreflang: string, href: string): void {
    let el = this.doc.head.querySelector<HTMLLinkElement>(
      `link[rel="alternate"][hreflang="${hreflang}"]`,
    );
    if (!el) {
      el = this.doc.createElement('link');
      el.setAttribute('rel', 'alternate');
      el.setAttribute('hreflang', hreflang);
      this.doc.head.appendChild(el);
    }
    el.setAttribute('href', href);
  }
}
