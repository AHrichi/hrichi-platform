import type { Injector } from '@angular/core';
import type { TourDefinition, TourStepText } from '@ah/platform/tour';
import type { AppLang } from '../i18n/barq-i18n';

/** A step's words by id, and the language they are in. */
export interface TourWords {
  readonly lang: AppLang;
  readonly text: (id: string) => TourStepText;
}

/** One app's guided tour (ADR-0072): its steps and their words. */
export interface AppTour {
  readonly definition: TourDefinition;
  readonly words: (lang: AppLang, injector: Injector) => TourWords;
}

/** Words for every step of a tour. */
export type WordsOf<
  T extends { readonly steps: readonly { readonly id: string }[] },
> = Readonly<Record<T['steps'][number]['id'], TourStepText>>;

export const wordsIn = (
  lang: AppLang,
  words: Readonly<Record<string, TourStepText>>,
): TourWords => ({
  lang,
  text: (id) => words[id] ?? { title: id, body: '' },
});

/** The first step on a page, to start the tour there; 0 when it has none. */
export function stepAt(tour: TourDefinition, path: string): number {
  return Math.max(
    tour.steps.findIndex((s) => s.route?.path === path),
    0,
  );
}
