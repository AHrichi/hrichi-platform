import type { OpeningException, OpeningPeriod, Price } from '../park-info';
import type { PublicScreening } from './cinema';
import { DEFAULT_SITE_CONTENT } from './default-content';
import type { SiteContent } from './site-content';

/**
 * What the public site reads from the server in one call (`public_site`,
 * ADR-0041): the published content, and the hours, prices and coming movie
 * nights the team app keeps. `version` goes up at every publish, so the
 * page knows when what it was built with is out of date.
 */
export interface PublicSite {
  readonly version: number;
  readonly content: SiteContent;
  readonly week: readonly OpeningPeriod[];
  readonly exceptions: readonly OpeningException[];
  readonly prices: readonly Price[];
  readonly screenings: readonly PublicScreening[];
}

/** Before anything is published, or with no server: the defaults. */
export const EMPTY_PUBLIC_SITE: PublicSite = {
  version: 0,
  content: DEFAULT_SITE_CONTENT,
  week: [],
  exceptions: [],
  prices: [],
  screenings: [],
};
