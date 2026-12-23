/**
 * Who is signed in (ADR-0055): each person's devices, as the sign-in
 * service keeps them, and when the app last said they were there.
 */
export interface StaffDevice {
  readonly id: string;
  /** When this device signed in. */
  readonly since: string;
  /** When it last renewed its sign-in: about when it was last used. */
  readonly last: string | null;
  /** `Chrome 131 · Android`. */
  readonly device: string;
  /** The device asking. */
  readonly mine: boolean;
}

export interface StaffSignIn {
  readonly staffId: string;
  /** When the app last said this person was there. */
  readonly seenAt: string | null;
  readonly seenDevice: string | null;
  readonly lastSignIn: string | null;
  /** Still on the one-time password they were given. */
  readonly oneTimePassword: boolean;
  /** The last password chosen or reset, as the log has it. */
  readonly passwordAt: string | null;
  readonly passwordHow: 'chosen' | 'reset' | null;
  readonly devices: readonly StaffDevice[];
}

/** How often an open app says its person is there. */
export const HERE_EVERY_MS = 2 * 60_000;

/** Seen in the last five minutes: on now. */
export const ON_NOW_MS = 5 * 60_000;

export function isOnNow(seenAt: string | null, now: Date): boolean {
  return seenAt !== null && now.getTime() - Date.parse(seenAt) <= ON_NOW_MS;
}

/** A device not used for a month: worth signing out. */
export const QUIET_DAYS = 30;

export function isQuiet(device: StaffDevice, now: Date): boolean {
  const at = device.last ?? device.since;
  return now.getTime() - Date.parse(at) > QUIET_DAYS * 864e5;
}

/** A one-time password a week old: worth giving a new one, in person. */
export const ONE_TIME_DAYS = 7;

export function oneTimeTooOld(s: StaffSignIn, now: Date): boolean {
  return (
    s.oneTimePassword &&
    s.passwordAt !== null &&
    now.getTime() - Date.parse(s.passwordAt) > ONE_TIME_DAYS * 864e5
  );
}

/** On now first, then by when they were last seen. */
export function byLastSeen(a: StaffSignIn, b: StaffSignIn): number {
  return (
    (b.seenAt ? Date.parse(b.seenAt) : 0) -
    (a.seenAt ? Date.parse(a.seenAt) : 0)
  );
}
