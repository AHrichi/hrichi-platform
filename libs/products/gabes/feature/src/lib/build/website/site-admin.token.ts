import { inject, InjectionToken } from '@angular/core';
import {
  DemoSiteAdmin,
  type SiteAdminRemote,
  SupabaseSiteAdmin,
} from '@ah/products/gabes/data-access';
import { ParkClient } from '../../park/park-client';
import { PARK_REMOTE } from '../../park/park-remote.token';

/**
 * The public website from the team's side (ADR-0041): the Supabase
 * project when the build names one, the demo park's otherwise. The demo's
 * movie nights are its park's, as in the real database (one table).
 */
export const SITE_ADMIN = new InjectionToken<SiteAdminRemote>('SITE_ADMIN', {
  providedIn: 'root',
  factory: () => {
    const client = inject(ParkClient);
    const park = client.enabled ? null : inject(PARK_REMOTE);
    return client.enabled
      ? new SupabaseSiteAdmin(() => client.get())
      : new DemoSiteAdmin(new Date(), async () =>
          park ? (await park.screenings()).screenings : [],
        );
  },
});
