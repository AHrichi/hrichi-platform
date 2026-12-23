import { RenderMode, type ServerRoute } from '@angular/ssr';
import {
  type Lang,
  PATH_WORDS,
  readPublicSite,
  shownActivities,
  SITE_LANGS,
} from '@ah/products/gabes/domain/site';
import snapshot from '../content/published.json';

/**
 * Every page prerendered to HTML at build time (ADR-0041), from the
 * content the owner last published (the build fetches it first): one page
 * per activity and offer, in each language. Search engines read the HTML;
 * nothing waits for JavaScript.
 */
const site = readPublicSite(snapshot);

function routesIn(lang: Lang): ServerRoute[] {
  const w = (k: keyof typeof PATH_WORDS) => PATH_WORDS[k][lang];
  return [
    { path: lang, renderMode: RenderMode.Prerender },
    { path: `${lang}/${w('activities')}`, renderMode: RenderMode.Prerender },
    {
      path: `${lang}/${w('activities')}/:slug`,
      renderMode: RenderMode.Prerender,
      getPrerenderParams: async () =>
        shownActivities(site.content).map((a) => ({ slug: a.slug })),
    },
    { path: `${lang}/${w('cinema')}`, renderMode: RenderMode.Prerender },
    {
      path: `${lang}/${w('cinema')}/${w('seats')}`,
      renderMode: RenderMode.Prerender,
    },
    { path: `${lang}/${w('book')}`, renderMode: RenderMode.Prerender },
    { path: `${lang}/${w('info')}`, renderMode: RenderMode.Prerender },
    { path: `${lang}/${w('ticket')}`, renderMode: RenderMode.Prerender },
    { path: `${lang}/${w('check')}`, renderMode: RenderMode.Prerender },
    { path: `${lang}/${w('openday')}`, renderMode: RenderMode.Prerender },
    { path: `${lang}/${w('courses')}`, renderMode: RenderMode.Prerender },
    {
      path: `${lang}/:offerSlug`,
      renderMode: RenderMode.Prerender,
      getPrerenderParams: async () =>
        site.content.offers
          .filter((o) => o.visible)
          .map((o) => ({ offerSlug: o.slug })),
    },
  ];
}

export const serverRoutes: ServerRoute[] = [
  { path: '', renderMode: RenderMode.Prerender },
  ...SITE_LANGS.flatMap(routesIn),
  // The 404 page, copied to 404.html by the deploy.
  { path: '404', renderMode: RenderMode.Prerender },
  { path: '**', renderMode: RenderMode.Client },
];
