import type { Route } from '@angular/router';
import { LASERTAG_ROUTES } from '@ah/products/lasertag/feature';

/**
 * BARQ's routes, in the first bundle: the welcome, badge and claim screens
 * draw without another round trip, and the rest still load on demand.
 */
export const appRoutes: Route[] = LASERTAG_ROUTES;
