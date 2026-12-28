import type { KeyValueStore } from '@ah/products/lasertag/data-access';

/**
 * Whether this phone was asked to ring for the venue's news, and when the
 * server was last told so. Apart from `phone-news`, so that a phone that
 * never asked loads nothing of it.
 */
export interface PhoneFlag {
  /** Whose news: another player on this phone starts from nothing. */
  readonly playerId: string;
  readonly at: number;
}

const KEY = 'barq.phone-news.v1';

export function phoneFlag(storage: KeyValueStore): PhoneFlag | null {
  try {
    const flag = JSON.parse(storage.getItem(KEY) ?? 'null');
    return typeof flag?.playerId === 'string' && typeof flag.at === 'number'
      ? flag
      : null;
  } catch {
    return null;
  }
}

export function keepPhoneFlag(
  storage: KeyValueStore,
  flag: PhoneFlag | null,
): void {
  try {
    if (flag) storage.setItem(KEY, JSON.stringify(flag));
    else storage.removeItem(KEY);
  } catch {
    // Blocked storage: the server still knows this phone.
  }
}
