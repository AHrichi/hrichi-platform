import { computed, inject, Injectable } from '@angular/core';
import type { Lang } from '@ah/products/lasertag/domain';
import { BarqI18n } from '../i18n/barq-i18n';
import type { Problem } from '../state/barq-session';
import { GUIDES_EN, type GuidesCopy } from './i18n/guides.en';
import { TEAM_EN, type TeamCopy } from './i18n/team.en';

/**
 * French and Arabic aren't written yet: those readers get English here, and
 * the frame marks it as English so it is read and laid out properly. Add a
 * language by adding its file; nothing else changes.
 */
const TEAM: Partial<Record<Lang, TeamCopy>> & { readonly en: TeamCopy } = {
  en: TEAM_EN,
};
const GUIDES: Partial<Record<Lang, GuidesCopy>> & { readonly en: GuidesCopy } =
  { en: GUIDES_EN };

/** The language the team pages really speak for a reader of `lang`. */
export function teamLang(lang: Lang): Lang {
  return TEAM[lang] && GUIDES[lang] ? lang : 'en';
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
  readonly guides = computed(() => GUIDES[this.lang()] ?? GUIDES_EN);

  /** What went wrong: the team's own words first, then the app's. */
  problem(p: Problem): string {
    const own = this.t().venue.problems as Record<string, string>;
    return (p.detail && own[`${p.code}:${p.detail}`]) || this.app.problem(p);
  }
}
