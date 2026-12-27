import { signal, type WritableSignal } from '@angular/core';

/**
 * A value kept on this device only (prices, a guide's step, range results).
 * `read` turns whatever was stored into a sound value; a browser that
 * blocks storage just forgets it at the next visit.
 */
export function kept<T>(
  key: string,
  read: (stored: unknown) => T,
): { readonly value: WritableSignal<T>; save(next: T): void } {
  const full = `barq.team.${key}.v1`;
  let stored: unknown = null;
  try {
    stored = JSON.parse(globalThis.localStorage?.getItem(full) ?? 'null');
  } catch {
    // Blocked or damaged: start from nothing.
  }
  const value = signal(read(stored));
  return {
    value,
    save(next: T): void {
      value.set(next);
      try {
        globalThis.localStorage?.setItem(full, JSON.stringify(next));
      } catch {
        // Kept for this visit only.
      }
    },
  };
}

/** Copies a text; false where the browser refuses. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await globalThis.navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
