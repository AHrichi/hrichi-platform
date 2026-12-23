import type { Route, Routes } from '@angular/router';
import {
  type Lang,
  PATH_WORDS,
  SITE_LANGS,
} from '@ah/products/gabes/domain/site';
import { SiteShell } from './shell/site-shell';

/**
 * The site's pages, the same in each language under `/fr`, `/ar`, `/en`
 * (ADR-0041), with the address words in that language. An offer's page is
 * `/<lang>/<slug>` (`/fr/team-building`), so it is tried last.
 */
function pagesIn(lang: Lang): Route {
  const w = (k: keyof typeof PATH_WORDS) => PATH_WORDS[k][lang];
  return {
    path: lang,
    component: SiteShell,
    data: { lang },
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./pages/home-page').then((m) => m.HomePage),
      },
      {
        path: w('activities'),
        loadComponent: () =>
          import('./pages/activities-page').then((m) => m.ActivitiesPage),
      },
      {
        path: `${w('activities')}/:slug`,
        loadComponent: () =>
          import('./pages/activity-page').then((m) => m.ActivityPage),
      },
      {
        path: w('cinema'),
        loadComponent: () =>
          import('./pages/cinema-page').then((m) => m.CinemaPage),
      },
      {
        path: `${w('cinema')}/${w('seats')}`,
        loadComponent: () =>
          import('./pages/seats-page').then((m) => m.SeatsPage),
      },
      {
        path: w('book'),
        loadComponent: () =>
          import('./pages/book-page').then((m) => m.BookPage),
      },
      {
        path: w('info'),
        loadComponent: () =>
          import('./pages/info-page').then((m) => m.InfoPage),
      },
      {
        path: w('ticket'),
        loadComponent: () =>
          import('./pages/ticket-page').then((m) => m.TicketPage),
      },
      {
        path: w('check'),
        loadComponent: () =>
          import('./pages/check-page').then((m) => m.CheckPage),
      },
      {
        path: w('openday'),
        loadComponent: () =>
          import('./pages/open-day-page').then((m) => m.OpenDayPage),
      },
      {
        path: w('courses'),
        loadComponent: () =>
          import('./pages/courses-page').then((m) => m.CoursesPage),
      },
      {
        path: ':offerSlug',
        loadComponent: () =>
          import('./pages/offer-page').then((m) => m.OfferPage),
      },
    ],
  };
}

export const appRoutes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'fr' },
  ...SITE_LANGS.map(pagesIn),
  ...['404', '**'].map((path): Route => ({
    path,
    component: SiteShell,
    data: { lang: 'fr' },
    children: [
      {
        path: '**',
        loadComponent: () =>
          import('./pages/not-found-page').then((m) => m.NotFoundPage),
      },
    ],
  })),
];
