import { inject } from '@angular/core';
import type { CanMatchFn, Routes } from '@angular/router';
import { SignInScreen } from './account/sign-in-screen';
import { GABES_FOCUS } from './park/focus';
import { choosingPassword, mayWork, signedIn, signedOut } from './park/guards';
import { GabesShell } from './shell/gabes-shell';

/** The park's screens, only while the app is for running the park. */
const parkOpen: CanMatchFn = () => inject(GABES_FOCUS) === 'park';

/**
 * The team app (ADR-0039). Sign-in is in the first bundle; everything else
 * loads on the way, and the service worker prefetches it all, so the app
 * opens with no signal once installed. Every page needs someone signed in;
 * the pages are in their areas (`build/app-areas.ts`), and each one's
 * permission is checked on the page's route and again by the database.
 */
export const GABES_ROUTES: Routes = [
  {
    path: '',
    component: GabesShell,
    children: [
      { path: 'sign-in', component: SignInScreen, canActivate: [signedOut] },
      {
        path: 'password',
        canActivate: [choosingPassword],
        loadComponent: () =>
          import('./account/password-screen').then((m) => m.PasswordScreen),
      },
      {
        // Switched off in this version: only in park focus (the demo park).
        path: '',
        canMatch: [parkOpen],
        canActivate: [signedIn],
        loadChildren: () =>
          import('./park/park.routes').then((m) => m.PARK_SCREENS),
      },
      {
        path: '',
        canActivate: [signedIn],
        children: [
          {
            // Anyone signed in changes their own password (ADR-0055).
            path: 'account/password',
            data: { change: true },
            loadComponent: () =>
              import('./account/password-screen').then((m) => m.PasswordScreen),
          },
          {
            // The app tour (wizard): everyone.
            path: 'tour',
            loadComponent: () =>
              import('./wizard/tour-screen').then((m) => m.TourScreen),
          },
          {
            // Signed in, but given nothing to do yet.
            path: 'no-access',
            loadComponent: () =>
              import('./account/no-access-screen').then(
                (m) => m.NoAccessScreen,
              ),
          },
          {
            path: '',
            canActivate: [mayWork],
            loadChildren: () =>
              import('./build/build.routes').then((m) => m.BUILD_ROUTES),
          },
        ],
      },
      { path: '**', redirectTo: '' },
    ],
  },
];
