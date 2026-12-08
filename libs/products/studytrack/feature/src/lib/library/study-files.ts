import { DOCUMENT, inject, Injectable, signal } from '@angular/core';

const DB = 'studytrack-files';
const STORE = 'pdfs';
/** A bigger file is refused: a book is rarely over 300 MB. */
export const MAX_PDF_BYTES = 500 * 1024 * 1024;

/** A PDF kept on this device for one material. */
export interface StoredPdf {
  readonly id: string;
  readonly name: string;
  readonly size: number;
  readonly added: number;
  readonly blob: Blob;
}

/** How a file was taken, or why not. */
export type PutResult = 'saved' | 'not-pdf' | 'too-big' | 'no-storage';

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/** Whether a file starts like a PDF: `%PDF-`, whatever its name says. */
export async function looksLikePdf(file: Blob): Promise<boolean> {
  const head = new Uint8Array(await file.slice(0, 5).arrayBuffer());
  return String.fromCharCode(...head) === '%PDF-';
}

/**
 * The learner's PDFs, on this device only (ADR-0036): IndexedDB, one blob
 * per material id, never synced and never sent anywhere. `ids` says which
 * materials have one here; `used` is what they take up.
 */
@Injectable({ providedIn: 'root' })
export class StudyFiles {
  private readonly view = inject(DOCUMENT).defaultView;
  private db: Promise<IDBDatabase> | null = null;

  /** Materials with a PDF on this device. */
  readonly ids = signal<ReadonlySet<string>>(new Set());
  /** Bytes the PDFs take up here. */
  readonly used = signal(0);
  /** The browser said it will keep the PDFs when space runs low. */
  readonly persisted = signal(false);
  /** False until the list has been read once. */
  readonly ready = signal(false);

  constructor() {
    void this.refresh();
  }

  private open(): Promise<IDBDatabase> {
    const idb = this.view?.indexedDB;
    if (!idb) return Promise.reject(new Error('No IndexedDB'));
    this.db ??= new Promise((resolve, reject) => {
      const req = idb.open(DB, 1);
      req.onupgradeneeded = () => {
        req.result.createObjectStore(STORE, { keyPath: 'id' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => {
        this.db = null;
        reject(req.error);
      };
    });
    return this.db;
  }

  private async store(mode: IDBTransactionMode): Promise<IDBObjectStore> {
    const db = await this.open();
    return db.transaction(STORE, mode).objectStore(STORE);
  }

  /** Reads which PDFs are here and how much they take. */
  async refresh(): Promise<void> {
    try {
      const all = (await request(
        (await this.store('readonly')).getAll(),
      )) as StoredPdf[];
      this.ids.set(new Set(all.map((p) => p.id)));
      this.used.set(all.reduce((sum, p) => sum + p.size, 0));
      const storage = this.view?.navigator.storage;
      if (storage?.persisted) this.persisted.set(await storage.persisted());
    } catch {
      this.ids.set(new Set());
      this.used.set(0);
    } finally {
      this.ready.set(true);
    }
  }

  async get(id: string): Promise<StoredPdf | null> {
    try {
      return (
        ((await request((await this.store('readonly')).get(id))) as
          StoredPdf | undefined) ?? null
      );
    } catch {
      return null;
    }
  }

  /** Keeps `file` as the PDF of material `id`, replacing any before. */
  async put(id: string, file: File): Promise<PutResult> {
    if (file.size > MAX_PDF_BYTES) return 'too-big';
    if (!(await looksLikePdf(file))) return 'not-pdf';
    const pdf: StoredPdf = {
      id,
      name: file.name.slice(0, 200),
      size: file.size,
      added: Date.now(),
      blob: file,
    };
    try {
      await request((await this.store('readwrite')).put(pdf));
    } catch {
      return 'no-storage';
    }
    // Books shouldn't be evicted when the device runs short of space.
    const storage = this.view?.navigator.storage;
    if (storage?.persist) {
      this.persisted.set(await storage.persist().catch(() => false));
    }
    await this.refresh();
    return 'saved';
  }

  async remove(id: string): Promise<void> {
    if (!this.ids().has(id)) return;
    try {
      await request((await this.store('readwrite')).delete(id));
    } finally {
      await this.refresh();
    }
  }
}
