import { addDays, isDate } from '../dates';
import type { Lang, Localized } from '../models';
import { MAX_NAME, MAX_NOTE, normalizePhone } from './reservations';

/**
 * Camping at the park (ADR-0050): how the camping site is set up, the
 * camps visitors can join, and their booking. The team's side of a camp
 * (tents, programme, kit, roll call) is in `../camps`.
 */

// ------------------------------------------------------- the site's set-up --

/** A tent the park pitches, a place for a visitor's own, or a cabin. */
export type PitchKind = 'tent' | 'own' | 'cabin';
export const PITCH_KINDS: readonly PitchKind[] = ['tent', 'own', 'cabin'];

export interface CampPitch {
  readonly id: string;
  /** What is written on it: "T1". */
  readonly name: string;
  readonly kind: PitchKind;
  readonly sleeps: number;
  /** Torn, wet, being mended: not given to anyone. */
  readonly out: boolean;
}

/** What the camping site has; the website shows the ones ticked. */
export const FACILITIES = [
  'toilets',
  'showers',
  'water',
  'electricity',
  'fire',
  'kitchen',
  'lights',
  'parking',
  'prayer',
  'first-aid',
] as const;
export type Facility = (typeof FACILITIES)[number];

/** Something to add to a stay: a sleeping bag, a mattress, breakfast. */
export interface CampExtra {
  readonly id: string;
  readonly name: Localized;
  /** Each, for the whole stay; null: the price is said on asking. */
  readonly priceMillimes: number | null;
}

export interface CampSettings {
  /** The website shows the camping details and the open camps. */
  readonly published: boolean;
  /** People the site sleeps in one night, every camp together. */
  readonly capacity: number;
  /** `HH:MM`, for a new camp and for the website. */
  readonly arrive: string;
  readonly leave: string;
  readonly quietFrom: string;
  readonly quietTo: string;
  /** Under this age it's the children's price, and with an adult. */
  readonly childUnder: number | null;
  /** The usual price a person a night; null: not set. */
  readonly adultMillimes: number | null;
  readonly childMillimes: number | null;
  /** Mean wind (km/h) above which the team is warned; null: not set. */
  readonly windLimitKmh: number | null;
  readonly pitches: readonly CampPitch[];
  readonly extras: readonly CampExtra[];
  readonly facilities: readonly Facility[];
  /** One per line, each. */
  readonly included: Localized;
  readonly bring: Localized;
  readonly rules: Localized;
}

export const MAX_PITCHES = 120;
export const MAX_EXTRAS = 12;
export const MAX_CAMP_CAPACITY = 500;
export const MAX_CAMP_NIGHTS = 14;
export const MAX_CAMP_PRICE = 1_000_000;
export const MAX_CAMP_LINES = 1500;
/** People one visitor can book for: more is a group, by request. */
export const MAX_CAMP_PARTY = 20;

const L = (fr: string, ar: string, en: string): Localized => ({ fr, ar, en });

/** Before the owner sets it up: nothing shown, and words to start from. */
export const DEFAULT_CAMP_SETTINGS: CampSettings = {
  published: false,
  capacity: 30,
  arrive: '17:00',
  leave: '11:00',
  quietFrom: '23:00',
  quietTo: '07:00',
  childUnder: null,
  adultMillimes: null,
  childMillimes: null,
  windLimitKmh: null,
  pitches: [],
  extras: [],
  facilities: [],
  included: L(
    'Une place sous la tente\nLe feu de camp avec notre équipe',
    'مكان في الخيمة\nنار المخيّم مع فريقنا',
    'A place in a tent\nThe campfire with our team',
  ),
  bring: L(
    'Un sac de couchage ou une couverture\nDes vêtements chauds pour la nuit\nDes chaussures fermées\nUne lampe\nUne gourde\nVos médicaments',
    'كيس نوم أو غطاء\nملابس دافئة لليل\nحذاء مغلق\nمصباح\nقارورة ماء\nأدويتكم',
    'A sleeping bag or a blanket\nWarm clothes for the night\nClosed shoes\nA torch\nA water bottle\nYour medicines',
  ),
  rules: L(
    'Les enfants restent avec un adulte\nLe feu, seulement à l’endroit prévu et avec notre équipe\nPas de flamme ni de réchaud dans les tentes\nLe calme la nuit\nOn repart avec ses déchets',
    'يبقى الأطفال مع شخص بالغ\nالنار في المكان المخصص فقط ومع فريقنا\nلا لهب ولا موقد داخل الخيام\nالهدوء ليلًا\nنأخذ نفاياتنا معنا',
    'Children stay with an adult\nFire only in its place, with our team\nNo flame or stove in the tents\nQuiet at night\nTake your rubbish with you',
  ),
};

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown, max: number): string =>
  typeof v === 'string' ? v.slice(0, max) : '';
const localized = (v: unknown, max: number, base: Localized): Localized =>
  isObj(v)
    ? {
        fr: str(v['fr'], max),
        ar: str(v['ar'], max),
        en: str(v['en'], max),
      }
    : base;
const whole = (v: unknown, min: number, max: number): number | null =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max
    ? v
    : null;

/** `HH:MM`, on the 24-hour clock. */
export function isClock(v: unknown): v is string {
  return typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
}

const ID = /^[a-z0-9][a-z0-9-]{0,39}$/;

/** Stored settings made safe: anything that doesn't read is the default. */
export function readCampSettings(raw: unknown): CampSettings {
  const d = DEFAULT_CAMP_SETTINGS;
  if (!isObj(raw)) return d;
  const clock = (k: 'arrive' | 'leave' | 'quietFrom' | 'quietTo') =>
    isClock(raw[k]) ? raw[k] : d[k];
  const list = (k: string) =>
    Array.isArray(raw[k]) ? (raw[k] as unknown[]).filter(isObj) : [];
  return {
    published: raw['published'] === true,
    capacity: whole(raw['capacity'], 1, MAX_CAMP_CAPACITY) ?? d.capacity,
    arrive: clock('arrive'),
    leave: clock('leave'),
    quietFrom: clock('quietFrom'),
    quietTo: clock('quietTo'),
    childUnder: whole(raw['childUnder'], 1, 18),
    adultMillimes: whole(raw['adultMillimes'], 0, MAX_CAMP_PRICE),
    childMillimes: whole(raw['childMillimes'], 0, MAX_CAMP_PRICE),
    windLimitKmh: whole(raw['windLimitKmh'], 1, 200),
    pitches: list('pitches')
      .filter((p) => typeof p['id'] === 'string' && ID.test(p['id']))
      .slice(0, MAX_PITCHES)
      .map((p) => ({
        id: p['id'] as string,
        name: str(p['name'], 20),
        kind: PITCH_KINDS.includes(p['kind'] as PitchKind)
          ? (p['kind'] as PitchKind)
          : 'tent',
        sleeps: whole(p['sleeps'], 1, 50) ?? 2,
        out: p['out'] === true,
      })),
    extras: list('extras')
      .filter((x) => typeof x['id'] === 'string' && ID.test(x['id']))
      .slice(0, MAX_EXTRAS)
      .map((x) => ({
        id: x['id'] as string,
        name: localized(x['name'], 80, L('', '', '')),
        priceMillimes: whole(x['priceMillimes'], 0, MAX_CAMP_PRICE),
      })),
    facilities: FACILITIES.filter(
      (f) =>
        Array.isArray(raw['facilities']) &&
        (raw['facilities'] as unknown[]).includes(f),
    ),
    included: localized(raw['included'], MAX_CAMP_LINES, d.included),
    bring: localized(raw['bring'], MAX_CAMP_LINES, d.bring),
    rules: localized(raw['rules'], MAX_CAMP_LINES, d.rules),
  };
}

export type CampSettingsProblem =
  | 'bad-capacity'
  | 'bad-time'
  | 'pitch-name'
  | 'pitch-twice'
  | 'extra-name'
  | 'sleeps-less';

/**
 * What to fix before saving, and what is only odd: `sleeps-less` warns
 * that the tents sleep fewer people than the site says it takes.
 */
export function campSettingsProblems(
  s: CampSettings,
): readonly { readonly code: CampSettingsProblem; readonly at?: string }[] {
  const out: { code: CampSettingsProblem; at?: string }[] = [];
  if (whole(s.capacity, 1, MAX_CAMP_CAPACITY) === null) {
    out.push({ code: 'bad-capacity' });
  }
  for (const k of ['arrive', 'leave', 'quietFrom', 'quietTo'] as const) {
    if (!isClock(s[k])) out.push({ code: 'bad-time', at: k });
  }
  const seen = new Set<string>();
  for (const p of s.pitches) {
    const name = p.name.trim().toLowerCase();
    if (!name) out.push({ code: 'pitch-name', at: p.id });
    else if (seen.has(name)) out.push({ code: 'pitch-twice', at: p.id });
    seen.add(name);
  }
  for (const x of s.extras) {
    if (!Object.values(x.name).some((n) => n.trim())) {
      out.push({ code: 'extra-name', at: x.id });
    }
  }
  const beds = sleepsIn(s.pitches);
  if (s.pitches.length && beds < s.capacity) out.push({ code: 'sleeps-less' });
  return out;
}

/** People the pitches in use sleep. */
export function sleepsIn(pitches: readonly CampPitch[]): number {
  return pitches.reduce((n, p) => n + (p.out ? 0 : p.sleeps), 0);
}

/**
 * Several alike at once: 8 tents for 4 from "T" are T1 to T8, or carry on
 * after the ones there are.
 */
export function addPitches(
  pitches: readonly CampPitch[],
  kind: PitchKind,
  count: number,
  sleeps: number,
  letter: string,
): readonly CampPitch[] {
  const used = new Set(pitches.map((p) => p.name.trim().toLowerCase()));
  const ids = new Set(pitches.map((p) => p.id));
  const out = [...pitches];
  let n = 1;
  for (let i = 0; i < count && out.length < MAX_PITCHES; i++) {
    while (used.has(`${letter}${n}`.toLowerCase())) n++;
    const name = `${letter}${n}`;
    let id = `p${out.length + 1}`;
    for (let k = out.length + 2; ids.has(id); k++) id = `p${k}`;
    used.add(name.toLowerCase());
    ids.add(id);
    out.push({ id, name, kind, sleeps, out: false });
  }
  return out;
}

// ---------------------------------------------------- what visitors see --

/** The settings a visitor gets: never the tents or the team's limits. */
export type PublicCampSite = Pick<
  CampSettings,
  | 'arrive'
  | 'leave'
  | 'quietFrom'
  | 'quietTo'
  | 'childUnder'
  | 'extras'
  | 'facilities'
  | 'included'
  | 'bring'
  | 'rules'
>;

/** A camp anyone can join. */
export interface PublicCamp {
  readonly id: string;
  readonly title: string;
  /** The first night. */
  readonly startsOn: string;
  readonly nights: number;
  readonly arrive: string;
  readonly leave: string;
  readonly story: Localized | null;
  readonly posterUrl: string | null;
  /** A person, for the whole stay; null: said on asking. */
  readonly adultMillimes: number | null;
  readonly childMillimes: number | null;
  readonly placesLeft: number;
  readonly bookable: boolean;
}

export interface PublicCamping {
  readonly site: PublicCampSite;
  readonly camps: readonly PublicCamp[];
}

/** `public_site()`'s `camping`, checked; null: not shown. */
export function readPublicCamping(raw: unknown): PublicCamping | null {
  if (!isObj(raw) || !isObj(raw['site'])) return null;
  const camps = Array.isArray(raw['camps'])
    ? (raw['camps'] as unknown[]).filter(isObj)
    : [];
  return {
    site: readCampSettings(raw['site']),
    camps: camps
      .filter(
        (c) =>
          typeof c['id'] === 'string' &&
          typeof c['startsOn'] === 'string' &&
          isDate(c['startsOn']),
      )
      .map((c) => ({
        id: c['id'] as string,
        title: str(c['title'], 120),
        startsOn: c['startsOn'] as string,
        nights: whole(c['nights'], 1, MAX_CAMP_NIGHTS) ?? 1,
        arrive: isClock(c['arrive']) ? c['arrive'] : '',
        leave: isClock(c['leave']) ? c['leave'] : '',
        story: isObj(c['story'])
          ? localized(c['story'], 2000, L('', '', ''))
          : null,
        posterUrl:
          typeof c['posterUrl'] === 'string' &&
          c['posterUrl'].startsWith('https://')
            ? c['posterUrl']
            : null,
        adultMillimes: whole(c['adultMillimes'], 0, MAX_CAMP_PRICE),
        childMillimes: whole(c['childMillimes'], 0, MAX_CAMP_PRICE),
        placesLeft: whole(c['placesLeft'], 0, 1000) ?? 0,
        bookable: c['bookable'] === true,
      })),
  };
}

/** The day a stay ends: one night from the 2nd is the 3rd. */
export function campEnds(startsOn: string, nights: number): string {
  return addDays(startsOn, nights);
}

// -------------------------------------------------------- booking a camp --

export interface CampBookingDraft {
  readonly campId: string;
  readonly adults: number;
  readonly children: number;
  readonly ownTent: boolean;
  /** How many of each extra, by its id. */
  readonly extras: Readonly<Record<string, number>>;
  readonly name: string;
  readonly phone: string;
  readonly note: string;
  readonly consent: boolean;
}

export type CampBookingProblem =
  | 'no-camp'
  | 'no-adult'
  | 'too-many'
  | 'missing-name'
  | 'bad-phone'
  | 'too-long'
  | 'no-consent';

export function campBookingProblems(
  d: CampBookingDraft,
  camp: PublicCamp | null,
): CampBookingProblem[] {
  const out: CampBookingProblem[] = [];
  if (!camp || !camp.bookable) out.push('no-camp');
  if (whole(d.adults, 1, MAX_CAMP_PARTY) === null) out.push('no-adult');
  const people = d.adults + d.children;
  if (
    whole(d.children, 0, MAX_CAMP_PARTY) === null ||
    people > MAX_CAMP_PARTY ||
    (camp && people > camp.placesLeft)
  ) {
    out.push('too-many');
  }
  if (!d.name.trim()) out.push('missing-name');
  if (!normalizePhone(d.phone)) out.push('bad-phone');
  if (d.name.trim().length > MAX_NAME || d.note.trim().length > MAX_NOTE) {
    out.push('too-long');
  }
  if (!d.consent) out.push('no-consent');
  return out;
}

/** What `book_camp` is sent. */
export interface CampBookingInput {
  readonly camp: string;
  readonly adults: number;
  readonly children: number;
  readonly ownTent: boolean;
  readonly extras: Readonly<Record<string, number>>;
  readonly name: string;
  readonly phone: string;
  readonly note: string;
  readonly lang: Lang;
}

export function campBookingInput(
  d: CampBookingDraft,
  lang: Lang,
): CampBookingInput {
  return {
    camp: d.campId,
    adults: d.adults,
    children: d.children,
    ownTent: d.ownTent,
    extras: Object.fromEntries(
      Object.entries(d.extras).filter(([, n]) => n > 0),
    ),
    name: d.name.trim(),
    phone: normalizePhone(d.phone) ?? d.phone.trim(),
    note: d.note.trim(),
    lang,
  };
}

/**
 * What a stay costs, or null as soon as one price in it isn't set: no
 * total is better than one that is too low. Children pay the adults'
 * price when they have none of their own.
 */
export function campTotal(
  price: {
    readonly adultMillimes: number | null;
    readonly childMillimes: number | null;
  },
  extras: readonly CampExtra[],
  chosen: {
    readonly adults: number;
    readonly children: number;
    readonly extras: Readonly<Record<string, number>>;
  },
): number | null {
  if (price.adultMillimes === null) return null;
  let total =
    chosen.adults * price.adultMillimes +
    chosen.children * (price.childMillimes ?? price.adultMillimes);
  for (const [id, n] of Object.entries(chosen.extras)) {
    if (n <= 0) continue;
    const each = extras.find((x) => x.id === id)?.priceMillimes ?? null;
    if (each === null) return null;
    total += n * each;
  }
  return total;
}

/** A camp booked: its reference is followed on the check page. */
export interface CampBooked {
  readonly ref: string;
  readonly people: number;
  readonly totalMillimes: number | null;
}
