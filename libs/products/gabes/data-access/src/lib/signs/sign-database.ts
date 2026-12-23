import type {
  SignDesign,
  StationBadgeSet,
} from '@ah/products/gabes/domain/signs';
import Dexie, { type Table } from 'dexie';

/** An image the owner uploaded for a sign: the venue's logo or a photo. */
export interface SignImageRow {
  readonly id: string;
  readonly blob: Blob;
  readonly type: string;
  readonly savedAt: string;
}

/**
 * The sign designer's own database (ADR-0035, signs addendum). Designs and
 * the images they use stay on this phone: the venue's logo and photos are
 * uploaded at runtime and never reach the repository or the server.
 */
export class SignDatabase extends Dexie {
  designs!: Table<SignDesign, string>;
  images!: Table<SignImageRow, string>;
  /** The course's station badges (2026-12-22): one row per set. */
  badgeSets!: Table<StationBadgeSet, string>;

  constructor(name = 'gabes-signs') {
    super(name);
    this.version(1).stores({
      designs: 'id, updatedAt',
      images: 'id',
    });
    this.version(2).stores({
      designs: 'id, updatedAt',
      images: 'id',
      badgeSets: 'id, updatedAt',
    });
  }
}
