import { DOCUMENT, inject, Injectable } from '@angular/core';
import { looksLikePdf } from '../library/study-files';
import { StudyStore } from '../state/study-store';

const DB = 'studytrack-job-files';
const STORE = 'cvs';
/** A CV is rarely over 1 MB. */
export const MAX_CV_BYTES = 10 * 1024 * 1024;
/** How long a CV outlives its application, in case that comes back. */
const KEEP_MS = 30 * 86_400_000;
const PDF = 'application/pdf';
const DOCX =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

/** The CV sent with one application, kept on this device. */
export interface StoredCv {
  /** The application's id. */
  readonly id: string;
  readonly name: string;
  readonly size: number;
  readonly added: number;
  readonly blob: Blob;
  /** When its application was first found gone. */
  readonly gone?: number;
}

/** How a file was taken, or why not. */
export type CvResult = 'saved' | 'wrong-kind' | 'too-big' | 'no-storage';

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/** What the file is by its first bytes, whatever the browser calls it. */
async function kindOf(file: File): Promise<string | null> {
  if (await looksLikePdf(file)) return PDF;
  // A Word document is a ZIP file, and so are others: its name decides.
  const head = new Uint8Array(await file.slice(0, 2).arrayBuffer());
  const zip = String.fromCharCode(...head) === 'PK';
  return zip && /\.docx$/i.test(file.name) ? DOCX : null;
}

/**
 * The CVs sent with applications, on this device only (ADR-0063):
 * IndexedDB, one file for each application, never synced and never sent
 * anywhere. The tracker keeps the file's name, so another device can say
 * where it is.
 */
@Injectable({ providedIn: 'root' })
export class JobFiles {
  private readonly view = inject(DOCUMENT).defaultView;
  private readonly tracker = inject(StudyStore);
  private db: Promise<IDBDatabase> | null = null;

  constructor() {
    void this.tidy();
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

  async get(id: string): Promise<StoredCv | null> {
    try {
      const store = await this.store('readonly');
      const found = await request<StoredCv | undefined>(store.get(id));
      return found ?? null;
    } catch {
      return null;
    }
  }

  /** Keeps `file` as the CV of application `id`, replacing any before. */
  async put(id: string, file: File): Promise<CvResult> {
    if (file.size > MAX_CV_BYTES) return 'too-big';
    const type = await kindOf(file);
    if (!type) return 'wrong-kind';
    const cv: StoredCv = {
      id,
      name: file.name.slice(0, 200),
      size: file.size,
      added: Date.now(),
      // The type is ours, so a page that calls itself a CV never opens as one.
      blob: file.slice(0, file.size, type),
    };
    try {
      await request((await this.store('readwrite')).put(cv));
    } catch {
      return 'no-storage';
    }
    // A CV shouldn't be evicted when the device runs short of space.
    await this.view?.navigator.storage?.persist?.().catch(() => false);
    return 'saved';
  }

  async remove(id: string): Promise<void> {
    await request((await this.store('readwrite')).delete(id));
  }

  /**
   * A deleted application can come back (Undo, a backup, another device), so
   * its CV stays a month before it goes for good.
   */
  private async tidy(now = Date.now()): Promise<void> {
    try {
      const ids = new Set(this.tracker.state().apps.map((a) => a.id));
      const store = await this.store('readonly');
      for (const cv of await request<StoredCv[]>(store.getAll())) {
        const { gone, ...kept } = cv;
        if (ids.has(cv.id)) {
          if (gone) await request((await this.store('readwrite')).put(kept));
        } else if (!gone) {
          const marked: StoredCv = { ...kept, gone: now };
          await request((await this.store('readwrite')).put(marked));
        } else if (now - gone > KEEP_MS) {
          await this.remove(cv.id);
        }
      }
    } catch {
      // No storage here: there is no CV to tidy.
    }
  }
}
