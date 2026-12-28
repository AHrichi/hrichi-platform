import type { Signal } from '@angular/core';
import { kept } from './kept';

export type Prices<Id extends string> = Readonly<Partial<Record<Id, number>>>;

/**
 * Prices someone typed, in dinars, kept on this device only: what the
 * venue pays is nobody else's business. An empty field forgets its price.
 */
export function keptPrices<Id extends string>(
  key: string,
  ids: readonly Id[],
): { readonly prices: Signal<Prices<Id>>; set(id: Id, typed: string): void } {
  const store = kept<Prices<Id>>(key, (stored) => {
    const from = (stored ?? {}) as Record<string, unknown>;
    const prices: Partial<Record<Id, number>> = {};
    for (const id of ids) {
      const price = from[id];
      if (typeof price === 'number' && Number.isFinite(price) && price >= 0) {
        prices[id] = price;
      }
    }
    return prices;
  });
  return {
    prices: store.value.asReadonly(),
    set(id, typed) {
      const price = Number(typed.trim().replace(',', '.'));
      const next: Partial<Record<Id, number>> = { ...store.value() };
      if (typed.trim() === '' || !Number.isFinite(price) || price < 0) {
        delete next[id];
      } else {
        next[id] = price;
      }
      store.save(next);
    },
  };
}
