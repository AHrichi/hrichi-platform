import { computed, inject, Injectable, type Signal } from '@angular/core';
import { type AppLang, BarqI18n } from '../i18n/barq-i18n';
import type { Problem } from '../state/barq-session';
import { GUIDE_NAMES_EN, type GuideNamesCopy } from './i18n/guide-names.en';
import { TEAM_EN, type TeamCopy } from './i18n/team.en';

/** Words in English, and in the languages someone has written them in. */
export type Spoken<T> = Partial<Record<AppLang, T>> & { readonly en: T };

/**
 * The team pages speak English only so far: other readers get it here, and
 * the frame marks it as English so it is read and laid out properly. Every
 * piece of these words is a `Spoken` beside its English file; a language
 * joins by being added to all of them, which `team-map.spec.ts` checks.
 */
export const TEAM: Spoken<TeamCopy> = { en: TEAM_EN };
export const GUIDE_NAMES: Spoken<GuideNamesCopy> = { en: GUIDE_NAMES_EN };

/** The language the team pages really speak for a reader of `lang`. */
export function teamLang(lang: AppLang): AppLang {
  return TEAM[lang] && GUIDE_NAMES[lang] ? lang : 'en';
}

/** The team pages' words, loaded with them and not with the players' app. */
@Injectable({ providedIn: 'root' })
export class TeamI18n {
  private readonly app = inject(BarqI18n);

  readonly lang = computed(() => teamLang(this.app.lang()));
  readonly dir = computed(() => (this.lang() === 'ar' ? 'rtl' : 'ltr'));
  /** The reader's language is missing here. */
  readonly borrowed = computed(() => this.lang() !== this.app.lang());
  readonly t = computed(() => TEAM[this.lang()] ?? TEAM_EN);
  /** Every guide's name and when it helps; its steps are in `GuideBook`. */
  readonly guides = computed(() => GUIDE_NAMES[this.lang()] ?? GUIDE_NAMES_EN);

  /** Words that only some pages need: those pages bring them along. */
  pick<T>(words: Spoken<T>): Signal<T> {
    return computed(() => words[this.lang()] ?? words.en);
  }

  /** What went wrong: the team's own words first, then the app's. */
  problem(p: Problem): string {
    const own = this.t().venue.problems as Record<string, string>;
    return (p.detail && own[`${p.code}:${p.detail}`]) || this.app.problem(p);
  }
}
