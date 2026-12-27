import { computed, inject, Injectable } from '@angular/core';
import {
  type Lang,
  minutesSince,
  type Nudge,
  type NudgeAnswer,
  type NudgeKind,
  pictured,
} from '@ah/products/gabes/domain';
import { isolate } from '../../i18n/isolate';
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

/** Beside words that don't start with a picture of their own. */
const OWN_PICTURE = '💬';

/** A nudge as it is shown. */
export interface Said {
  readonly picture: string;
  readonly text: string;
}

@Injectable({ providedIn: 'root' })
export class TeammatesI18n {
  readonly build = inject(BuildI18n);
  readonly t = computed(() => TEAMMATES_COPY[this.build.lang()]);

  /** What a nudge says, and its picture: one of the five, or own words. */
  said(nudge: Pick<Nudge, 'kind' | 'words'>): Said {
    return nudge.kind === 'own'
      ? this.own(nudge.words ?? '')
      : {
          picture: NUDGE_PICTURES[nudge.kind],
          text: this.t().nudge.kinds[nudge.kind],
        };
  }

  /** Someone's own words, as they wrote them. */
  own(words: string): Said {
    const { picture, text } = pictured(words);
    return { picture: picture ?? OWN_PICTURE, text };
  }

  /** "Ines K., Rim B. and Ali M.", each in its own direction. */
  names(names: readonly string[]): string {
    return names.length ? this.build.app.list(names.map(isolate)) : '';
  }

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
