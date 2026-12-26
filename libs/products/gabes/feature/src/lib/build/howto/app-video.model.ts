import type { Lang, Localized } from '@ah/products/gabes/domain';
import type { HelpKey } from '../help/i18n/page-help.en';

export type AppVideoId =
  | 'find-your-way'
  | 'change-the-words'
  | 'change-the-look'
  | 'open-day'
  | 'movie-night'
  | 'book-seats'
  | 'film-evening'
  | 'visit-requests'
  | 'camping'
  | 'courses';

/** One of the videos on using the app and the visitors' website. */
export interface AppVideo {
  readonly id: AppVideoId;
  /** Its file's name, the same in every language's folder. */
  readonly file: string;
  readonly title: Localized;
  readonly lead: Localized;
  readonly seconds: Readonly<Record<Lang, number>>;
  readonly bytes: Readonly<Record<Lang, number>>;
}

/** Put there by the deploy (tools/gabes-demo-videos/host.mjs), not in git. */
export const videoSrc = (v: AppVideo, lang: Lang): string =>
  `/videos/howto/${lang}/${v.file}.mp4`;

export const pictureSrc = (v: AppVideo, lang: Lang): string =>
  `/videos/howto/${lang}/${v.file}.webp`;

/** The videos that show a page at work, offered behind its "?". */
export const VIDEOS_OF_PAGE: Partial<Record<HelpKey, readonly AppVideoId[]>> = {
  home: ['find-your-way'],
  visitors: ['find-your-way'],
  calendar: ['visit-requests'],
  requests: ['visit-requests', 'film-evening'],
  screenings: ['movie-night', 'book-seats'],
  gate: ['film-evening'],
  camps: ['camping'],
  courses: ['courses'],
  website: ['change-the-words', 'change-the-look', 'open-day'],
};
