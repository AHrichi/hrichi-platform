import type { Route } from '@angular/router';
import { TEAM_APP_ROUTES } from '@ah/products/lasertag/feature/team';

/**
 * The team's routes, in the first bundle: its frame and the day draw
 * without another round trip, and the rest still load on demand.
 */
export const appRoutes: Route[] = TEAM_APP_ROUTES;
