import {
  computed,
  effect,
  inject,
  Injectable,
  InjectionToken,
  provideAppInitializer,
  type Signal,
  signal,
  untracked,
} from '@angular/core';
import { type AppLang, BarqI18n, WAIT_MS } from '../i18n/barq-i18n';
import type { Problem } from '../state/barq-session';
import { fill, type Filled, type Piece } from './i18n/filled/filled';
import { FILLED } from './i18n/filled/languages';
import { GUIDE_NAMES_EN, type GuideNamesCopy } from './i18n/guide-names.en';
import { TEAM_EN, type TeamCopy } from './i18n/team.en';

export const TEAM: Piece<TeamCopy> = { id: 'team', en: TEAM_EN };
export const GUIDE_NAMES: Piece<GuideNamesCopy> = {
  id: 'guide-names',
  en: GUIDE_NAMES_EN,
};

/**
 * The team's app speaks a language once these are whole in it. Any other
 * piece (the guides' steps, the words, the two pages about the project)
 * joins when it is whole, and is in English until then, marked as English.
 */
export const FIRST_PIECES = [
  'team',
  'guide-names',
  'arena-tools',
  'find',
] as const;

/** Said on every page to a reader whose language is missing here. */
const ENGLISH_SO_FAR: Readonly<Record<AppLang, string>> = {
  en: '',
  fr: 'Ces pages sont en anglais pour l’instant.',
  ar: 'هذه الصفحات بالإنجليزية في الوقت الحالي.',
  it: 'Per ora queste pagine sono in inglese.',
  de: 'Diese Seiten gibt es bisher nur auf Englisch.',
};

/** The languages someone has filled in; a test brings its own. */
export const TEAM_LANGUAGES = new InjectionToken<typeof FILLED>(
  'team languages',
  { providedIn: 'root', factory: () => FILLED },
);

export type Direction = 'rtl' | 'ltr';
const directionOf = (lang: AppLang): Direction =>
  lang === 'ar' ? 'rtl' : 'ltr';

/** The team's app starts in the reader's language, like the players'. */
export const provideTeamWords = () =>
  provideAppInitializer(async () => {
    const app = inject(BarqI18n);
    const team = inject(TeamI18n);
    await app.start();
    await team.start();
  });

/** The team pages' words, loaded with them and not with the players' app. */
@Injectable({ providedIn: 'root' })
export class TeamI18n {
  private readonly app = inject(BarqI18n);
  private readonly languages = inject(TEAM_LANGUAGES);
  private readonly shown = signal<{
    readonly lang: AppLang;
    readonly words: Filled;
  }>({ lang: 'en', words: {} });

  readonly lang = computed(() => this.shown().lang);
  readonly dir = computed(() => directionOf(this.lang()));
  /** What to tell a reader whose language is missing here. */
  readonly notice = computed(() =>
    this.lang() === this.app.lang()
      ? null
      : {
          lang: this.app.lang(),
          dir: directionOf(this.app.lang()),
          text: ENGLISH_SO_FAR[this.app.lang()],
        },
  );
  readonly t = this.pick(TEAM);
  /** Every guide's name and when it helps; its steps are in `GuideBook`. */
  readonly guides = this.pick(GUIDE_NAMES);

  constructor() {
    effect(() => {
      const lang = this.app.lang();
      untracked(() => void this.follow(lang));
    });
  }

  /** Before the first page; on a slow line the words follow it. */
  async start(): Promise<void> {
    await Promise.race([
      this.follow(this.app.lang()),
      new Promise((resolve) => setTimeout(resolve, WAIT_MS)),
    ]);
  }

  /** The language a piece really speaks: read it inside a `computed`. */
  langOf(piece: Piece<unknown>): AppLang {
    const { lang, words } = this.shown();
    return words[piece.id] ? lang : 'en';
  }

  /** Words that only some pages need: those pages bring them along. */
  pick<T>(piece: Piece<T>): Signal<T> {
    return computed(() => {
      const lines = this.shown().words[piece.id];
      return lines ? fill(piece.en, lines) : piece.en;
    });
  }

  /** For the `lang` and `dir` of what shows a piece. */
  voice(piece: Piece<unknown>): {
    readonly lang: Signal<AppLang>;
    readonly dir: Signal<Direction>;
  } {
    const lang = computed(() => this.langOf(piece));
    return { lang, dir: computed(() => directionOf(lang())) };
  }

  /** What went wrong: the team's own words first, then the app's. */
  problem(p: Problem): string {
    const own = this.t().venue.problems as Record<string, string>;
    return (p.detail && own[`${p.code}:${p.detail}`]) || this.app.problem(p);
  }

  /** The page stays as it is until the words are here, then switches. */
  private async follow(lang: AppLang): Promise<void> {
    let words: Filled = {};
    try {
      words = (await this.languages[lang]?.()) ?? {};
    } catch {
      // No connection: English, which came with the app.
    }
    if (this.app.lang() !== lang) return;
    const whole = FIRST_PIECES.every((id) => words[id]);
    this.shown.set(whole ? { lang, words } : { lang: 'en', words: {} });
  }
}
