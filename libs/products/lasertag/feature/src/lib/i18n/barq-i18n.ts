import { DOCUMENT } from '@angular/common';
import {
  computed,
  effect,
  inject,
  Injectable,
  provideAppInitializer,
  signal,
  untracked,
} from '@angular/core';
import { type Lang, LOCALES } from '@ah/products/lasertag/domain';
import { PreferencesStore, type SiteLanguage } from '@ah/shared/state';
import { type BarqCopy, EN } from './copy.en';

/** The languages BARQ is read in: all of the site's (ADR-0074). */
export type AppLang = SiteLanguage;

export interface BarqLanguage {
  readonly id: AppLang;
  /** The language's name in itself. */
  readonly nativeName: string;
}

/** The first venue's clock (ADR-0033); venues carry their own zone later. */
export const VENUE_ZONE = 'Africa/Tunis';

export const BARQ_LANGUAGES: readonly BarqLanguage[] = [
  { id: 'ar', nativeName: 'العربية' },
  { id: 'fr', nativeName: 'Français' },
  { id: 'en', nativeName: 'English' },
  { id: 'it', nativeName: 'Italiano' },
  { id: 'de', nativeName: 'Deutsch' },
];

const APP_LOCALES: Readonly<Record<AppLang, string>> = {
  ...LOCALES,
  it: 'it-IT',
  de: 'de-DE',
};

/**
 * Each language is its own download, so nobody waits for four they don't
 * read. English comes with the app: it is what shows if another can't be
 * fetched.
 */
const WORDS: Readonly<Record<AppLang, () => Promise<BarqCopy>>> = {
  en: () => Promise.resolve(EN),
  fr: () => import('./copy.fr').then((m) => m.FR),
  ar: () => import('./copy.ar').then((m) => m.AR),
  it: () => import('./copy.it').then((m) => m.IT),
  de: () => import('./copy.de').then((m) => m.DE),
};

/** On a very slow line, English shows after this and the words follow. */
export const WAIT_MS = 2_500;

/** Left-to-right isolate and its pop: a handle stays whole in Arabic. */
const LRI = String.fromCharCode(0x2066);
/** The same, in the direction of the text's own first letter. */
const FSI = String.fromCharCode(0x2068);
const PDI = String.fromCharCode(0x2069);

const dates = new Map<string, Intl.DateTimeFormat>();
const numbers = new Map<string, Intl.NumberFormat>();

/**
 * One formatter per language and shape, kept while the app is open: making
 * one costs a slow phone several milliseconds, and a page shows dozens.
 */
export function dateFormat(
  locale: string,
  options: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat {
  const key = `${locale} ${JSON.stringify(options)}`;
  const kept = dates.get(key) ?? new Intl.DateTimeFormat(locale, options);
  dates.set(key, kept);
  return kept;
}

/** The same for numbers and money. */
export function numberFormat(
  locale: string,
  options: Intl.NumberFormatOptions,
): Intl.NumberFormat {
  const key = `${locale} ${JSON.stringify(options)}`;
  const kept = numbers.get(key) ?? new Intl.NumberFormat(locale, options);
  numbers.set(key, kept);
  return kept;
}

/** Both apps start in the reader's language, not in English first. */
export const provideBarqWords = () =>
  provideAppInitializer(() => inject(BarqI18n).start());

/**
 * The language an account is kept in, for the news its phone gets: one of
 * the three the service writes dates in (ADR-0033).
 */
export function accountLang(language: AppLang): Lang {
  return language === 'ar' || language === 'fr' ? language : 'en';
}

/**
 * BARQ's words in the reader's language. The choice itself lives in the
 * platform's PreferencesStore, which sets `lang` and `dir` on the page; what
 * shows here follows once the words are on the phone.
 */
@Injectable({ providedIn: 'root' })
export class BarqI18n {
  private readonly preferences = inject(PreferencesStore);
  private readonly document = inject(DOCUMENT);
  private readonly shown = signal<{
    readonly lang: AppLang;
    readonly copy: BarqCopy;
  }>({ lang: 'en', copy: EN });

  readonly lang = computed(() => this.shown().lang);
  readonly isRtl = computed(() => this.lang() === 'ar');
  readonly t = computed(() => this.shown().copy);
  readonly locale = computed(() => APP_LOCALES[this.lang()]);

  constructor() {
    // Whoever changes the site's language, BARQ follows.
    effect(() => {
      const lang = this.preferences.language();
      untracked(() => void this.follow(lang));
    });
  }

  /**
   * Before the first page: the reader's own language, stored or their
   * phone's, so nobody sees a page change its language under their eyes.
   */
  async start(): Promise<void> {
    this.preferences.restore();
    await Promise.race([
      this.follow(this.preferences.language()),
      new Promise((resolve) => setTimeout(resolve, WAIT_MS)),
    ]);
  }

  /**
   * Reads the words first, then switches: the page stays as it is until
   * then. False when they can't be fetched: the language stays.
   */
  async setLanguage(lang: AppLang): Promise<boolean> {
    try {
      const copy = await WORDS[lang]();
      this.preferences.setLanguage(lang);
      this.shown.set({ lang, copy });
      return true;
    } catch {
      return false;
    }
  }

  private async follow(lang: AppLang): Promise<void> {
    if (lang === this.lang()) return;
    try {
      const copy = await WORDS[lang]();
      if (this.preferences.language() === lang) this.shown.set({ lang, copy });
    } catch {
      // No connection: the page says what language it is really in.
      const root = this.document.documentElement;
      root.setAttribute('lang', this.lang());
      root.setAttribute('dir', this.isRtl() ? 'rtl' : 'ltr');
    }
  }

  /** A handle, code or label kept left to right inside any sentence. */
  ltr(text: string): string {
    return `${LRI}${text}${PDI}`;
  }

  /** Someone's own words, in whatever language, inside any sentence. */
  own(text: string): string {
    return `${FSI}${text}${PDI}`;
  }

  time(iso: string): string {
    const date = new Date(iso);
    return Number.isNaN(date.getTime())
      ? iso
      : dateFormat(this.locale(), { timeStyle: 'short' }).format(date);
  }

  /** A day, where the hour would only be noise. */
  date(iso: string): string {
    const date = new Date(iso);
    return Number.isNaN(date.getTime())
      ? iso
      : dateFormat(this.locale(), { dateStyle: 'medium' }).format(date);
  }

  dateTime(iso: string): string {
    const date = new Date(iso);
    return Number.isNaN(date.getTime())
      ? iso
      : dateFormat(this.locale(), {
          dateStyle: 'medium',
          timeStyle: 'short',
        }).format(date);
  }

  /** A slot's time on the venue's clock, wherever the phone is. */
  venueTime(iso: string, timeZone = VENUE_ZONE): string {
    const date = new Date(iso);
    return Number.isNaN(date.getTime())
      ? iso
      : dateFormat(this.locale(), {
          timeStyle: 'short',
          timeZone,
        }).format(date);
  }

  /** A venue day (`YYYY-MM-DD`) as people read it: "Mon 30 Nov". */
  day(day: string): string {
    const date = new Date(`${day}T12:00:00Z`);
    return Number.isNaN(date.getTime())
      ? day
      : dateFormat(this.locale(), {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
          timeZone: 'UTC',
        }).format(date);
  }

  /** The day at the venue (`YYYY-MM-DD`), wherever the phone is. */
  venueDay(at: Date, timeZone = VENUE_ZONE): string {
    return dateFormat('en-CA', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      timeZone,
    }).format(at);
  }

  /** "today", "tomorrow", "in 7 days". */
  inDays(days: number): string {
    return new Intl.RelativeTimeFormat(this.locale(), {
      numeric: 'auto',
    }).format(days, 'day');
  }

  /** A moment's day and time on the venue's clock. */
  venueDateTime(iso: string, timeZone = VENUE_ZONE): string {
    const date = new Date(iso);
    return Number.isNaN(date.getTime())
      ? iso
      : dateFormat(this.locale(), {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
          timeZone,
        }).format(date);
  }

  /** Money in the smallest unit (millimes for TND, cents otherwise). */
  money(amount: number, currency: string): string {
    const divisor = currency === 'TND' ? 1000 : 100;
    return numberFormat(this.locale(), {
      style: 'currency',
      currency,
    }).format(amount / divisor);
  }

  num(value: number): string {
    return numberFormat(this.locale(), {
      maximumFractionDigits: 1,
    }).format(value);
  }

  /** The words for a failed call: the server's code, or a passkey's reason. */
  error(code: string | undefined): string {
    const errors: Record<string, string> = this.t().errors;
    return (code && errors[code]) || errors['generic'];
  }

  /** Like `error`, with the detail's own words when there are some. */
  problem(p: { readonly code: string; readonly detail?: string }): string {
    const details = this.t().details as Record<string, string>;
    return (p.detail && details[`${p.code}:${p.detail}`]) || this.error(p.code);
  }
}
