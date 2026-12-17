import { computed, inject, Injectable } from '@angular/core';
import type { Lang } from '@ah/products/gabes/domain';
import { BuildI18n } from '../build-i18n';
import { WALL_AR } from './i18n/wall-copy.ar';
import { type WallCopy, WALL_EN } from './i18n/wall-copy.en';
import { WALL_FR } from './i18n/wall-copy.fr';

const COPY: Readonly<Record<Lang, WallCopy>> = {
  en: WALL_EN,
  fr: WALL_FR,
  ar: WALL_AR,
};

/**
 * The climbing wall pages' words, in the app's language. Only the wall
 * pages import this, so it loads with them.
 */
@Injectable({ providedIn: 'root' })
export class WallI18n {
  readonly build = inject(BuildI18n);
  readonly lang = this.build.lang;
  readonly w = computed(() => COPY[this.lang()]);
}
