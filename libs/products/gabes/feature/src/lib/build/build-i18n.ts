import { computed, inject, Injectable } from '@angular/core';
import type { Lang, Localized } from '@ah/products/gabes/domain';
import { GabesI18n } from '../i18n/gabes-i18n';
import { BUILD_AR } from './i18n/build-copy.ar';
import { type BuildCopy, BUILD_EN } from './i18n/build-copy.en';
import { BUILD_FR } from './i18n/build-copy.fr';

const COPY: Record<Lang, BuildCopy> = {
  en: BUILD_EN,
  fr: BUILD_FR,
  ar: BUILD_AR,
};

/** The construction module's words, in the app's language (ADR-0037). */
@Injectable({ providedIn: 'root' })
export class BuildI18n {
  readonly app = inject(GabesI18n);
  readonly lang = this.app.lang;
  readonly t = computed(() => COPY[this.lang()]);

  /** A number with up to `digits` decimals. */
  n(value: number, digits = 1): string {
    return this.app.decimal(value, digits);
  }

  /** A localized text in the reader's language, falling back to English. */
  local(text: Localized): string {
    return text[this.lang()] || text.en;
  }

  day(date: string): string {
    return this.app.day(date);
  }
}
