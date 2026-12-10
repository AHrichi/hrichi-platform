import { inject, InjectionToken } from '@angular/core';
import {
  DemoParkRemote,
  ParkDatabase,
  type ParkRemote,
  SupabaseParkRemote,
} from '@ah/products/gabes/data-access';
import { ParkClient } from './park-client';

/**
 * The server the screens talk to: the Supabase project when the build
 * names one, the made-up park otherwise (ADR-0035, demo first). Screens
 * never know which one they hold.
 */
export const PARK_REMOTE = new InjectionToken<ParkRemote>('PARK_REMOTE', {
  providedIn: 'root',
  factory: () => {
    const client = inject(ParkClient);
    return client.enabled
      ? new SupabaseParkRemote(() => client.get())
      : new DemoParkRemote();
  },
});

/** The phone's own database, where events wait until they're sent. */
export const PARK_DATABASE = new InjectionToken<ParkDatabase>('PARK_DATABASE', {
  providedIn: 'root',
  factory: () => new ParkDatabase(),
});
