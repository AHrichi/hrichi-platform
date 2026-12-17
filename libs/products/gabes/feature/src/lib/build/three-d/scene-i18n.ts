import { computed, inject, Injectable } from '@angular/core';
import type { Lang } from '@ah/products/gabes/domain';
import { BuildI18n } from '../build-i18n';
import { SCENE_AR } from './i18n/scene-copy.ar';
import { type SceneCopy, SCENE_EN } from './i18n/scene-copy.en';
import { SCENE_FR } from './i18n/scene-copy.fr';

const COPY: Readonly<Record<Lang, SceneCopy>> = {
  en: SCENE_EN,
  fr: SCENE_FR,
  ar: SCENE_AR,
};

/**
 * The 3D park and paintball pages' words, in the app's language. Only
 * those pages import this, so it loads with them.
 */
@Injectable({ providedIn: 'root' })
export class SceneI18n {
  readonly build = inject(BuildI18n);
  readonly lang = this.build.lang;
  readonly s = computed(() => COPY[this.lang()]);
}

/** The words in every language, for the parity test. */
export const SCENE_COPY = COPY;
