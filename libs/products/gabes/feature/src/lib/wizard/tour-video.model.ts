import type { Lang } from '@ah/products/gabes/domain';

/**
 * One chapter's demo video: the demo park, at phone size, with the
 * wizard walking each step. `steps` holds when each step's clip starts
 * and ends, in seconds, so the floating player plays the step on screen.
 */
export interface TourVideo {
  readonly src: string;
  readonly duration: number;
  readonly steps: Readonly<Record<string, readonly [number, number]>>;
}

/** By language, then by chapter (`ChapterId`). */
export type TourVideos = Readonly<
  Partial<Record<Lang, Readonly<Record<string, TourVideo>>>>
>;
