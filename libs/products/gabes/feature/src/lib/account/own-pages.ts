import type { Routes } from '@angular/router';

/**
 * Everyone's own pages, whatever their role. In the app's frame for whoever
 * has work here (`build.routes.ts`), so the menu stays beside them; on their
 * own for someone signed in with no role yet (`gabes.routes.ts`).
 */
export const OWN_PAGES: Routes = [
  {
    // Anyone signed in changes their own password (ADR-0055).
    path: 'account/password',
    data: { change: true },
    loadComponent: () =>
      import('./password-screen').then((m) => m.PasswordScreen),
  },
  {
    // The app tour (wizard).
    path: 'tour',
    loadComponent: () =>
      import('../wizard/tour-screen').then((m) => m.TourScreen),
  },
];
