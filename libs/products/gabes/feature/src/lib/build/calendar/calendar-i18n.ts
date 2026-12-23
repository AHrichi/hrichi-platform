import { computed, inject, Injectable } from '@angular/core';
import {
  type CalendarFlag,
  type CalendarItem,
  type CalendarType,
  dayOfItem,
  hoursOn,
  type Lang,
  type ParkCalendar,
} from '@ah/products/gabes/domain';
import type { MonthTone } from '@ah/ui';
import { GabesI18n } from '../../i18n/gabes-i18n';
import type { CalendarProblem } from './calendar-store';
import { CALENDAR_AR } from './i18n/calendar-copy.ar';
import { CALENDAR_EN, type CalendarCopy } from './i18n/calendar-copy.en';
import { CALENDAR_FR } from './i18n/calendar-copy.fr';

export const CALENDAR_COPY: Readonly<Record<Lang, CalendarCopy>> = {
  en: CALENDAR_EN,
  fr: CALENDAR_FR,
  ar: CALENDAR_AR,
};

/** Each kind's colour, the same on every view and in the filters. */
export const TONES: Readonly<Record<CalendarType, MonthTone>> = {
  film: 'accent',
  camp: 'success',
  course: 'warning',
  visit: 'info',
  event: 'neutral',
  openday: 'special',
};

/** The calendar's words and dates, in the reader's language (ADR-0051). */
@Injectable({ providedIn: 'root' })
export class CalendarI18n {
  readonly app = inject(GabesI18n);
  readonly lang = this.app.lang;
  readonly locale = this.app.locale;
  readonly t = computed(() => CALENDAR_COPY[this.lang()]);

  num(n: number): string {
    return this.app.num(n);
  }

  /** "Saturday 26 December", with the year when it isn't this one. */
  day(day: string, today: string): string {
    return this.capital(this.dayInside(day, today));
  }

  /** The same inside a sentence: "samedi 26 décembre". */
  dayInside(day: string, today: string): string {
    return this.format(day, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      ...(day.slice(0, 4) === today.slice(0, 4) ? {} : { year: 'numeric' }),
    });
  }

  /** "Sat 26 Dec". */
  shortDay(day: string): string {
    return this.capital(
      this.format(day, { weekday: 'short', day: 'numeric', month: 'short' }),
    );
  }

  /** "December 2026". */
  month(month: string): string {
    return this.capital(
      this.format(`${month}-01`, { month: 'long', year: 'numeric' }),
    );
  }

  /** "21–27 December 2026". */
  range(from: string, to: string): string {
    return this.capital(
      new Intl.DateTimeFormat(this.locale(), {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      }).formatRange(noon(from), noon(to)),
    );
  }

  /** The hour an item is at, or what stands for it: "Morning", "All day". */
  hour(i: CalendarItem): string {
    if (i.at) return i.at;
    return i.type === 'visit' ? this.t().slots[i.slot] : this.t().allDay;
  }

  /** On that day of it: "Day 2 of 3" once it has begun. */
  hourOn(i: CalendarItem, day: string | null): string {
    const nth = day && day !== i.from ? dayOfItem(i, day) : null;
    return nth
      ? this.t().dayOf(this.num(nth.n), this.num(nth.of))
      : this.hour(i);
  }

  /** "Saturday 26 December, 17:00 – Monday 28 December, 11:00". */
  when(i: CalendarItem, today: string): string {
    const comma = this.lang() === 'ar' ? '، ' : ', ';
    const first = `${this.day(i.from, today)}${comma}${this.hour(i)}`;
    if (i.from !== i.to) {
      const last = this.dayInside(i.to, today);
      return `${first} – ${last}${i.until ? comma + i.until : ''}`;
    }
    return i.until ? `${first} – ${i.until}` : first;
  }

  /** What it is and how many, under its name. */
  about(i: CalendarItem): string {
    const t = this.t();
    const places = (all: number) => t.places(this.num(i.people), this.num(all));
    const parts: string[] = [];
    switch (i.type) {
      case 'film':
      case 'openday':
        parts.push(t.one[i.type], places(i.capacity));
        break;
      case 'camp':
        parts.push(
          t.one.camp,
          t.nights(this.num(i.nights)),
          places(i.capacity),
        );
        break;
      case 'course':
        parts.push(t.one.course, places(i.capacity));
        if (i.place) parts.push(i.place);
        break;
      case 'visit':
        parts.push(t.booking.kinds[i.kind], t.people(this.num(i.people)));
        break;
      case 'event':
        parts.push(t.event.kinds[i.kind]);
        if (i.place) parts.push(i.place);
        break;
    }
    return parts.join(' · ');
  }

  flag(flag: CalendarFlag): string {
    return this.t().flags[flag];
  }

  /** The park's hours that day: "Open 10:00–19:00", "Closed: Eid", or ''. */
  opening(
    day: string,
    hours: Pick<ParkCalendar, 'week' | 'exceptions'>,
  ): string {
    const t = this.t();
    const h = hoursOn(day, hours.week, hours.exceptions);
    if (h.periods.length) {
      return t.openFrom(
        h.periods.map((p) => `${clock(p.opens)}–${clock(p.closes)}`).join(', '),
      );
    }
    if (!hours.week.length && !h.special) return '';
    const why =
      h.note?.[this.lang()].trim() || h.note?.fr || h.note?.ar || h.note?.en;
    return why ? t.closedFor(why) : t.closed;
  }

  problem(why: CalendarProblem): string {
    const t = this.t();
    switch (why) {
      case 'offline':
        return t.saveOffline;
      case 'not-allowed':
        return t.notAllowed;
      case 'past':
        return t.move.past;
      case 'begun':
        return t.move.begun;
      case 'gone':
        return t.gone;
      case 'failed':
        return t.saveFailed;
    }
  }

  /** The hour on the clock when something was read. */
  clockAt(at: number): string {
    return this.app.time(new Date(at).toISOString());
  }

  private format(day: string, options: Intl.DateTimeFormatOptions): string {
    return new Intl.DateTimeFormat(this.locale(), {
      ...options,
      timeZone: 'UTC',
    }).format(noon(day));
  }

  /** French days and months start a line here, so they start with one. */
  private capital(text: string): string {
    return text.charAt(0).toLocaleUpperCase(this.locale()) + text.slice(1);
  }
}

const noon = (day: string) => new Date(`${day}T12:00:00Z`);
/** The database's "10:00:00" as "10:00". */
const clock = (time: string) => time.slice(0, 5);
