import type { Localized } from './models';

/** What a role may do; the database's `app_permission` enum, one for one. */
export type AppPermission =
  | 'checks.record'
  | 'checks.clear'
  | 'wind.record'
  | 'activities.manage'
  | 'staff.manage'
  | 'rota.manage'
  | 'equipment.manage'
  | 'inspections.manage'
  | 'incidents.manage'
  | 'qualifications.manage'
  | 'drills.record'
  | 'screenings.manage'
  | 'build.manage'
  | 'build.record';

export const ALL_PERMISSIONS: readonly AppPermission[] = [
  'checks.record',
  'checks.clear',
  'wind.record',
  'activities.manage',
  'staff.manage',
  'rota.manage',
  'equipment.manage',
  'inspections.manage',
  'incidents.manage',
  'qualifications.manage',
  'drills.record',
  'screenings.manage',
  'build.manage',
  'build.record',
];

export interface Role {
  readonly id: string;
  readonly name: Localized;
  /** The owner role: can't be deleted or stripped (review §3.1). */
  readonly locked: boolean;
}

/** The person signed in on this phone, and what they may do. */
export interface Me {
  readonly staffId: string;
  readonly fullName: string;
  readonly roleId: string;
  readonly permissions: readonly AppPermission[];
}

/** A staff member as the admin sees them. */
export interface StaffMember {
  readonly id: string;
  readonly fullName: string;
  readonly roleId: string;
  readonly active: boolean;
  /** What they type to sign in. */
  readonly signInName: string;
}

/** What the admin gets back after making an account or resetting it. */
export interface Credentials {
  readonly staffId: string;
  readonly signInName: string;
  /** Shown once, handed over in person; changed at first sign-in. */
  readonly temporaryPassword: string;
}

/**
 * Sign-in names, not emails (ADR-0035: no email). Supabase Auth needs an
 * email-shaped login, so a name maps to an address under a reserved
 * domain that can never receive mail (RFC 2606).
 */
export const SIGN_IN_DOMAIN = 'staff.gabes.invalid';

const NAME = /^[a-z0-9][a-z0-9._-]{1,30}$/;

/** A sign-in name in the form the app keeps: trimmed, lower case. */
export function normalizeSignInName(name: string): string {
  return name.trim().toLowerCase();
}

/** Letters, digits, dots, dashes and underscores; 2 to 31 characters. */
export function isSignInName(name: string): boolean {
  return NAME.test(normalizeSignInName(name));
}

/** The login Supabase Auth stores for a sign-in name. */
export function loginOf(name: string): string {
  const n = normalizeSignInName(name);
  return n.includes('@') ? n : `${n}@${SIGN_IN_DOMAIN}`;
}

/** The new password's rules: long enough to type on a phone, hard to guess. */
export const MIN_PASSWORD_LENGTH = 10;

export function isStrongEnough(password: string): boolean {
  return password.length >= MIN_PASSWORD_LENGTH && /\S/.test(password);
}
