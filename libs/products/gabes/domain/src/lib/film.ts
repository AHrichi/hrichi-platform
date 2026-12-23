import type { Screening } from './screenings';
import type { Localized } from './models';

/**
 * What a movie night still needs before its evening, the most pressing
 * first (ADR-0052):
 * - `licence`: without it the gate lets nobody in, and booking stays shut;
 * - `on-site`: visitors can't see it, so nobody books;
 * - `poster`, `story`: it is on the website with nothing to look at.
 */
export type FilmStep = 'licence' | 'on-site' | 'poster' | 'story';
export const FILM_STEPS: readonly FilmStep[] = [
  'licence',
  'on-site',
  'poster',
  'story',
];

/** What the website has of the night; null: not known. */
export interface FilmOnSite {
  readonly published: boolean;
  readonly posterUrl: string | null;
  readonly synopsis: Localized | null;
}

export function filmLeft(
  s: Pick<Screening, 'licenceRef' | 'cancelled'>,
  site: FilmOnSite | null,
): readonly FilmStep[] {
  if (s.cancelled) return [];
  const done: Readonly<Record<FilmStep, boolean>> = {
    licence: !!s.licenceRef?.trim(),
    'on-site': !site || site.published,
    poster: !site || !!site.posterUrl,
    story:
      !site || Object.values(site.synopsis ?? {}).some((text) => !!text.trim()),
  };
  return FILM_STEPS.filter((step) => !done[step]);
}
