import { Routes } from '@angular/router';

/** Exposed as `./routes`; the shell mounts these under /apps/code-route. */
export const remoteRoutes: Routes = [
  {
    path: '',
    loadChildren: () =>
      import('@ah/products/code-route/feature').then(
        (m) => m.CODE_ROUTE_ROUTES,
      ),
  },
];
