import {
  buildGuide,
  type GuidePhone,
  type GuideStep,
  GUIDES,
  isApproved,
  type Lang,
} from '@ah/products/gabes/domain';
import type { BuildStore } from '../build-store';

export const EYE_KEY = 'gabes.build.eye';
export { LOCATED_KEY } from '../shared/gps-fix';

export function stored(key: string): boolean {
  try {
    return !!globalThis.localStorage?.getItem(key);
  } catch {
    return false;
  }
}

/** What this phone knows for the guide's first step. */
export function phoneReadiness(located: boolean): GuidePhone {
  return {
    eyeSet: stored(EYE_KEY),
    offline:
      typeof navigator !== 'undefined' && !!navigator.serviceWorker?.controller,
    located,
  };
}

/** The guide's steps from the store (call inside a computed). */
export function guideSteps(
  store: BuildStore,
  lang: Lang,
  phone: GuidePhone,
): readonly GuideStep[] {
  const state = store.state();
  return buildGuide({
    state,
    palmStates: store.palmStates(),
    shortItems: store.shopping().length,
    draftGuides: GUIDES.filter((g) => !isApproved(state.approvals, g.id, lang))
      .length,
    phone,
  });
}
