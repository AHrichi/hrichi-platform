import { InjectionToken } from '@angular/core';
import {
  DemoParkRemote,
  type ParkRemote,
} from '@ah/products/gabes/data-access';

/**
 * The server the screens talk to. Until a Supabase project exists, every
 * build gets the made-up park (ADR-0034, demo first); the Supabase adapter
 * replaces this provider when it lands.
 */
export const PARK_REMOTE = new InjectionToken<ParkRemote>('PARK_REMOTE', {
  providedIn: 'root',
  factory: () => new DemoParkRemote(),
});
