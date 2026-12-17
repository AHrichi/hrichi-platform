import type { Localized } from '@ah/products/gabes/domain';

/** A drawing or photo of a knot or a piece of gear, credited where it is shown. */
export interface KnotPicture {
  readonly knot: string;
  /** `public/knot-pictures/<file>.jpg`. */
  readonly file: string;
  readonly kind: 'drawing' | 'step' | 'done' | 'use' | 'item';
  readonly width: number;
  readonly height: number;
  readonly caption: Localized;
  readonly title: string;
  readonly author: string;
  readonly licence: string;
  /** The picture's page on Wikimedia Commons, with its full licence. */
  readonly source: string;
}
