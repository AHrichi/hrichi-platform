import { computed, inject, Injectable } from '@angular/core';
import { type Lang, LOCALES } from '@ah/products/lasertag/domain';
import { PreferencesStore, type SiteLanguage } from '@ah/shared/state';
import { AR } from './copy.ar';
import { type BarqCopy, EN } from './copy.en';
import { FR } from './copy.fr';
import { EVENING_EN } from './evening-words';

export interface BarqLanguage {
  readonly id: Lang;
  /** The language's name in itself. */
  readonly nativeName: string;
}

/** BARQ speaks three of the site's five languages (ADR-0033). */
/** The first venue's clock (ADR-0033); venues carry their own zone later. */
export const VENUE_ZONE = 'Africa/Tunis';

export const BARQ_LANGUAGES: readonly BarqLanguage[] = [
  { id: 'ar', nativeName: 'العربية' },
  { id: 'fr', nativeName: 'Français' },
  { id: 'en', nativeName: 'English' },
];

const COPY: Record<Lang, BarqCopy> = { en: EN, fr: FR, ar: AR };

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

/** The site's language, or English for the two BARQ doesn't speak yet. */
export function barqLang(language: SiteLanguage): Lang {
  return language === 'ar' || language === 'fr' ? language : 'en';
}

/**
 * BARQ's words in the reader's language. The language itself lives in the
 * platform's PreferencesStore, which sets `lang` and `dir` on the page.
 */
@Injectable({ providedIn: 'root' })
export class BarqI18n {
  private readonly preferences = inject(PreferencesStore);

  readonly lang = computed(() => barqLang(this.preferences.language()));
  readonly isRtl = computed(() => this.lang() === 'ar');
  readonly t = computed(() => COPY[this.lang()]);
  readonly locale = computed(() => LOCALES[this.lang()]);

  setLanguage(lang: Lang): void {
    this.preferences.setLanguage(lang);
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
    const errors: Record<string, string> = {
      // English only so far, like the rest of `EVENING_EN`.
      ...EVENING_EN.errors,
      ...this.t().errors,
    };
    return (code && errors[code]) || errors['generic'];
  }

  /** Like `error`, with the detail's own words when there are some. */
  problem(p: { readonly code: string; readonly detail?: string }): string {
    const details = this.t().details as Record<string, string>;
    return (p.detail && details[`${p.code}:${p.detail}`]) || this.error(p.code);
  }
}
