import {
  computed,
  inject,
  Injectable,
  InjectionToken,
  signal,
} from '@angular/core';
import { SignDatabase } from '@ah/products/gabes/data-access';
import {
  normalizeDesign,
  type SignDesign,
} from '@ah/products/gabes/domain/signs';

/** The phone's sign database; tests give each run its own. */
export const SIGN_DATABASE = new InjectionToken<SignDatabase>('SIGN_DATABASE', {
  providedIn: 'root',
  factory: () => new SignDatabase(),
});

/** A new id for a design or an image. */
export function signId(prefix: string): string {
  const random =
    globalThis.crypto?.randomUUID?.() ??
    `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  return `${prefix}-${random}`;
}

/** The largest image kept, in bytes: a logo or a photo, not a poster. */
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

/**
 * The owner's sign designs and their images, on this phone only (ADR-0035,
 * signs addendum). No migration, nothing sent: the logo and photos never
 * leave the phone except in the files the owner exports.
 */
@Injectable({ providedIn: 'root' })
export class SignStore {
  private readonly db = inject(SIGN_DATABASE);
  private readonly urls = new Map<string, string>();
  private started: Promise<void> | null = null;

  private readonly list = signal<readonly SignDesign[]>([]);
  /** Newest change first. */
  readonly designs = computed(() =>
    [...this.list()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
  );
  readonly loaded = signal(false);
  /**
   * The images loaded so far, by id, as data URLs: the app's CSP allows
   * `data:` images and not `blob:` ones.
   */
  readonly imageUrls = signal<Readonly<Record<string, string>>>({});

  start(): Promise<void> {
    this.started ??= this.load();
    return this.started;
  }

  private async load(): Promise<void> {
    try {
      const rows = await this.db.designs.toArray();
      this.list.set(rows.map((d) => normalizeDesign(d)));
    } catch {
      // Storage blocked (private mode): the designer still works, unsaved.
    }
    this.loaded.set(true);
  }

  design(id: string): SignDesign | null {
    return this.list().find((d) => d.id === id) ?? null;
  }

  async save(design: SignDesign): Promise<void> {
    const d = normalizeDesign(design);
    this.list.update((all) => [...all.filter((x) => x.id !== d.id), d]);
    try {
      await this.db.designs.put(d);
    } catch {
      // Kept in memory for this visit.
    }
  }

  async remove(id: string): Promise<void> {
    const gone = this.design(id);
    this.list.update((all) => all.filter((x) => x.id !== id));
    try {
      await this.db.designs.delete(id);
      // An image no other design uses goes too.
      const still = new Set(
        this.list().flatMap((d) => [d.logo?.imageId, d.photo?.imageId]),
      );
      for (const img of [gone?.logo?.imageId, gone?.photo?.imageId]) {
        if (img && !still.has(img)) await this.db.images.delete(img);
      }
    } catch {
      // Nothing more to do.
    }
  }

  /** Keeps an uploaded image; returns its id and shape. */
  async addImage(file: Blob): Promise<{ imageId: string; aspect: number }> {
    if (file.size > MAX_IMAGE_BYTES) throw new Error('too-big');
    const url = await blobToDataUrl(file);
    const aspect = await aspectOf(url);
    const imageId = signId('img');
    await this.db.images.put({
      id: imageId,
      blob: file,
      type: file.type,
      savedAt: new Date().toISOString(),
    });
    this.remember(imageId, url);
    return { imageId, aspect };
  }

  /** Loads the images a design uses, so the drawing can show them. */
  async loadImages(ids: readonly (string | undefined)[]): Promise<void> {
    for (const id of ids) {
      if (!id || this.urls.has(id)) continue;
      try {
        const row = await this.db.images.get(id);
        if (row) this.remember(id, await blobToDataUrl(row.blob));
      } catch {
        // Missing image: the drawing shows its empty frame.
      }
    }
  }

  /** An image as a data URL, for a file that must carry it inside. */
  async imageData(id: string): Promise<string | null> {
    await this.loadImages([id]);
    return this.urls.get(id) ?? null;
  }

  private remember(id: string, url: string): void {
    this.urls.set(id, url);
    this.imageUrls.update((all) => ({ ...all, [id]: url }));
  }
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/** Width over height of an image. */
async function aspectOf(url: string): Promise<number> {
  const img = new Image();
  img.src = url;
  await img.decode();
  const w = img.naturalWidth || 1;
  const h = img.naturalHeight || 1;
  return w / h;
}
