import { trailerOf } from './trailers-tickets';
import type { OpeningException, OpeningPeriod, Price } from '../park-info';
import { type PublicCamping, readPublicCamping } from './camping';
import { type PublicCourse, readPublicCourses } from './courses';
import type { PublicScreening } from './cinema';
import { DEFAULT_SITE_CONTENT } from './default-content';
import { readPlan, readSiteContent, type SiteContent } from './site-content';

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
  /** People signed up for the open day (ADR-0043), cancelled ones not. */
  readonly openDayTaken: number;
  /** The camping site and its open camps (ADR-0050); null: not shown. */
  readonly camping: PublicCamping | null;
  /** The courses on show, in the owner's order (ADR-0056). */
  readonly courses: readonly PublicCourse[];
}

/** Before anything is published, or with no server: the defaults. */
export const EMPTY_PUBLIC_SITE: PublicSite = {
  version: 0,
  content: DEFAULT_SITE_CONTENT,
  week: [],
  exceptions: [],
  prices: [],
  screenings: [],
  openDayTaken: 0,
  camping: null,
  courses: [],
};

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const arr = (v: unknown): Record<string, unknown>[] =>
  Array.isArray(v) ? v.filter(isObj) : [];
const s = (v: unknown): string => (typeof v === 'string' ? v : '');
const loc = (v: unknown) =>
  isObj(v) ? { ar: s(v['ar']), fr: s(v['fr']), en: s(v['en']) } : null;

/**
 * `public_site()`'s answer (or a snapshot of it) made safe to show: content
 * completed from the defaults, lists of the right shape, the rest dropped.
 */
export function readPublicSite(raw: unknown): PublicSite {
  if (!isObj(raw)) return EMPTY_PUBLIC_SITE;
  const version = typeof raw['version'] === 'number' ? raw['version'] : 0;
  return {
    version,
    openDayTaken:
      typeof raw['openDayTaken'] === 'number' && raw['openDayTaken'] >= 0
        ? Math.floor(raw['openDayTaken'])
        : 0,
    camping: readPublicCamping(raw['camping']),
    courses: readPublicCourses(raw['courses']),
    content: readSiteContent(raw['content'], DEFAULT_SITE_CONTENT),
    week: arr(raw['week'])
      .filter((p) => typeof p['weekday'] === 'number')
      .map((p) => ({
        weekday: p['weekday'] as OpeningPeriod['weekday'],
        opens: s(p['opens']),
        closes: s(p['closes']),
      })),
    exceptions: arr(raw['exceptions']).map((x) => ({
      day: s(x['day']),
      closed: x['closed'] === true,
      opens: typeof x['opens'] === 'string' ? x['opens'] : null,
      closes: typeof x['closes'] === 'string' ? x['closes'] : null,
      note: loc(x['note']),
    })),
    prices: arr(raw['prices'])
      .filter((p) => typeof p['amountMillimes'] === 'number')
      .map((p) => ({
        id: s(p['id']),
        activityId:
          typeof p['activityId'] === 'string' ? p['activityId'] : null,
        name: loc(p['name']) ?? { ar: '', fr: '', en: '' },
        amountMillimes: p['amountMillimes'] as number,
      })),
    screenings: arr(raw['screenings'])
      .filter(
        (x) => typeof x['id'] === 'string' && typeof x['startsAt'] === 'string',
      )
      .map((x): PublicScreening => ({
        id: s(x['id']),
        title: s(x['title']),
        startsAt: s(x['startsAt']),
        synopsis: loc(x['synopsis']),
        posterUrl: typeof x['posterUrl'] === 'string' ? x['posterUrl'] : null,
        trailer: trailerOf(x['trailerYoutube'], x['trailerVideoUrl']),
        seating: x['seating'] ? readPlan(x['seating'], { zones: [] }) : null,
        capacityLeft:
          typeof x['capacityLeft'] === 'number' ? x['capacityLeft'] : 0,
        bookable: x['bookable'] === true,
        payWithinHours:
          typeof x['payWithinHours'] === 'number' && x['payWithinHours'] > 0
            ? x['payWithinHours']
            : null,
      })),
  };
}
