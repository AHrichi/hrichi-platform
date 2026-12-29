import {
  ApplicationConfig,
  isDevMode,
  provideZonelessChangeDetection,
} from '@angular/core';
import { provideRouter, withInMemoryScrolling } from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';
import { provideAppMode } from '@ah/platform/app-mode';
import { provideTeamApp } from '@ah/products/lasertag/feature/team';
import { appRoutes } from './app.routes';

/**
 * BARQ for the venue's team, at its own address (ADR-0072). The service
 * worker keeps the app itself on the device, so the arena's drawing and the
 * guides open with no connection.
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
    provideTeamApp(),
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000',
    }),
  ],
};
