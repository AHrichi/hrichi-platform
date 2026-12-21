import type { Lang, Localized } from '../models';
import { MAX_NAME, normalizePhone } from './reservations';

/**
 * Part 4 of the owner's 2026-12-21 list (ADR-0043): the open day, the
 * countdowns to what is coming to the park, and what turns an offer into
 * a bundle (a price, the price before, an end date).
 *
 * Dates and times are the park's, Tunis time, as the owner types them:
 * `2027-01-10`, `09:30`. Tunisia keeps UTC+1 all year, so an instant is
 * the typed time at +01:00, the same on the server, the visitor's phone
 * and the build machine.
 */

// -------------------------------------------------------------- types --

export interface PromoImage {
  readonly url: string;
  readonly alt: Localized;
}

/** Free for everyone, or a special price for the day. */
export type OpenDayEntry = 'free' | 'special';
export const OPEN_DAY_ENTRIES: readonly OpenDayEntry[] = ['free', 'special'];

export interface OpenDay {
  /** Off: no banner, no section, no sign-up (the server refuses too). */
  readonly enabled: boolean;
  /** `YYYY-MM-DD`; empty until the owner picks it. */
  readonly day: string;
  readonly from: string;
  readonly to: string;
  readonly title: Localized;
  readonly body: Localized;
  readonly entry: OpenDayEntry;
  /** The special price, per person; only with `entry: 'special'`. */
  readonly priceMillimes: number | null;
  /** People the park takes that day, all sign-ups together. */
  readonly limit: number;
  /** People one sign-up may bring, the visitor included. */
  readonly perSignup: number;
  readonly image: PromoImage | null;
  /** A line with the countdown across the top of every page. */
  readonly banner: boolean;
}

export const MAX_OPEN_DAY_LIMIT = 5000;
export const MAX_PER_SIGNUP = 20;

/** Something new at the park, counted down to on the home page. */
export interface SiteCountdown {
  /** `soon-xxxx`: the editor's handle on it. */
  readonly id: string;
  readonly title: Localized;
  readonly body: Localized;
  /** `YYYY-MM-DDTHH:MM`, Tunis time. */
  readonly at: string;
  readonly image: PromoImage | null;
  readonly visible: boolean;
}

export const MAX_COUNTDOWNS = 6;

const L = (fr: string, ar: string, en: string): Localized => ({ fr, ar, en });
const NO_TEXT: Localized = { fr: '', ar: '', en: '' };

export const DEFAULT_OPEN_DAY: OpenDay = {
  enabled: false,
  day: '',
  from: '09:00',
  to: '18:00',
  title: L('Journée portes ouvertes', 'يوم الأبواب المفتوحة', 'Open day'),
  body: L(
    'Venez découvrir le parc : une journée pour tout le monde. Inscrivez-vous, les places sont limitées.',
    'تعالوا اكتشفوا المنتزه: يوم للجميع. سجّلوا، الأماكن محدودة.',
    'Come and discover the park: a day for everyone. Sign up, places are limited.',
  ),
  entry: 'free',
  priceMillimes: null,
  limit: 300,
  perSignup: 6,
  image: null,
  banner: true,
};

export function blankCountdown(id: string): SiteCountdown {
  return {
    id,
    title: NO_TEXT,
    body: NO_TEXT,
    at: '',
    image: null,
    visible: true,
  };
}

/** A new countdown's id, not one the list has. */
export function newCountdownId(
  taken: readonly string[],
  random: () => number = Math.random,
): string {
  for (;;) {
    const id = `soon-${Math.floor(random() * 36 ** 6)
      .toString(36)
      .padStart(6, '0')}`;
    if (!taken.includes(id)) return id;
  }
}

// --------------------------------------------------------------- time --

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function isDay(v: string): boolean {
  const m = DAY.exec(v);
  if (!m) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

export function isTime(v: string): boolean {
  return TIME.test(v);
}

/** The instant of a Tunis day and time, in ms; null when either is bad. */
export function tunisInstant(day: string, time = '00:00'): number | null {
  if (!isDay(day) || !isTime(time)) return null;
  return Date.parse(`${day}T${time}:00+01:00`);
}

/** `YYYY-MM-DDTHH:MM` (a countdown's `at`) as an instant. */
export function atInstant(at: string): number | null {
  const [day = '', time = ''] = at.split('T');
  return tunisInstant(day, time);
}

/** Today in Tunis, `YYYY-MM-DD`. */
export function tunisToday(now: number): string {
  return new Date(now + 3_600_000).toISOString().slice(0, 10);
}

export interface TimeLeft {
  readonly days: number;
  readonly hours: number;
  readonly minutes: number;
  readonly seconds: number;
  /** ms; 0 once the moment has come. */
  readonly total: number;
}

export function timeLeft(target: number, now: number): TimeLeft {
  const total = Math.max(0, target - now);
  const s = Math.floor(total / 1000);
  return {
    days: Math.floor(s / 86_400),
    hours: Math.floor((s % 86_400) / 3600),
    minutes: Math.floor((s % 3600) / 60),
    seconds: s % 60,
    total,
  };
}

// ----------------------------------------------------------- open day --

/**
 * Where the open day stands: `off` (switched off or no date), `soon`
 * (before it starts), `on` (it is happening), `past`.
 */
export type OpenDayState = 'off' | 'soon' | 'on' | 'past';

export function openDayState(o: OpenDay, now: number): OpenDayState {
  if (!o.enabled) return 'off';
  const start = tunisInstant(o.day, o.from);
  const end = tunisInstant(o.day, o.to);
  if (start === null || end === null) return 'off';
  if (now < start) return 'soon';
  if (now < end) return 'on';
  return 'past';
}

/** Places still free; never below 0. */
export function placesLeft(o: OpenDay, taken: number): number {
  return Math.max(0, o.limit - Math.max(0, taken));
}

/** How many one sign-up may still bring: the per-sign-up cap or what's left. */
export function maxPeople(o: OpenDay, taken: number): number {
  return Math.min(o.perSignup, placesLeft(o, taken));
}

/** Sign-ups are open: on, with a date to come, and a place left. */
export function canSignUp(o: OpenDay, now: number, taken: number): boolean {
  const st = openDayState(o, now);
  return (st === 'soon' || st === 'on') && placesLeft(o, taken) > 0;
}

// --------------------------------------------------------- countdowns --

/** A day after its moment a countdown says "it's here", then it leaves. */
const STAYS_AFTER = 86_400_000;

/** The countdowns to show, soonest first. */
export function liveCountdowns(
  list: readonly SiteCountdown[],
  now: number,
): SiteCountdown[] {
  return list
    .map((c) => ({ c, at: atInstant(c.at) }))
    .filter(
      (x): x is { c: SiteCountdown; at: number } =>
        x.c.visible && x.at !== null && now < x.at + STAYS_AFTER,
    )
    .sort((a, b) => a.at - b.at)
    .map((x) => x.c);
}

// ------------------------------------------------------------- offers --

/** What makes an offer a bundle: its price, the price before, an end. */
export interface OfferDeal {
  readonly priceMillimes: number | null;
  readonly wasMillimes: number | null;
  /** "par personne", "pour 4"… */
  readonly priceNote: Localized;
  /** `YYYY-MM-DD`: the last day; empty for no end. */
  readonly endsOn: string;
}

/** The moment the offer ends (the end of its last day), or null. */
export function offerEnd(o: OfferDeal): number | null {
  const start = tunisInstant(o.endsOn);
  return start === null ? null : start + 86_400_000;
}

export function offerEnded(o: OfferDeal, now: number): boolean {
  const end = offerEnd(o);
  return end !== null && now >= end;
}

/** "-18 %": the saving, rounded down, when there is a real one. */
export function discountPercent(o: OfferDeal): number | null {
  const p = o.priceMillimes;
  const w = o.wasMillimes;
  if (p === null || w === null || w <= 0 || p >= w) return null;
  return Math.floor(((w - p) / w) * 100);
}

/** `45` or `12,500` from millimes, the way Tunisians write dinars. */
export function dinars(millimes: number): string {
  const d = Math.floor(millimes / 1000);
  const m = millimes % 1000;
  return m ? `${d},${String(m).padStart(3, '0')}` : `${d}`;
}

/**
 * What the owner typed as a price, in millimes: `45`, `45,5`, `45.500`.
 * Null for empty; NaN for something that isn't a price.
 */
export function parseDinars(text: string): number | null {
  const t = text.trim().replace(/\s/g, '').replace(',', '.');
  if (!t) return null;
  if (!/^\d{1,6}(\.\d{1,3})?$/.test(t)) return Number.NaN;
  return Math.round(Number(t) * 1000);
}

// ------------------------------------------------------------ reading --

type Obj = Record<string, unknown>;

function isObj(v: unknown): v is Obj {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function str(v: unknown, d: string): string {
  return typeof v === 'string' ? v : d;
}

function readLoc(v: unknown, d: Localized): Localized {
  return isObj(v)
    ? { ar: str(v['ar'], d.ar), fr: str(v['fr'], d.fr), en: str(v['en'], d.en) }
    : d;
}

function readImage(v: unknown): PromoImage | null {
  return isObj(v) && typeof v['url'] === 'string' && v['url']
    ? { url: v['url'], alt: readLoc(v['alt'], NO_TEXT) }
    : null;
}

function int(v: unknown, d: number | null): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : d;
}

export function readOpenDay(raw: unknown, base: OpenDay): OpenDay {
  if (!isObj(raw)) return base;
  return {
    enabled:
      typeof raw['enabled'] === 'boolean' ? raw['enabled'] : base.enabled,
    day: str(raw['day'], base.day),
    from: str(raw['from'], base.from),
    to: str(raw['to'], base.to),
    title: readLoc(raw['title'], base.title),
    body: readLoc(raw['body'], base.body),
    entry: (OPEN_DAY_ENTRIES as readonly unknown[]).includes(raw['entry'])
      ? (raw['entry'] as OpenDayEntry)
      : base.entry,
    priceMillimes:
      'priceMillimes' in raw
        ? int(raw['priceMillimes'], null)
        : base.priceMillimes,
    limit: int(raw['limit'], base.limit) ?? base.limit,
    perSignup: int(raw['perSignup'], base.perSignup) ?? base.perSignup,
    image: 'image' in raw ? readImage(raw['image']) : base.image,
    banner: typeof raw['banner'] === 'boolean' ? raw['banner'] : base.banner,
  };
}

export function readCountdowns(
  raw: unknown,
  base: readonly SiteCountdown[],
): SiteCountdown[] {
  if (!Array.isArray(raw)) return [...base];
  const seen = new Set<string>();
  const out: SiteCountdown[] = [];
  for (const c of raw) {
    if (!isObj(c)) continue;
    const id = str(c['id'], '');
    if (!/^soon-[a-z0-9]{1,24}$/.test(id) || seen.has(id)) continue;
    seen.add(id);
    out.push({
      id,
      title: readLoc(c['title'], NO_TEXT),
      body: readLoc(c['body'], NO_TEXT),
      at: str(c['at'], ''),
      image: readImage(c['image']),
      visible: c['visible'] !== false,
    });
  }
  return out;
}

export function readDeal(raw: Obj, base: OfferDeal): OfferDeal {
  return {
    priceMillimes:
      'priceMillimes' in raw
        ? int(raw['priceMillimes'], null)
        : base.priceMillimes,
    wasMillimes:
      'wasMillimes' in raw ? int(raw['wasMillimes'], null) : base.wasMillimes,
    priceNote: readLoc(raw['priceNote'], base.priceNote),
    endsOn: str(raw['endsOn'], base.endsOn),
  };
}

export const NO_DEAL: OfferDeal = {
  priceMillimes: null,
  wasMillimes: null,
  priceNote: NO_TEXT,
  endsOn: '',
};

// ----------------------------------------------------------- checking --

/** What the content checks give the checks below. */
export interface PromoChecks {
  need(l: Localized, at: string, max: number): void;
  may(l: Localized, at: string, max: number): void;
  image(img: PromoImage | null, at: string): void;
  badNumber(at: string): void;
  badDate(at: string): void;
}

const MAX_PRICE = 10_000_000;

function price(v: number | null, at: string, check: PromoChecks): void {
  if (v !== null && (!Number.isInteger(v) || v < 0 || v > MAX_PRICE)) {
    check.badNumber(at);
  }
}

/** Only an open day that is on is checked: an off one may be half done. */
export function checkOpenDay(o: OpenDay, check: PromoChecks): void {
  if (!o.enabled) return;
  const at = 'openDay';
  check.need(o.title, `${at}.title`, 80);
  check.may(o.body, `${at}.body`, 1200);
  if (!isDay(o.day)) check.badDate(`${at}.day`);
  if (!isTime(o.from) || !isTime(o.to) || o.from >= o.to) {
    check.badDate(`${at}.to`);
  }
  if (
    !Number.isInteger(o.limit) ||
    o.limit < 1 ||
    o.limit > MAX_OPEN_DAY_LIMIT
  ) {
    check.badNumber(`${at}.limit`);
  }
  if (
    !Number.isInteger(o.perSignup) ||
    o.perSignup < 1 ||
    o.perSignup > MAX_PER_SIGNUP
  ) {
    check.badNumber(`${at}.perSignup`);
  }
  if (o.entry === 'special') {
    if (o.priceMillimes === null) check.badNumber(`${at}.priceMillimes`);
    else price(o.priceMillimes, `${at}.priceMillimes`, check);
  }
  check.image(o.image, `${at}.image`);
}

export function checkCountdown(
  c: SiteCountdown,
  at: string,
  check: PromoChecks,
): void {
  check.need(c.title, `${at}.title`, 80);
  check.may(c.body, `${at}.body`, 320);
  if (atInstant(c.at) === null) check.badDate(`${at}.at`);
  check.image(c.image, `${at}.image`);
}

export function checkDeal(o: OfferDeal, at: string, check: PromoChecks): void {
  price(o.priceMillimes, `${at}.priceMillimes`, check);
  price(o.wasMillimes, `${at}.wasMillimes`, check);
  if (
    o.wasMillimes !== null &&
    (o.priceMillimes === null || o.wasMillimes <= o.priceMillimes)
  ) {
    check.badNumber(`${at}.wasMillimes`);
  }
  check.may(o.priceNote, `${at}.priceNote`, 40);
  if (o.endsOn && !isDay(o.endsOn)) check.badDate(`${at}.endsOn`);
}

// ------------------------------------------------------------ sign-up --

/** What a visitor types to come to the open day. */
export interface OpenDaySignupDraft {
  readonly name: string;
  readonly phone: string;
  readonly people: number;
}

export type OpenDaySignupProblem = 'missing-name' | 'bad-phone' | 'bad-people';

/** The form's problems; `max` is what one sign-up may still bring. */
export function openDaySignupProblems(
  d: OpenDaySignupDraft,
  max: number,
): OpenDaySignupProblem[] {
  const out: OpenDaySignupProblem[] = [];
  const name = d.name.trim();
  if (!name || name.length > MAX_NAME) out.push('missing-name');
  if (!normalizePhone(d.phone)) out.push('bad-phone');
  if (!Number.isInteger(d.people) || d.people < 1 || d.people > max) {
    out.push('bad-people');
  }
  return out;
}

/** What the site sends: the phone made whole (`+216…`). */
export interface OpenDaySignupInput {
  readonly name: string;
  readonly phone: string;
  readonly people: number;
  readonly lang: Lang;
}

export function openDaySignupInput(
  d: OpenDaySignupDraft,
  lang: Lang,
): OpenDaySignupInput {
  return {
    name: d.name.trim(),
    phone: normalizePhone(d.phone) ?? d.phone.trim(),
    people: d.people,
    lang,
  };
}

/** Where a sign-up stands for the team: signed up, came, cancelled. */
export type OpenDaySignupStatus = 'signed' | 'came' | 'cancelled';

export const OPEN_DAY_SIGNUP_STATUSES: readonly OpenDaySignupStatus[] = [
  'signed',
  'came',
  'cancelled',
];

/** A sign-up as the team sees it. */
export interface OpenDaySignup {
  readonly id: string;
  readonly ref: string;
  readonly day: string;
  readonly name: string;
  readonly phone: string;
  readonly people: number;
  readonly lang: Lang;
  readonly status: OpenDaySignupStatus;
  readonly createdAt: string;
}

/** People coming: every sign-up not cancelled. */
export function signedPeople(list: readonly OpenDaySignup[]): number {
  return list
    .filter((s) => s.status !== 'cancelled')
    .reduce((n, s) => n + s.people, 0);
}
