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
  | 'build.record'
  | 'site.manage'
  | 'bookings.manage'
  | 'tickets.scan'
  | 'camps.manage'
  | 'courses.manage'
  | 'team.locate';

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
  'site.manage',
  'bookings.manage',
  'tickets.scan',
  'camps.manage',
  'courses.manage',
  'team.locate',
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

/** The rules a new password is checked against while it is typed. */
export type PasswordCheck = 'length' | 'not-name' | 'not-simple';
export const PASSWORD_CHECKS: readonly PasswordCheck[] = [
  'length',
  'not-name',
  'not-simple',
];

/** Words people try first, in the park's three languages and on keyboards. */
const GUESSED = [
  'password',
  'motdepasse',
  'azerty',
  'qwerty',
  'gabes',
  'adventure',
  'admin',
  'welcome',
  'bienvenue',
  'tunisie',
  'tunisia',
];
const RUNS = [
  '01234567890',
  'abcdefghijklmnopqrstuvwxyz',
  'azertyuiop',
  'qwertyuiop',
];

function isRun(text: string): boolean {
  if (text.length < 4) return false;
  return RUNS.some(
    (r) => r.includes(text) || [...r].reverse().join('').includes(text),
  );
}

/**
 * Which rules a new password meets. `names` are the person's sign-in name
 * and full name: a password with them in it is the first one tried.
 */
export function passwordChecks(
  password: string,
  names: readonly string[] = [],
): Record<PasswordCheck, boolean> {
  const folded = password.toLowerCase();
  const letters = folded.replace(/[^\p{L}]/gu, '');
  const parts = names
    .flatMap((n) => n.toLowerCase().split(/[\s._-]+/))
    .filter((n) => n.length >= 3);
  return {
    length: isStrongEnough(password),
    'not-name': !parts.some((n) => folded.includes(n)),
    'not-simple':
      new Set(folded).size >= 4 &&
      !isRun(folded) &&
      !GUESSED.some((w) => letters.includes(w)),
  };
}

export function passwordAllowed(
  password: string,
  names: readonly string[] = [],
): boolean {
  return Object.values(passwordChecks(password, names)).every(Boolean);
}

/** What one role may do, as `role_permission` holds it. */
export interface RoleAccess {
  readonly roleId: string;
  readonly permissions: readonly AppPermission[];
}

/** How the team page groups the permissions, in the order of the work. */
export type PermissionGroup =
  'safety' | 'running' | 'records' | 'build' | 'website' | 'admin';

export const PERMISSION_GROUPS: readonly {
  readonly id: PermissionGroup;
  readonly permissions: readonly AppPermission[];
}[] = [
  {
    id: 'safety',
    permissions: [
      'checks.record',
      'checks.clear',
      'wind.record',
      'drills.record',
    ],
  },
  {
    id: 'running',
    permissions: [
      'activities.manage',
      'rota.manage',
      'screenings.manage',
      'tickets.scan',
      'camps.manage',
      'courses.manage',
    ],
  },
  {
    id: 'records',
    permissions: [
      'equipment.manage',
      'inspections.manage',
      'incidents.manage',
      'qualifications.manage',
    ],
  },
  { id: 'build', permissions: ['build.manage', 'build.record'] },
  { id: 'website', permissions: ['site.manage', 'bookings.manage'] },
  { id: 'admin', permissions: ['staff.manage', 'team.locate'] },
];

/** A role's id, as the database's check allows: `^[a-z][a-z0-9-]{1,30}$`. */
const ROLE_ID = /^[a-z][a-z0-9-]{1,30}$/;

export function isRoleId(id: string): boolean {
  return ROLE_ID.test(id);
}

/**
 * A new role's id from its name: the English (or French) name in lower
 * case, accents dropped, words joined by dashes, made unique against the
 * ids taken. A name in Arabic only gives `role`, `role-2`…
 */
export function roleIdFor(name: Localized, taken: readonly string[]): string {
  const source = name.en.trim() || name.fr.trim();
  const slug = source
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^[^a-z]+/, '')
    .replace(/-+$/, '')
    .slice(0, 24)
    .replace(/-+$/, '');
  const base = slug.length >= 2 ? slug : 'role';
  if (!taken.includes(base)) return base;
  let n = 2;
  while (taken.includes(`${base}-${n}`)) n++;
  return `${base}-${n}`;
}

/** What is missing from a role's name: each language needs one. */
export function roleNameProblems(
  name: Localized,
): readonly (keyof Localized)[] {
  return (['ar', 'fr', 'en'] as const).filter((l) => !name[l].trim());
}

/**
 * Whether a change would leave the locked role (the owner) with no active
 * member, as the database's guard refuses: deactivating the last one, or
 * moving them to another role.
 */
export function leavesNoOwner(
  staff: readonly StaffMember[],
  roles: readonly Role[],
  staffId: string,
  change: { readonly active?: boolean; readonly roleId?: string },
): boolean {
  const member = staff.find((s) => s.id === staffId);
  if (!member?.active) return false;
  if (!roles.find((r) => r.id === member.roleId)?.locked) return false;
  const leaves =
    change.active === false ||
    (change.roleId !== undefined && change.roleId !== member.roleId);
  if (!leaves) return false;
  return !staff.some(
    (s) => s.id !== staffId && s.active && s.roleId === member.roleId,
  );
}

/**
 * Whether the person signed in would lose `staff.manage`, and so this
 * page, by a change to their own role or to what their role may do. The
 * app asks before doing it; the owner's locked role never loses it.
 */
export function losesTeamAccess(
  me: Me,
  access: readonly RoleAccess[],
  change:
    | {
        readonly kind: 'role';
        readonly staffId: string;
        readonly roleId: string;
      }
    | {
        readonly kind: 'permission';
        readonly roleId: string;
        readonly permission: AppPermission;
        readonly granted: boolean;
      },
): boolean {
  if (change.kind === 'role') {
    if (change.staffId !== me.staffId || change.roleId === me.roleId) {
      return false;
    }
    const next = access.find((a) => a.roleId === change.roleId);
    return !next?.permissions.includes('staff.manage');
  }
  return (
    change.roleId === me.roleId &&
    change.permission === 'staff.manage' &&
    !change.granted
  );
}
