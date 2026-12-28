import { computed, inject, Injectable } from '@angular/core';
import type {
  Decision,
  Drill,
  DrillAnswer,
  Fact,
  Choice,
} from '@ah/products/code-route/domain';
import { PreferencesStore, type SiteLanguage } from '@ah/shared/state';
import { AR } from './copy.ar';
import { EN, type NoteKey, type RouteCopy } from './copy.en';
import { FR } from './copy.fr';

export type Lang = 'ar' | 'fr' | 'en';

export const LANGUAGES: readonly { value: Lang; label: string }[] = [
  { value: 'ar', label: 'العربية' },
  { value: 'fr', label: 'Français' },
  { value: 'en', label: 'English' },
];

const COPY: Record<Lang, RouteCopy> = { en: EN, fr: FR, ar: AR };

/** Arabic keeps Latin digits, as the platform's other apps do (ADR-0018). */
const LOCALES: Record<Lang, string> = {
  en: 'en-GB',
  fr: 'fr-FR',
  ar: 'ar-u-nu-latn',
};

/** The site's language, or English for the two this app doesn't speak. */
const langOf = (language: SiteLanguage): Lang =>
  language === 'ar' || language === 'fr' ? language : 'en';

/** The app's words and numbers in the reader's language. */
@Injectable({ providedIn: 'root' })
export class RouteI18n {
  private readonly preferences = inject(PreferencesStore);

  readonly lang = computed(() => langOf(this.preferences.language()));
  readonly t = computed(() => COPY[this.lang()]);
  private readonly locale = computed(() => LOCALES[this.lang()]);

  setLanguage(lang: Lang): void {
    this.preferences.setLanguage(lang);
  }

  num(value: number, digits = 0): string {
    return new Intl.NumberFormat(this.locale(), {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(value);
  }

  percent(share: number): string {
    return new Intl.NumberFormat(this.locale(), { style: 'percent' }).format(
      share,
    );
  }

  date(at: number): string {
    return new Intl.DateTimeFormat(this.locale(), {
      dateStyle: 'medium',
    }).format(at);
  }

  list(items: readonly string[]): string {
    return new Intl.ListFormat(this.locale(), {
      type: 'conjunction',
    }).format(items);
  }

  /** A figure as a driver reads it: no false precision. */
  fact({ value, unit }: Fact): string {
    const size = Math.abs(value);
    const figure = {
      kmh: () => this.num(value),
      m: () => this.num(value, size < 1 ? 2 : size < 10 ? 1 : 0),
      s: () => this.num(value, 1),
      rpm: () => this.num(Math.round(value / 50) * 50),
      degrees: () => this.num(value),
      celsius: () => this.num(Math.round(value / 5) * 5),
    }[unit]();
    return this.t().units[unit](figure);
  }

  /** What a decision at the wheel was worth, in a sentence. */
  decision({ outcome, facts }: Decision): string {
    return this.t().outcomes[outcome](...facts.map((f) => this.fact(f)));
  }

  /** Why an answer was right or wrong. */
  note(drill: Drill, answer: DrillAnswer): string {
    if (answer.note === 'fault') {
      return drill.fault ? this.t().faults[drill.fault].care : '';
    }
    const key = (
      answer.note.startsWith('moment-')
        ? answer.note.replace(
            'moment',
            drill.kind === 'shift-point' ? 'shift' : 'brake',
          )
        : answer.note
    ) as NoteKey;
    // Widths are compared to the centimetre: "2.1 m" twice says nothing.
    const facts = answer.facts.map((f) =>
      drill.kind === 'gap'
        ? this.t().units.m(this.num(f.value, 2))
        : this.fact(f),
    );
    return this.t().notes[key](...facts);
  }

  choice(drill: Drill, choice: Choice): string {
    const t = this.t();
    if (choice === 'now') {
      return drill.kind === 'shift-point' ? t.nows.shift : t.nows.brake;
    }
    if (choice === 'fault-1' || choice === 'fault-2' || choice === 'fault-3') {
      const fault = drill.fault ? t.faults[drill.fault] : null;
      return (
        fault?.[
          choice === 'fault-1'
            ? 'wrong'
            : choice === 'fault-2'
              ? 'care'
              : 'worse'
        ] ?? ''
      );
    }
    return t.choices[choice];
  }
}
