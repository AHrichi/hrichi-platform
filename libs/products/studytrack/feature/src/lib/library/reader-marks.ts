import { computed, DOCUMENT, inject, Injectable, signal } from '@angular/core';
import {
  type Bookmark,
  type BookMarks,
  type Highlight,
  type HighlightColor,
  MAX_NOTE,
  mergeRects,
  newId,
  NO_MARKS,
  normalizeMarks,
  type PdfRect,
  sortMarks,
} from '@ah/products/studytrack/domain';

const DB = 'studytrack-marks';
const STORE = 'marks';

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/**
 * The open book's highlights, notes and bookmarks (ADR-0036). Like the PDF
 * they belong to, they stay in this device's IndexedDB: they quote the
 * book, and the book never leaves the device.
 */
@Injectable({ providedIn: 'root' })
export class ReaderMarks {
  private readonly view = inject(DOCUMENT).defaultView;
  private db: Promise<IDBDatabase> | null = null;
  private bookId: string | null = null;
  private loads = 0;

  private readonly marks = signal<BookMarks>(NO_MARKS);
  readonly highlights = computed(() => this.marks().highlights);
  readonly bookmarks = computed(() => this.marks().bookmarks);
  readonly count = computed(
    () => this.marks().highlights.length + this.marks().bookmarks.length,
  );
  /** Highlights by page, for the pages to draw. */
  readonly byPage = computed(() => {
    const map = new Map<number, Highlight[]>();
    for (const h of this.marks().highlights) {
      const list = map.get(h.page) ?? [];
      list.push(h);
      map.set(h.page, list);
    }
    return map;
  });
  readonly bookmarked = computed(
    () => new Set(this.marks().bookmarks.map((b) => b.page)),
  );

  /** Loads a book's marks; the previous book's are put away. */
  async open(id: string): Promise<void> {
    const load = ++this.loads;
    this.bookId = id;
    this.marks.set(NO_MARKS);
    try {
      const raw = await request(
        (await this.store('readonly')).get(id) as IDBRequest<unknown>,
      );
      if (load === this.loads) {
        this.marks.set(
          normalizeMarks((raw as { marks?: unknown } | undefined)?.marks),
        );
      }
    } catch {
      // No storage: marks last as long as the page.
    }
  }

  highlight(
    page: number,
    color: HighlightColor,
    rects: readonly PdfRect[],
    text: string,
  ): Highlight | null {
    const merged = mergeRects(rects);
    if (!merged.length) return null;
    const h: Highlight = {
      id: newId(),
      page,
      color,
      rects: merged,
      text: text.replace(/\s+/g, ' ').trim().slice(0, 2000),
      note: '',
      at: Date.now(),
    };
    this.change((m) => ({
      ...m,
      highlights: sortMarks([...m.highlights, h]),
    }));
    return h;
  }

  updateHighlight(
    id: string,
    change: Partial<Pick<Highlight, 'color' | 'note'>>,
  ): void {
    this.change((m) => ({
      ...m,
      highlights: m.highlights.map((h) =>
        h.id === id
          ? {
              ...h,
              ...change,
              note: (change.note ?? h.note).slice(0, MAX_NOTE),
            }
          : h,
      ),
    }));
  }

  removeHighlight(id: string): void {
    this.change((m) => ({
      ...m,
      highlights: m.highlights.filter((h) => h.id !== id),
    }));
  }

  /** Bookmarks a page, or takes its bookmark away. */
  toggleBookmark(page: number, label = ''): boolean {
    const on = this.bookmarked().has(page);
    this.change((m) => ({
      ...m,
      bookmarks: on
        ? m.bookmarks.filter((b) => b.page !== page)
        : sortMarks<Bookmark>([
            ...m.bookmarks,
            { id: newId(), page, label: label.slice(0, 140), at: Date.now() },
          ]),
    }));
    return !on;
  }

  renameBookmark(id: string, label: string): void {
    this.change((m) => ({
      ...m,
      bookmarks: m.bookmarks.map((b) =>
        b.id === id ? { ...b, label: label.slice(0, 140) } : b,
      ),
    }));
  }

  /** Forgets a book's marks, on this device. */
  async clear(id: string): Promise<void> {
    if (id === this.bookId) this.marks.set(NO_MARKS);
    try {
      await request((await this.store('readwrite')).delete(id));
    } catch {
      // Nothing stored.
    }
  }

  private change(next: (marks: BookMarks) => BookMarks): void {
    const id = this.bookId;
    if (!id) return;
    const marks = next(this.marks());
    this.marks.set(marks);
    void this.store('readwrite')
      .then((store) => request(store.put({ id, marks })))
      .catch(() => undefined);
  }

  private connect(): Promise<IDBDatabase> {
    const idb = this.view?.indexedDB;
    if (!idb) return Promise.reject(new Error('No IndexedDB'));
    this.db ??= new Promise<IDBDatabase>((resolve, reject) => {
      const req = idb.open(DB, 1);
      req.onupgradeneeded = () => {
        req.result.createObjectStore(STORE, { keyPath: 'id' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    }).catch((error: unknown) => {
      this.db = null;
      throw error;
    });
    return this.db;
  }

  private async store(mode: IDBTransactionMode): Promise<IDBObjectStore> {
    const db = await this.connect();
    return db.transaction(STORE, mode).objectStore(STORE);
  }
}
