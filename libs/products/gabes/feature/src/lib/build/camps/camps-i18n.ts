import { computed, inject, Injectable } from '@angular/core';
import {
  type Camp,
  type CampBooking,
  type CampTodo,
  campEndsOn,
  peopleIn,
} from '@ah/products/gabes/domain';
import type { Lang, Localized } from '@ah/products/gabes/domain/site';
import type { RemoteErrorKind } from '@ah/products/gabes/data-access';
import { GabesI18n } from '../../i18n/gabes-i18n';
import { WebsiteI18n } from '../website/website-i18n';
import { CAMPS_AR } from './i18n/camps-copy.ar';
import { CAMPS_EN, type CampsCopy } from './i18n/camps-copy.en';
import { CAMPS_FR } from './i18n/camps-copy.fr';

export const CAMPS_COPY: Readonly<Record<Lang, CampsCopy>> = {
  en: CAMPS_EN,
  fr: CAMPS_FR,
  ar: CAMPS_AR,
};

const LOCALE: Readonly<Record<Lang, string>> = {
  en: 'en-GB',
  fr: 'fr-FR',
  ar: 'ar-u-nu-latn',
};

/** "Saturday 2 January", in a visitor's own language. */
export function longDay(lang: Lang, day: string): string {
  return new Intl.DateTimeFormat(LOCALE[lang], {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(new Date(`${day}T12:00:00Z`));
}

/** The camping pages' words; they load with the pages. */
@Injectable({ providedIn: 'root' })
export class CampsI18n {
  readonly app = inject(GabesI18n);
  private readonly website = inject(WebsiteI18n);
  readonly lang = this.app.lang;
  readonly t = computed(() => CAMPS_COPY[this.lang()]);

  /** A failed call, said for the team. */
  failure(kind: RemoteErrorKind): string {
    return this.website.t().errors[kind];
  }

  num(n: number): string {
    return this.app.num(n);
  }

  /** A quantity that may have a decimal: "1.4". */
  amount(n: number): string {
    return this.app.decimal(n, 1);
  }

  money(millimes: number): string {
    return this.app.money(millimes);
  }

  /** "Sat 2 Jan": short enough for a card. */
  day(day: string): string {
    return new Intl.DateTimeFormat(LOCALE[this.lang()], {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      timeZone: 'UTC',
    }).format(new Date(`${day}T12:00:00Z`));
  }

  /** "Sat 2 Jan to Mon 4 Jan · 2 nights". */
  stay(c: Pick<Camp, 'startsOn' | 'nights'>): string {
    const t = this.t();
    return `${t.dates(this.day(c.startsOn), this.day(campEndsOn(c)))} · ${t.nights(this.num(c.nights))}`;
  }

  /** The hour, with its day unless that is today. */
  when(iso: string): string {
    const at = new Date(iso);
    const day = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Africa/Tunis',
    }).format(at);
    const time = new Intl.DateTimeFormat(LOCALE[this.lang()], {
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
      timeZone: 'Africa/Tunis',
    }).format(at);
    return `${this.day(day)}, ${time}`.replace(
      ',',
      this.lang() === 'ar' ? '،' : ',',
    );
  }

  party(b: Pick<CampBooking, 'adults' | 'children'>): string {
    return this.t().folk.party(this.num(b.adults), this.num(b.children));
  }

  people(b: Pick<CampBooking, 'adults' | 'children'>): string {
    return this.t().people(this.num(peopleIn(b)));
  }

  /** What is left to do, as the team reads it. */
  todo(todo: CampTodo): string {
    const t = this.t().todo;
    return 'count' in todo ? t[todo.kind](this.num(todo.count)) : t[todo.kind];
  }

  /** A text in the reader's language, or in one it was written in. */
  local(text: Localized): string {
    return text[this.lang()].trim() || text.fr || text.en || text.ar;
  }

  list(items: readonly string[]): string {
    return items.join(this.lang() === 'ar' ? '، ' : ', ');
  }
}
