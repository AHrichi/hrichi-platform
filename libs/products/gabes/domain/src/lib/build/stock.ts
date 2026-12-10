import type {
  Batch,
  CourseElement,
  LibraryItem,
  Movement,
  MovementKind,
} from './models';

/** Levels never show float noise: 3 decimals is a millimetre on a reel. */
function round(n: number): number {
  return Math.round(n * 1000) / 1000;
}

/** How much of each item each store holds: item id → store id → quantity. */
export type Levels = ReadonlyMap<string, ReadonlyMap<string, number>>;

/**
 * Stock from its movements, applied oldest first. `counted` sets the level
 * at its store to what was counted; the others add or take away. Levels can
 * go below zero when the records are behind the real shelf: the screen says
 * so rather than hiding it.
 */
export function stockLevels(movements: readonly Movement[]): Levels {
  const levels = new Map<string, Map<string, number>>();
  const add = (itemId: string, storeId: string, change: number) => {
    const byStore = levels.get(itemId) ?? new Map<string, number>();
    byStore.set(storeId, round((byStore.get(storeId) ?? 0) + change));
    levels.set(itemId, byStore);
  };
  const ordered = [...movements].sort(
    (a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id),
  );
  for (const m of ordered) {
    switch (m.kind) {
      case 'received':
      case 'returned':
        add(m.itemId, m.storeId, m.quantity);
        break;
      case 'issued':
      case 'scrapped':
        add(m.itemId, m.storeId, -m.quantity);
        break;
      case 'moved':
        add(m.itemId, m.storeId, -m.quantity);
        if (m.toStoreId) add(m.itemId, m.toStoreId, m.quantity);
        break;
      case 'counted': {
        const now = levels.get(m.itemId)?.get(m.storeId) ?? 0;
        add(m.itemId, m.storeId, m.quantity - now);
        break;
      }
    }
  }
  return levels;
}

/** An item's total over every store. */
export function totalOf(levels: Levels, itemId: string): number {
  let sum = 0;
  for (const q of levels.get(itemId)?.values() ?? []) sum += q;
  return round(sum);
}

export function levelAt(
  levels: Levels,
  itemId: string,
  storeId: string,
): number {
  return levels.get(itemId)?.get(storeId) ?? 0;
}

/** An item below the owner's minimum, and how many to get back to it. */
export interface ShoppingLine {
  readonly item: LibraryItem;
  readonly have: number;
  readonly short: number;
}

export function shoppingList(
  items: Iterable<LibraryItem>,
  levels: Levels,
): ShoppingLine[] {
  const lines: ShoppingLine[] = [];
  for (const item of items) {
    if (item.archived || item.minStock === null) continue;
    const have = totalOf(levels, item.id);
    if (have < item.minStock) {
      lines.push({ item, have, short: round(item.minStock - have) });
    }
  }
  return lines;
}

/** What is left on a reel: its length, less what was cut, plus returns. */
export function reelLeft(
  batch: Batch,
  movements: readonly Movement[],
): number | null {
  if (batch.startLengthM === null) return null;
  let left = batch.startLengthM;
  for (const m of movements) {
    if (m.batchId !== batch.id) continue;
    if (m.kind === 'issued' || m.kind === 'scrapped') left -= m.quantity;
    if (m.kind === 'returned') left += m.quantity;
  }
  return round(left);
}

/** Used on an element: issued to it, less what came back from it. */
export function usedOn(
  movements: readonly Movement[],
  elementId: string,
): ReadonlyMap<string, number> {
  const used = new Map<string, number>();
  for (const m of movements) {
    if (m.elementId !== elementId) continue;
    const sign = m.kind === 'issued' ? 1 : m.kind === 'returned' ? -1 : 0;
    if (sign === 0) continue;
    used.set(m.itemId, round((used.get(m.itemId) ?? 0) + sign * m.quantity));
  }
  return used;
}

/** One line of an element's bill of materials: planned against used. */
export interface BillLine {
  readonly itemId: string;
  readonly planned: number;
  readonly used: number;
  /** Still to fit; negative when more went in than planned. */
  readonly toGo: number;
}

export function billOfMaterials(
  element: CourseElement,
  movements: readonly Movement[],
): BillLine[] {
  const used = usedOn(movements, element.id);
  const ids = new Set([...element.plan.map((p) => p.itemId), ...used.keys()]);
  return [...ids].map((itemId) => {
    const planned = element.plan
      .filter((p) => p.itemId === itemId)
      .reduce((s, p) => s + p.quantity, 0);
    const u = used.get(itemId) ?? 0;
    return {
      itemId,
      planned: round(planned),
      used: u,
      toGo: round(planned - u),
    };
  });
}

/** Batches of an item, newest delivery first. */
export function batchesOf(batches: Iterable<Batch>, itemId: string): Batch[] {
  return [...batches]
    .filter((b) => b.itemId === itemId)
    .sort((a, b) => b.receivedOn.localeCompare(a.receivedOn));
}

/** The movement form, as typed. */
export interface MovementDraft {
  readonly itemId: string;
  readonly kind: MovementKind;
  readonly quantity: string;
  readonly storeId: string;
  readonly toStoreId: string;
  readonly elementId: string;
  readonly batchId: string;
  readonly note: string;
}

export type MovementProblem =
  | 'missing-item'
  | 'bad-quantity'
  | 'missing-store'
  | 'missing-destination'
  | 'same-store'
  | 'missing-element'
  | 'missing-batch';

/** What's wrong with a movement; an empty list means it can be saved. */
export function movementProblems(
  d: MovementDraft,
  item: LibraryItem | undefined,
): MovementProblem[] {
  const problems: MovementProblem[] = [];
  if (!item) problems.push('missing-item');
  const q = Number(d.quantity.trim().replace(',', '.'));
  const zeroAllowed = d.kind === 'counted';
  if (
    d.quantity.trim() === '' ||
    !Number.isFinite(q) ||
    q < 0 ||
    (!zeroAllowed && q === 0)
  ) {
    problems.push('bad-quantity');
  }
  if (!d.storeId) problems.push('missing-store');
  if (d.kind === 'moved') {
    if (!d.toStoreId) problems.push('missing-destination');
    else if (d.toStoreId === d.storeId) problems.push('same-store');
  }
  if (d.kind === 'issued' && !d.elementId) problems.push('missing-element');
  // Cable comes off a reel; a received batch-tracked item names its batch.
  if (
    item &&
    (item.isReel || item.tracksBatches) &&
    (d.kind === 'received' || (item.isReel && d.kind === 'issued')) &&
    !d.batchId
  ) {
    problems.push('missing-batch');
  }
  return problems;
}

export function movementFromDraft(
  d: MovementDraft,
  id: string,
  at: string,
  photoIds: readonly string[] = [],
): Movement {
  return {
    id,
    itemId: d.itemId,
    kind: d.kind,
    quantity: round(Number(d.quantity.trim().replace(',', '.'))),
    storeId: d.storeId,
    toStoreId: d.kind === 'moved' ? d.toStoreId || null : null,
    elementId:
      d.kind === 'issued' || d.kind === 'returned' ? d.elementId || null : null,
    batchId: d.batchId || null,
    at,
    note: d.note.trim(),
    photoIds,
  };
}

/**
 * Issuing more than the store holds is allowed (the shelf may be ahead of
 * the records) but worth a warning before saving.
 */
export function overdraws(d: MovementDraft, levels: Levels): boolean {
  if (d.kind !== 'issued' && d.kind !== 'scrapped' && d.kind !== 'moved') {
    return false;
  }
  const q = Number(d.quantity.trim().replace(',', '.'));
  return Number.isFinite(q) && q > levelAt(levels, d.itemId, d.storeId);
}
