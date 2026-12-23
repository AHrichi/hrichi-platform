import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  decimalText,
  type Batch,
  batchesOf,
  isDate,
  levelAt,
  MOVEMENT_KINDS,
  type Movement,
  type MovementKind,
  type MovementDraft,
  movementFromDraft,
  type MovementProblem,
  movementProblems,
  overdraws,
  parkDay,
  reelLeft,
  searchLibrary,
  totalOf,
} from '@ah/products/gabes/domain';
import { AhButton } from '@ah/ui';
import { BuildI18n } from '../build-i18n';
import { BuildStore } from '../build-store';
import { MaterialPic } from '../library/material-pic';
import { PageLead } from '../help/page-lead';

const EMPTY_MOVE: MovementDraft = {
  itemId: '',
  kind: 'received',
  quantity: '',
  storeId: '',
  toStoreId: '',
  elementId: '',
  batchId: '',
  note: '',
};

interface BatchDraft {
  readonly code: string;
  readonly supplier: string;
  readonly receivedOn: string;
  readonly certificate: string;
  readonly startLengthM: string;
}

/** Stock (ADR-0037): levels per store, what to buy, and every movement. */
@Component({
  selector: 'ga-stock-screen',
  imports: [PageLead, AhButton, MaterialPic, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './stock-screen.html',
  styleUrls: ['../build.scss', './stock-screen.scss'],
})
export class StockScreen {
  protected readonly i18n = inject(BuildI18n);
  protected readonly store = inject(BuildStore);
  protected readonly kinds = MOVEMENT_KINDS;

  protected readonly move = signal<MovementDraft | null>(null);
  protected readonly problems = signal<readonly MovementProblem[]>([]);
  protected readonly message = signal('');
  protected readonly storeName = signal('');
  protected readonly batch = signal<BatchDraft | null>(null);
  protected readonly batchProblem = signal(false);
  protected readonly itemQuery = signal('');
  protected readonly levelQuery = signal('');

  /** A sign for each kind of movement, the same in every language. */
  protected readonly kindMark: Readonly<Record<MovementKind, string>> = {
    received: '+',
    issued: '−',
    returned: '↩',
    moved: '⇄',
    scrapped: '✕',
    counted: '=',
  };

  /** Items to pick from: the search, else the ones in stock first. */
  protected readonly pickable = computed(() => {
    const q = this.itemQuery().trim();
    const live = this.liveItems();
    const found = q ? searchLibrary(live, q) : live;
    const levels = this.store.levels();
    return [...found]
      .sort(
        (a, b) =>
          Number(totalOf(levels, b.id) !== 0) -
          Number(totalOf(levels, a.id) !== 0),
      )
      .slice(0, q ? 24 : 12);
  });

  protected readonly shownLevels = computed(() => {
    const q = this.levelQuery().trim();
    const rows = this.stocked().map((r) => ({
      ...r,
      low: r.item.minStock !== null && r.total < r.item.minStock,
    }));
    if (!q) return rows;
    const ids = new Set(
      searchLibrary(
        rows.map((r) => r.item),
        q,
      ).map((i) => i.id),
    );
    return rows.filter((r) => ids.has(r.item.id));
  });

  protected readonly todayCount = computed(() => {
    const today = parkDay(new Date());
    return this.store
      .state()
      .movements.filter((m) => parkDay(new Date(m.at)) === today).length;
  });

  /** The last movements, day by day. */
  protected readonly historyByDay = computed(() => {
    const groups: { day: string; moves: Movement[] }[] = [];
    for (const m of this.history()) {
      const day = parkDay(new Date(m.at));
      const last = groups[groups.length - 1];
      if (last?.day === day) last.moves.push(m);
      else groups.push({ day, moves: [m] });
    }
    return groups;
  });

  protected readonly liveItems = computed(() =>
    this.store.items().filter((i) => !i.archived),
  );
  protected readonly stocked = computed(() =>
    this.liveItems()
      .map((item) => ({ item, total: totalOf(this.store.levels(), item.id) }))
      .filter(
        (r) =>
          r.total !== 0 || (this.store.levels().get(r.item.id)?.size ?? 0) > 0,
      ),
  );
  protected readonly item = computed(() => {
    const m = this.move();
    return m ? this.store.state().items.get(m.itemId) : undefined;
  });
  protected readonly batches = computed(() => {
    const m = this.move();
    return m ? batchesOf(this.store.state().batches.values(), m.itemId) : [];
  });
  protected readonly warnOverdraw = computed(() => {
    const m = this.move();
    return m ? overdraws(m, this.store.levels()) : false;
  });
  protected readonly history = computed(() =>
    [...this.store.state().movements].reverse().slice(0, 30),
  );

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected total(itemId: string): number {
    return totalOf(this.store.levels(), itemId);
  }

  protected at(storeId: string, itemId: string): number {
    return levelAt(this.store.levels(), itemId, storeId);
  }

  protected name(itemId: string): string {
    const item = this.store.state().items.get(itemId);
    return item ? this.i18n.local(item.name) : itemId;
  }

  protected storeLabel(id: string | null): string {
    return (id && this.store.state().stores.get(id)?.name) || '';
  }

  protected elementLabel(id: string | null): string {
    return (id && this.store.state().elements.get(id)?.code) || '';
  }

  protected left(b: Batch): number | null {
    return reelLeft(b, this.store.state().movements);
  }

  protected startMove(itemId = ''): void {
    const first = this.store.stores()[0]?.id ?? '';
    this.move.set({ ...EMPTY_MOVE, itemId, storeId: first });
    this.itemQuery.set('');
    this.problems.set([]);
    this.message.set('');
  }

  protected patch(change: Partial<MovementDraft>): void {
    this.move.update((m) => (m ? { ...m, ...change } : m));
  }

  protected async saveMove(event: Event): Promise<void> {
    event.preventDefault();
    const m = this.move();
    if (!m) return;
    const problems = movementProblems(m, this.item());
    this.problems.set(problems);
    if (problems.length > 0) return;
    await this.store.record(
      'movement.recorded',
      movementFromDraft(m, crypto.randomUUID(), new Date().toISOString()),
    );
    this.move.set(null);
    this.message.set(this.i18n.t().common.saved);
  }

  /** To the box where a store is named, at the foot of the page. */
  protected toStores(): void {
    const box = document.getElementById('st-new');
    box?.scrollIntoView?.({ block: 'center' });
    box?.focus({ preventScroll: true });
  }

  protected async addStore(event: Event): Promise<void> {
    event.preventDefault();
    const name = this.storeName().trim();
    if (!name) return;
    await this.store.record('store.saved', {
      id: crypto.randomUUID(),
      name,
      archived: false,
    });
    this.storeName.set('');
  }

  protected startBatch(): void {
    this.batch.set({
      code: '',
      supplier: '',
      receivedOn: parkDay(new Date()),
      certificate: '',
      startLengthM: '',
    });
    this.batchProblem.set(false);
  }

  protected patchBatch(change: Partial<BatchDraft>): void {
    this.batch.update((b) => (b ? { ...b, ...change } : b));
  }

  protected async saveBatch(event: Event): Promise<void> {
    event.preventDefault();
    const b = this.batch();
    const m = this.move();
    if (!b || !m) return;
    const length = b.startLengthM.trim()
      ? Number(decimalText(b.startLengthM))
      : null;
    if (
      !m.itemId ||
      !b.code.trim() ||
      !isDate(b.receivedOn) ||
      (length !== null && !(length > 0))
    ) {
      this.batchProblem.set(true);
      return;
    }
    const id = crypto.randomUUID();
    await this.store.record('batch.saved', {
      id,
      itemId: m.itemId,
      code: b.code.trim(),
      supplier: b.supplier.trim(),
      receivedOn: b.receivedOn,
      certificate: b.certificate.trim(),
      certificatePhotoIds: [],
      startLengthM: length,
      note: '',
    });
    this.batch.set(null);
    this.patch({
      batchId: id,
      quantity:
        length !== null && m.kind === 'received' ? String(length) : m.quantity,
    });
  }
}
