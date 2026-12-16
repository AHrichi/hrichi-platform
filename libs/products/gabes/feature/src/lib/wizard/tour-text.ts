import type { TourStepText } from '@ah/platform/tour';
import type { Lang } from '@ah/products/gabes/domain';
import { TOUR_AR } from './tour-text.ar';
import { TOUR_EN } from './tour-text.en';
import { TOUR_FR } from './tour-text.fr';

/**
 * The tour's chapters and steps, in each language. Kept out of the app's
 * copy so they load with the tour (the tour page, the tour's layer), not
 * with every screen.
 */
export type TourText = typeof TOUR_EN;

export const TOUR_TEXT: Readonly<Record<Lang, TourText>> = {
  en: TOUR_EN,
  fr: TOUR_FR,
  ar: TOUR_AR,
};

/** A step's words by id, for `<ah-tour-host>`. */
export function tourStepText(lang: Lang): (id: string) => TourStepText {
  const steps = TOUR_TEXT[lang].steps as Readonly<Record<string, TourStepText>>;
  return (id) => steps[id] ?? { title: id, body: '' };
}
