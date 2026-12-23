import { computed, inject, Injectable } from '@angular/core';
import {
  type Course,
  courseName,
  type CourseSession,
  sessionEndsOn,
  type SessionTodo,
} from '@ah/products/gabes/domain';
import type { Lang } from '@ah/products/gabes/domain/site';
import { GabesI18n } from '../../i18n/gabes-i18n';
import { isolate } from '../../i18n/isolate';
import { WebsiteI18n } from '../website/website-i18n';
import type { CourseFailure } from './course-store';
import { COURSES_AR } from './i18n/courses-copy.ar';
import { COURSES_EN, type CoursesCopy } from './i18n/courses-copy.en';
import { COURSES_FR } from './i18n/courses-copy.fr';

export const COURSES_COPY: Readonly<Record<Lang, CoursesCopy>> = {
  en: COURSES_EN,
  fr: COURSES_FR,
  ar: COURSES_AR,
};

const LOCALE: Readonly<Record<Lang, string>> = {
  en: 'en-GB',
  fr: 'fr-FR',
  ar: 'ar-u-nu-latn',
};

function dayText(
  lang: Lang,
  day: string,
  options: Intl.DateTimeFormatOptions,
): string {
  return new Intl.DateTimeFormat(LOCALE[lang], {
    ...options,
    timeZone: 'UTC',
  }).format(new Date(`${day}T12:00:00Z`));
}

/** "2 January 2027", as a certificate says it. */
export function fullDay(lang: Lang, day: string): string {
  return dayText(lang, day, { day: 'numeric', month: 'long', year: 'numeric' });
}

type When = Pick<CourseSession, 'startsOn' | 'days' | 'startsAt' | 'endsAt'>;

/** "Saturday 2 January, 09:00 to 12:00", in a visitor's own language. */
export function sessionWhen(lang: Lang, s: When): string {
  const t = COURSES_COPY[lang];
  const long = (day: string) =>
    dayText(lang, day, { weekday: 'long', day: 'numeric', month: 'long' });
  const hours = t.hours(s.startsAt, s.endsAt);
  const comma = lang === 'ar' ? '، ' : ', ';
  return s.days > 1
    ? `${t.span(long(s.startsOn), long(sessionEndsOn(s)))}${comma}${t.eachDay(hours)}`
    : `${long(s.startsOn)}${comma}${hours}`;
}

/** The course pages' words; they load with the pages. */
@Injectable({ providedIn: 'root' })
export class CoursesI18n {
  readonly app = inject(GabesI18n);
  private readonly website = inject(WebsiteI18n);
  readonly lang = this.app.lang;
  readonly t = computed(() => COURSES_COPY[this.lang()]);

  /** A refused or failed call, said for the team. */
  failure(f: CourseFailure): string {
    const known = Object.entries(this.t().refused).find(([why]) =>
      f.why.includes(why),
    );
    return known ? known[1] : this.website.t().errors[f.kind];
  }

  num(n: number): string {
    return this.app.num(n);
  }

  money(millimes: number): string {
    return this.app.money(millimes);
  }

  name(course: Pick<Course, 'title'> | undefined): string {
    return course ? courseName(course.title, this.lang()) : '';
  }

  /** "Sat 2 Jan": short enough for a card. */
  day(day: string): string {
    return dayText(this.lang(), day, {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    });
  }

  /** "Sat 2 Jan", or "Sat 2 Jan to Sun 3 Jan". */
  span(s: Pick<CourseSession, 'startsOn' | 'days'>): string {
    return s.days > 1
      ? this.t().span(this.day(s.startsOn), this.day(sessionEndsOn(s)))
      : this.day(s.startsOn);
  }

  hours(s: When): string {
    const t = this.t();
    const hours = t.hours(s.startsAt, s.endsAt);
    return s.days > 1 ? t.eachDay(hours) : hours;
  }

  when(s: When): string {
    return `${this.span(s)}${this.comma()}${this.hours(s)}`;
  }

  /** What it costs, as visitors will read it. */
  price(c: Pick<Course, 'personMillimes' | 'groupMillimes'>): string {
    const t = this.t().list;
    const parts = [
      c.personMillimes === null
        ? ''
        : t.perPerson(this.money(c.personMillimes)),
      c.groupMillimes === null ? '' : t.perGroup(this.money(c.groupMillimes)),
    ].filter(Boolean);
    return parts.join(' · ') || t.onRequest;
  }

  todo(todo: SessionTodo): string {
    const t = this.t().todo;
    return 'count' in todo ? t[todo.kind](this.num(todo.count)) : t[todo.kind];
  }

  /** One after the other, each in its own direction. */
  list(items: readonly string[]): string {
    return items.map(isolate).join(this.comma());
  }

  private comma(): string {
    return this.lang() === 'ar' ? '، ' : ', ';
  }
}
