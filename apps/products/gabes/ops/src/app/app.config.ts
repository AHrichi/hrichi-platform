import {
  ApplicationConfig,
  ErrorHandler,
  isDevMode,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
} from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';
import { provideAppMode } from '@ah/platform/app-mode';
import {
  GABES_FOCUS,
  GABES_SUPABASE,
  GabesErrorHandler,
} from '@ah/products/gabes/feature';
import { environment } from '../environments/environment';
import { appRoutes } from './app.routes';

/**
 * The park team's app. The service worker keeps the app itself on the
 * phone, so it opens with no signal. The environment decides the server:
 * none (the demo park), the local stack, or the venue's project. Errors,
 * Angular's and the page's, are cleaned and reported to that project.
 */
export const appConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    provideBrowserGlobalErrorListeners(),
    { provide: ErrorHandler, useClass: GabesErrorHandler },
    provideRouter(appRoutes),
    provideAppMode('standalone'),
    { provide: GABES_SUPABASE, useValue: environment.supabase },
    { provide: GABES_FOCUS, useValue: environment.focus },
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000',
    }),
  ],
};
