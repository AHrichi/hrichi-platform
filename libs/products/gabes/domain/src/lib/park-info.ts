import { addDays, isDate } from './dates';
import type { Localized } from './models';
import { parkDay } from './status';

/**
 * Feature 6, the rest of the admin panel: prices, opening hours and the
 * park's texts. Staff read them to answer visitors; the public site will
 * show them (feature 25). The owner edits them; nothing here is invented
 * by the app: the demo's are placeholders.
 */

// ---------------------------------------------------------------- prices

/** Tunisian dinars have three decimals: money is kept in millimes. */
export const MILLIMES_PER_DINAR = 1000;
/** 10,000 dinars: a typo guard, not a business rule. */
export const MAX_PRICE_MILLIMES = 10_000_000;
export const MAX_PRICES = 200;
export const MAX_PRICE_NAME = 80;

export interface Price {
  /** Made in the app; kept when the price changes. */
  readonly id: string;
  /** Null for the whole park (a pass, an entry ticket). */
  readonly activityId: string | null;
  /** "Adult", "Child under 12", "Group of 10". */
  readonly name: Localized;
  readonly amountMillimes: number;
}

/**
 * A typed amount in dinars as millimes, or null if it isn't one: "25",
 * "25.5", "25,500" (a comma works too), at most three decimals.
 */
export function millimesOf(typed: string): number | null {
  const t = typed.trim().replace(',', '.');
  const m = /^(\d{1,5})(?:\.(\d{1,3}))?$/.exec(t);
  if (!m) return null;
  const millimes =
    Number(m[1]) * MILLIMES_PER_DINAR + Number((m[2] ?? '').padEnd(3, '0'));
  return millimes <= MAX_PRICE_MILLIMES ? millimes : null;
}

/** Millimes as dinars for a form field: 25500 → "25.500". */
export function dinarsOf(millimes: number): string {
  const d = Math.floor(millimes / MILLIMES_PER_DINAR);
  const m = millimes % MILLIMES_PER_DINAR;
  return `${d}.${String(m).padStart(3, '0')}`;
}

export interface PriceDraft {
  readonly id: string;
  readonly activityId: string | null;
  readonly name: Localized;
  /** As typed, in dinars. */
  readonly amount: string;
}

export type PriceProblem =
  | { readonly code: 'price-name'; readonly index: number }
  | { readonly code: 'price-amount'; readonly index: number }
  | { readonly code: 'too-many-prices' };

const LANGS = ['ar', 'fr', 'en'] as const;

/** Every language filled, none longer than `max`. */
export function isFilled(text: Localized, max: number): boolean {
  return LANGS.every((l) => {
    const t = text[l].trim();
    return t.length > 0 && t.length <= max;
  });
}

/** Every language empty: the text isn't there. */
export function isBlank(text: Localized): boolean {
  return LANGS.every((l) => text[l].trim() === '');
}

export const trimmed = (t: Localized): Localized => ({
  ar: t.ar.trim(),
  fr: t.fr.trim(),
  en: t.en.trim(),
});

export function priceProblems(drafts: readonly PriceDraft[]): PriceProblem[] {
  const problems: PriceProblem[] = [];
  drafts.forEach((d, index) => {
    if (!isFilled(d.name, MAX_PRICE_NAME)) {
      problems.push({ code: 'price-name', index });
    }
    if (millimesOf(d.amount) === null) {
      problems.push({ code: 'price-amount', index });
    }
  });
  if (drafts.length > MAX_PRICES) problems.push({ code: 'too-many-prices' });
  return problems;
}

export function pricesFromDrafts(drafts: readonly PriceDraft[]): Price[] {
  return drafts.map((d) => ({
    id: d.id,
    activityId: d.activityId,
    name: trimmed(d.name),
    amountMillimes: millimesOf(d.amount) ?? 0,
  }));
}

export function priceDraftOf(p: Price): PriceDraft {
  return {
    id: p.id,
    activityId: p.activityId,
    name: p.name,
    amount: dinarsOf(p.amountMillimes),
  };
}

// ----------------------------------------------------------------- hours

/** ISO weekday: 1 is Monday, 7 Sunday. */
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export const WEEKDAYS: readonly Weekday[] = [1, 2, 3, 4, 5, 6, 7];
export const MAX_PERIODS_PER_DAY = 3;
export const MAX_EXCEPTION_NOTE = 200;

/** A stretch of a day the park is open, `HH:mm`; `24:00` is midnight. */
export interface Period {
  readonly opens: string;
  readonly closes: string;
}

export interface OpeningPeriod extends Period {
  readonly weekday: Weekday;
}

/** A day that isn't the usual week: closed, or other hours. */
export interface OpeningException {
  readonly day: string;
  readonly closed: boolean;
  /** Null when closed. */
  readonly opens: string | null;
  readonly closes: string | null;
  /** Why: "Eid al-Adha", "Ramadan hours". */
  readonly note: Localized | null;
}

const CLOCK = /^([01]\d|2[0-3]):([0-5]\d)$|^24:00$/;

/** `HH:mm` from 00:00 to 24:00. */
export function isClock(text: string): boolean {
  return CLOCK.test(text);
}

const minutes = (clock: string) =>
  Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3, 5));

export function weekdayOf(day: string): Weekday {
  const d = new Date(`${day}T00:00:00Z`).getUTCDay();
  return (d === 0 ? 7 : d) as Weekday;
}

export type HoursProblem =
  | { readonly code: 'bad-time'; readonly weekday: Weekday }
  | { readonly code: 'closes-first'; readonly weekday: Weekday }
  | { readonly code: 'overlap'; readonly weekday: Weekday }
  | { readonly code: 'too-many-periods'; readonly weekday: Weekday };

/** Each day's periods: real times, opening first, not overlapping. */
export function weekProblems(
  periods: readonly OpeningPeriod[],
): HoursProblem[] {
  const problems: HoursProblem[] = [];
  for (const weekday of WEEKDAYS) {
    const day = periods.filter((p) => p.weekday === weekday);
    if (day.length > MAX_PERIODS_PER_DAY) {
      problems.push({ code: 'too-many-periods', weekday });
    }
    if (day.some((p) => !isClock(p.opens) || !isClock(p.closes))) {
      problems.push({ code: 'bad-time', weekday });
      continue;
    }
    if (day.some((p) => minutes(p.closes) <= minutes(p.opens))) {
      problems.push({ code: 'closes-first', weekday });
      continue;
    }
    const sorted = [...day].sort((a, b) => minutes(a.opens) - minutes(b.opens));
    if (
      sorted.some(
        (p, i) =>
          i > 0 && minutes(p.opens) < minutes((sorted[i - 1] as Period).closes),
      )
    ) {
      problems.push({ code: 'overlap', weekday });
    }
  }
  return problems;
}

export type ExceptionProblem =
  | { readonly code: 'bad-day'; readonly index: number }
  | { readonly code: 'past-day'; readonly index: number }
  | { readonly code: 'same-day'; readonly index: number }
  | { readonly code: 'bad-time'; readonly index: number }
  | { readonly code: 'closes-first'; readonly index: number }
  | { readonly code: 'note'; readonly index: number };

/** Upcoming days only, each once, with hours unless closed. */
export function exceptionProblems(
  exceptions: readonly OpeningException[],
  today: string,
): ExceptionProblem[] {
  const problems: ExceptionProblem[] = [];
  const seen = new Set<string>();
  exceptions.forEach((x, index) => {
    if (!isDate(x.day)) problems.push({ code: 'bad-day', index });
    else if (x.day < today) problems.push({ code: 'past-day', index });
    else if (seen.has(x.day)) problems.push({ code: 'same-day', index });
    seen.add(x.day);
    if (!x.closed) {
      if (!isClock(x.opens ?? '') || !isClock(x.closes ?? '')) {
        problems.push({ code: 'bad-time', index });
      } else if (minutes(x.closes as string) <= minutes(x.opens as string)) {
        problems.push({ code: 'closes-first', index });
      }
    }
    if (
      x.note !== null &&
      !isBlank(x.note) &&
      !isFilled(x.note, MAX_EXCEPTION_NOTE)
    ) {
      problems.push({ code: 'note', index });
    }
  });
  return problems;
}

/** An exception as stored: no hours when closed, a blank note dropped. */
export function tidyException(x: OpeningException): OpeningException {
  return {
    day: x.day,
    closed: x.closed,
    opens: x.closed ? null : x.opens,
    closes: x.closed ? null : x.closes,
    note: x.note === null || isBlank(x.note) ? null : trimmed(x.note),
  };
}

/** One day's hours, from the usual week or the day's exception. */
export interface DayHours {
  readonly day: string;
  readonly periods: readonly Period[];
  /** True when an exception sets the day. */
  readonly special: boolean;
  readonly note: Localized | null;
}

export function hoursOn(
  day: string,
  week: readonly OpeningPeriod[],
  exceptions: readonly OpeningException[],
): DayHours {
  const x = exceptions.find((e) => e.day === day);
  if (x) {
    return {
      day,
      periods:
        x.closed || x.opens === null || x.closes === null
          ? []
          : [{ opens: x.opens, closes: x.closes }],
      special: true,
      note: x.note,
    };
  }
  const weekday = weekdayOf(day);
  return {
    day,
    periods: week
      .filter((p) => p.weekday === weekday)
      .map(({ opens, closes }) => ({ opens, closes }))
      .sort((a, b) => minutes(a.opens) - minutes(b.opens)),
    special: false,
    note: null,
  };
}

/** Open at this park-clock time (`HH:mm`)? */
export function isOpenAt(hours: DayHours, clock: string): boolean {
  const now = minutes(clock);
  return hours.periods.some(
    (p) => now >= minutes(p.opens) && now < minutes(p.closes),
  );
}

/** Exceptions from today on, in date order. */
export function upcomingExceptions(
  exceptions: readonly OpeningException[],
  today: string,
): OpeningException[] {
  return exceptions
    .filter((x) => x.day >= today)
    .sort((a, b) => a.day.localeCompare(b.day));
}

// ----------------------------------------------------------------- texts

/**
 * - `notice`: on the board, for the team ("school group at 10:00");
 * - `about`, `rules`, `directions`: for visitors, read out by staff now
 *   and shown on the public site later.
 */
export const PARK_TEXT_KEYS = [
  'notice',
  'about',
  'rules',
  'directions',
] as const;
export type ParkTextKey = (typeof PARK_TEXT_KEYS)[number];
export type ParkTexts = Readonly<Partial<Record<ParkTextKey, Localized>>>;

export const MAX_PARK_TEXT: Readonly<Record<ParkTextKey, number>> = {
  notice: 300,
  about: 2000,
  rules: 2000,
  directions: 2000,
};

/** A text is all three languages or none. */
export function textProblems(
  texts: Readonly<Record<ParkTextKey, Localized>>,
): ParkTextKey[] {
  return PARK_TEXT_KEYS.filter(
    (k) => !isBlank(texts[k]) && !isFilled(texts[k], MAX_PARK_TEXT[k]),
  );
}

export function tidyTexts(
  texts: Readonly<Record<ParkTextKey, Localized>>,
): ParkTexts {
  const out: Partial<Record<ParkTextKey, Localized>> = {};
  for (const k of PARK_TEXT_KEYS) {
    if (!isBlank(texts[k])) out[k] = trimmed(texts[k]);
  }
  return out;
}

// ------------------------------------------------------------ altogether

export interface ParkInfo {
  readonly prices: readonly Price[];
  readonly week: readonly OpeningPeriod[];
  readonly exceptions: readonly OpeningException[];
  readonly texts: ParkTexts;
}

export const EMPTY_PARK_INFO: ParkInfo = {
  prices: [],
  week: [],
  exceptions: [],
  texts: {},
};

const demo = (en: string, fr: string, ar: string): Localized => ({
  ar,
  fr,
  en,
});

/**
 * The demo park's: placeholders that say so, for showing the screens. The
 * venue sets its own prices, hours and texts.
 */
export function sampleParkInfo(
  now: Date,
  ids: { readonly zipline: string; readonly archery: string },
): ParkInfo {
  const today = parkDay(now);
  return {
    prices: [
      {
        id: 'demo-price-1',
        activityId: null,
        name: demo(
          'Demo: family pass',
          'Démo : pass famille',
          'تجريبي: تذكرة عائلية',
        ),
        amountMillimes: 60_000,
      },
      {
        id: 'demo-price-2',
        activityId: ids.zipline,
        name: demo('Demo: adult', 'Démo : adulte', 'تجريبي: بالغ'),
        amountMillimes: 25_000,
      },
      {
        id: 'demo-price-3',
        activityId: ids.zipline,
        name: demo(
          'Demo: child under 12',
          'Démo : enfant de moins de 12 ans',
          'تجريبي: طفل دون 12 سنة',
        ),
        amountMillimes: 15_500,
      },
      {
        id: 'demo-price-4',
        activityId: ids.archery,
        name: demo('Demo: 12 arrows', 'Démo : 12 flèches', 'تجريبي: 12 سهمًا'),
        amountMillimes: 8_000,
      },
    ],
    week: WEEKDAYS.flatMap((weekday): OpeningPeriod[] =>
      weekday === 1
        ? []
        : [
            { weekday, opens: '09:00', closes: '13:00' },
            {
              weekday,
              opens: '15:00',
              closes: weekday >= 5 ? '22:00' : '19:00',
            },
          ],
    ),
    exceptions: [
      {
        day: addDays(today, 9),
        closed: true,
        opens: null,
        closes: null,
        note: demo(
          'Demo: public holiday',
          'Démo : jour férié',
          'تجريبي: عطلة رسمية',
        ),
      },
    ],
    texts: {
      notice: demo(
        'Demo: school group at the zipline at 10:00.',
        'Démo : groupe scolaire à la tyrolienne à 10 h.',
        'تجريبي: مجموعة مدرسية في الزيبلاين على الساعة 10:00.',
      ),
      rules: demo(
        'Demo: closed shoes on every activity. Children under 12 come with an adult.',
        'Démo : chaussures fermées pour toutes les activités. Les enfants de moins de 12 ans viennent avec un adulte.',
        'تجريبي: أحذية مغلقة في كل الأنشطة. يرافق شخص بالغ الأطفال دون 12 سنة.',
      ),
    },
  };
}
