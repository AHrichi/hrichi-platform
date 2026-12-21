import { inject, InjectionToken } from '@angular/core';
import {
  DemoSiteAdmin,
  type SiteAdminRemote,
  SupabaseSiteAdmin,
} from '@ah/products/gabes/data-access';
import { ParkClient } from '../../park/park-client';

/**
 * The public website from the team's side (ADR-0041): the Supabase
 * project when the build names one, the demo park's otherwise.
 */
export const SITE_ADMIN = new InjectionToken<SiteAdminRemote>('SITE_ADMIN', {
  providedIn: 'root',
  factory: () => {
    const client = inject(ParkClient);
    return client.enabled
      ? new SupabaseSiteAdmin(() => client.get())
      : new DemoSiteAdmin();
  },
});
