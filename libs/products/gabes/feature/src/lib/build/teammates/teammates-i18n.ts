import { computed, inject, Injectable } from '@angular/core';
import {
  type Lang,
  minutesSince,
  type NudgeAnswer,
  type NudgeKind,
} from '@ah/products/gabes/domain';
import { BuildI18n } from '../build-i18n';
import { TEAMMATES_AR } from './i18n/teammates-copy.ar';
import { type TeammatesCopy, TEAMMATES_EN } from './i18n/teammates-copy.en';
import { TEAMMATES_FR } from './i18n/teammates-copy.fr';

export const TEAMMATES_COPY: Readonly<Record<Lang, TeammatesCopy>> = {
  en: TEAMMATES_EN,
  fr: TEAMMATES_FR,
  ar: TEAMMATES_AR,
};

/** The picture beside a nudge's words; the words say it all without it. */
export const NUDGE_PICTURES: Readonly<Record<NudgeKind | NudgeAnswer, string>> =
  {
    hello: '👋',
    call: '📞',
    come: '🏃',
    where: '📍',
    ok: '👍',
    coming: '🏃',
    later: '⏳',
  };

@Injectable({ providedIn: 'root' })
export class TeammatesI18n {
  readonly build = inject(BuildI18n);
  readonly t = computed(() => TEAMMATES_COPY[this.build.lang()]);

  /** "Now", "8 min ago", "3 h ago". */
  since(at: string, now: Date): string {
    const l = this.t().list;
    const minutes = minutesSince(at, now);
    if (minutes < 2) return l.now;
    return minutes < 60
      ? l.minutes(this.build.n(minutes, 0))
      : l.hours(this.build.n(Math.floor(minutes / 60), 0));
  }
}
