import { inject } from '@angular/core';
import {
  type CanActivateChildFn,
  type CanActivateFn,
  Router,
} from '@angular/router';
import type { AppPermission } from '@ah/products/gabes/domain';
import { GABES_FOCUS } from './focus';
import { ParkSession } from './park-session';

// Each guard injects what it needs before its first `await`: `inject()`
// only works in the guard's synchronous start.

/** Someone the app knows is signed in; otherwise to sign-in or password. */
export const signedIn: CanActivateFn = async () => {
  const session = inject(ParkSession);
  const router = inject(Router);
  await session.start();
  switch (session.status()) {
    case 'ready':
      return true;
    case 'needs-password':
      return router.parseUrl('/password');
    default:
      return router.parseUrl('/sign-in');
  }
};

/**
 * Hides a screen from people without the permission. The database refuses
 * them anyway; this only spares them a screen they can't use.
 */
export function allowedTo(permission: AppPermission): CanActivateFn {
  return async () => {
    const session = inject(ParkSession);
    const router = inject(Router);
    await session.start();
    return session.can(permission) || router.parseUrl('/');
  };
}

/** The sign-in page, for people not signed in yet. */
export const signedOut: CanActivateFn = async () => {
  const session = inject(ParkSession);
  const router = inject(Router);
  await session.start();
  return session.status() === 'ready' ? router.parseUrl('/') : true;
};

/** The password page, only while a one-time password is in use. */
export const choosingPassword: CanActivateFn = async () => {
  const session = inject(ParkSession);
  const router = inject(Router);
  await session.start();
  return session.status() === 'needs-password' ? true : router.parseUrl('/');
};

/**
 * While the app is for building (`GABES_FOCUS`), whoever may build sees only
 * `/build`: every other screen sends them there. Others keep the park's.
 */
export const buildFocus: CanActivateChildFn = async (_route, state) => {
  const focus = inject(GABES_FOCUS);
  const session = inject(ParkSession);
  const router = inject(Router);
  if (focus !== 'build' || state.url.startsWith('/build')) return true;
  await session.start();
  return session.can('build.manage') ? router.parseUrl('/build') : true;
};
