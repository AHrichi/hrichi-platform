import {
  ApplicationConfig,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
} from '@angular/core';
import {
  provideClientHydration,
  withEventReplay,
} from '@angular/platform-browser';
import {
  provideRouter,
  withComponentInputBinding,
  withInMemoryScrolling,
  withRouterConfig,
} from '@angular/router';
import { environment } from '../environments/environment';
import { appRoutes } from './app.routes';
import { SITE_API, siteApiFor } from './data/site-api';

/**
 * The public site (ADR-0041): every page is prerendered to HTML, then
 * hydrated; taps made before hydration are replayed. No service worker:
 * visitors come from search, and a stale offline copy would show old
 * films and hours.
 */
export const appConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    provideBrowserGlobalErrorListeners(),
    provideClientHydration(withEventReplay()),
    provideRouter(
      appRoutes,
      withComponentInputBinding(),
      // Every page gets its language from the `/fr`, `/ar`, `/en` route.
      withRouterConfig({ paramsInheritanceStrategy: 'always' }),
      withInMemoryScrolling({
        scrollPositionRestoration: 'enabled',
        anchorScrolling: 'enabled',
      }),
    ),
    { provide: SITE_API, useFactory: () => siteApiFor(environment.supabase) },
  ],
};
