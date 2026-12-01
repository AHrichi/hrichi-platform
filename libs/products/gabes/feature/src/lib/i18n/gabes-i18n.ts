import { computed, inject, Injectable } from '@angular/core';
import type { Lang } from '@ah/products/gabes/domain';
import {
  languageStorageKey,
  PreferencesStore,
  type SiteLanguage,
} from '@ah/shared/state';
import { AR } from './copy.ar';
import { type GabesCopy, EN } from './copy.en';
import { FR } from './copy.fr';

export interface GabesLanguage {
  readonly id: Lang;
  /** The language's name in itself. */
  readonly nativeName: string;
}

/** The park's clock (no daylight saving). */
export const PARK_ZONE = 'Africa/Tunis';

export const GABES_LANGUAGES: readonly GabesLanguage[] = [
  { id: 'ar', nativeName: 'العربية' },
  { id: 'fr', nativeName: 'Français' },
  { id: 'en', nativeName: 'English' },
];

const COPY: Record<Lang, GabesCopy> = { en: EN, fr: FR, ar: AR };

/** Arabic keeps Latin digits, as the platform's other apps do (ADR-0018). */
const LOCALES: Record<Lang, string> = {
  en: 'en-GB',
  fr: 'fr-FR',
  ar: 'ar-u-nu-latn',
};

/** The site's language, or English for the two the app doesn't speak. */
export function gabesLang(language: SiteLanguage): Lang {
  return language === 'ar' || language === 'fr' ? language : 'en';
}

/**
 * The app's words in the reader's language. The language lives in the
 * platform's PreferencesStore, which sets `lang` and `dir` on the page.
 */
@Injectable({ providedIn: 'root' })
export class GabesI18n {
  private readonly preferences = inject(PreferencesStore);

  readonly lang = computed(() => gabesLang(this.preferences.language()));
  readonly t = computed(() => COPY[this.lang()]);
  readonly locale = computed(() => LOCALES[this.lang()]);

  setLanguage(lang: Lang): void {
    this.preferences.setLanguage(lang);
  }

  /**
   * Restores the saved language. Staff who never picked one get Arabic
   * (ADR-0034), whatever the phone's own language.
   */
  restore(): void {
    this.preferences.restore();
    let saved: string | null = null;
    try {
      saved = globalThis.localStorage?.getItem(languageStorageKey) ?? null;
    } catch {
      // Blocked storage: fall through to the default.
    }
    if (saved === null) this.preferences.setLanguage('ar');
  }

  /** A number with up to `digits` decimals, in the language's own way. */
  decimal(value: number, digits: number): string {
    return new Intl.NumberFormat(this.locale(), {
      maximumFractionDigits: digits,
    }).format(value);
  }

  num(value: number): string {
    return new Intl.NumberFormat(this.locale(), {
      maximumFractionDigits: 0,
    }).format(value);
  }

  time(iso: string): string {
    const date = new Date(iso);
    return Number.isNaN(date.getTime())
      ? iso
      : new Intl.DateTimeFormat(this.locale(), {
          timeStyle: 'short',
          timeZone: PARK_ZONE,
        }).format(date);
  }

  /** A calendar day (`YYYY-MM-DD`) as people write it, never shifted. */
  day(date: string): string {
    const d = new Date(`${date}T00:00:00Z`);
    return Number.isNaN(d.getTime())
      ? date
      : new Intl.DateTimeFormat(this.locale(), {
          dateStyle: 'medium',
          timeZone: 'UTC',
        }).format(d);
  }

  /** Millimes as dinars, three decimals, the language's own way. */
  money(millimes: number): string {
    return new Intl.NumberFormat(this.locale(), {
      style: 'currency',
      currency: 'TND',
      minimumFractionDigits: 3,
      maximumFractionDigits: 3,
    }).format(millimes / 1000);
  }

  /** An ISO weekday's name (1 is Monday). */
  weekday(weekday: number): string {
    // 30 November 2026 was a Monday.
    return new Intl.DateTimeFormat(this.locale(), {
      weekday: 'long',
      timeZone: 'UTC',
    }).format(new Date(Date.UTC(2026, 10, 29 + weekday)));
  }

  /** A list in the language's own way: "a, b and c". */
  list(items: readonly string[]): string {
    return new Intl.ListFormat(this.locale(), {
      style: 'long',
      type: 'conjunction',
    }).format(items);
  }
}
