import { inject, InjectionToken } from '@angular/core';
import { addressIn, type AppSide } from '@ah/products/lasertag/domain';
import type { AppTour } from '../tours/app-tour';
import type { DemoRole } from './barq-session';

/**
 * What differs between BARQ's two apps (ADR-0072): the players' and the
 * team's. They share this library, the service and the accounts; each has
 * its own address, icon, session and side of the demo.
 */
export interface BarqApp {
  readonly side: AppSide;
  /** The demo's side that this app shows; the other app shows the other. */
  readonly demo: DemoRole;
  /** Where someone lands once they have signed up or in. */
  readonly home: string;
  /**
   * The pages that send people to sign up and get them back. Nothing else
   * counts, so a made-up link can't send anyone elsewhere.
   */
  readonly asks: (path: string) => boolean;
  /** Its guided tour, loaded the first time someone asks for it. */
  readonly tour: () => Promise<AppTour>;
}

export const BARQ_APP = new InjectionToken<BarqApp>('BARQ app');

/** The address of a page in one of the two apps, from where we are. */
export const ADDRESS_IN = new InjectionToken<
  (side: AppSide, path: string) => string
>('BARQ addresses', {
  providedIn: 'root',
  factory: () => (side, path) =>
    addressIn(side, path, globalThis.location?.hostname ?? ''),
});

/** The link that opens a side of the demo, in the app that shows it. */
export const DEMO_ADDRESS = new InjectionToken<(as: DemoRole) => string>(
  'BARQ demo addresses',
  {
    providedIn: 'root',
    factory: () => {
      const address = inject(ADDRESS_IN);
      return (as) =>
        address(as === 'player' ? 'players' : 'team', `/demo?as=${as}`);
    },
  },
);

/** Leaves for another address, in place of this page; tests only listen. */
export const LEAVE_FOR = new InjectionToken<(address: string) => void>(
  'BARQ way out',
  {
    providedIn: 'root',
    factory: () => (address) => globalThis.location?.replace(address),
  },
);

/** Where to go once signed in: back to the page that asked, or home. */
export function nextPage(app: BarqApp, wanted: string | null): string {
  return wanted && app.asks(wanted) ? wanted : app.home;
}
