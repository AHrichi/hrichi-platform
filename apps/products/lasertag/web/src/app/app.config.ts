import {
  ApplicationConfig,
  isDevMode,
  provideZonelessChangeDetection,
} from '@angular/core';
import { provideRouter, withInMemoryScrolling } from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';
import { provideAppMode } from '@ah/platform/app-mode';
import { providePlayersApp } from '@ah/products/lasertag/feature';
import { appRoutes } from './app.routes';

/**
 * Standalone BARQ. The service worker keeps the app itself on the device,
 * so the player's badge opens with no connection; the badge key and session
 * are in localStorage.
 */
export const appConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    provideRouter(
      appRoutes,
      // A page opens at its top, and "back" returns to where one was. The
      // shell's KeepPlace does the rest, once a page has loaded.
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled' }),
    ),
    provideAppMode('standalone'),
    providePlayersApp(),
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000',
    }),
  ],
};
