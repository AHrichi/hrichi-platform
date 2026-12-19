import { computed, inject, Injectable } from '@angular/core';
import type { Lang } from '@ah/products/gabes/domain';
import { BuildI18n } from '../build-i18n';
import { GUIDES_AR } from './i18n/guides-copy.ar';
import { type GuidesCopy, GUIDES_EN } from './i18n/guides-copy.en';
import { GUIDES_FR } from './i18n/guides-copy.fr';

const COPY: Readonly<Record<Lang, GuidesCopy>> = {
  en: GUIDES_EN,
  fr: GUIDES_FR,
  ar: GUIDES_AR,
};

/** The guides hub's and runner's words; they load with those pages. */
@Injectable({ providedIn: 'root' })
export class GuidesI18n {
  readonly build = inject(BuildI18n);
  readonly lang = this.build.lang;
  readonly t = computed(() => COPY[this.lang()]);
}

/** The words in every language, for the parity test. */
export const GUIDES_COPY = COPY;
