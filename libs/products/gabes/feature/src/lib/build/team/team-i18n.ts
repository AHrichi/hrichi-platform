import { computed, inject, Injectable } from '@angular/core';
import type { Lang } from '@ah/products/gabes/domain';
import { BuildI18n } from '../build-i18n';
import { TEAM_AR } from './i18n/team-copy.ar';
import { type TeamCopy, TEAM_EN } from './i18n/team-copy.en';
import { TEAM_FR } from './i18n/team-copy.fr';

const COPY: Readonly<Record<Lang, TeamCopy>> = {
  en: TEAM_EN,
  fr: TEAM_FR,
  ar: TEAM_AR,
};

/** The team page's words, in the app's language; they load with the page. */
@Injectable({ providedIn: 'root' })
export class TeamI18n {
  readonly build = inject(BuildI18n);
  readonly lang = this.build.lang;
  readonly t = computed(() => COPY[this.lang()]);
}

/** The words in every language, for the parity test. */
export const TEAM_COPY = COPY;
