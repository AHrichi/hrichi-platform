import { inject } from '@angular/core';
import { type CanActivateFn, type CanMatchFn, Router } from '@angular/router';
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

/** For a screen open to any of these permissions. */
export function allowedToAny(...permissions: AppPermission[]): CanActivateFn {
  return async () => {
    const session = inject(ParkSession);
    const router = inject(Router);
    await session.start();
    return permissions.some((p) => session.can(p)) || router.parseUrl('/');
  };
}

/** May build: the owner (`build.manage`) or the crew (`build.record`). */
export function canBuild(session: ParkSession): boolean {
  return session.can('build.manage') || session.can('build.record');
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
 * The work pages, for whoever may build (the owner or the crew). Anyone
 * else signed in sees a page saying to ask the owner.
 */
export const mayWork: CanActivateFn = async () => {
  const session = inject(ParkSession);
  const router = inject(Router);
  await session.start();
  return canBuild(session) || router.parseUrl('/no-access');
};

/**
 * Someone with work here, in this version (focus `build`): their own pages
 * (the password, the tour) open in the app's frame too, beside the menu.
 */
export const hasWork: CanMatchFn = async () => {
  const session = inject(ParkSession);
  if (inject(GABES_FOCUS) !== 'build') return false;
  await session.start();
  return session.status() === 'ready' && canBuild(session);
};
