import { isDate } from '../dates';
import type { Lang, Localized } from '../models';

/**
 * The public site's seasonal themes (ADR-0041). The owner picks one, or
 * lets the site follow the dates set for each. A theme changes colours, the
 * hero's decoration and a greeting; it never hides content.
 */
export const SEASON_IDS = [
  'none',
  'christmas',
  'new-year',
  'ramadan',
  'eid-al-fitr',
  'eid-al-adha',
  'hijri-new-year',
  'mawlid',
  'independence',
  'summer',
] as const;

export type SeasonId = (typeof SEASON_IDS)[number];

/** What is drawn over the hero. */
export type SeasonDecor =
  | 'sun'
  | 'fireworks'
  | 'lanterns'
  | 'stars'
  | 'crescent'
  | 'pattern'
  | 'flag'
  | 'waves'
  | 'garland';

/**
 * The season's small drawings, one line style for all (24 × 24, drawn in
 * `season-motifs.ts`): the greeting's badge, the ornament over each section
 * title, the footer. Tunisian where it can be: the fanous of Ramadan, the
 * baklawa of the Eid, the sheep of Aïd el-Kebir, the assida of the Mouled,
 * the jasmine of summer nights.
 */
export type MotifId =
  | 'palm'
  | 'sun'
  | 'jasmine'
  | 'pine'
  | 'bauble'
  | 'gift'
  | 'snowflake'
  | 'burst'
  | 'sparkle'
  | 'star'
  | 'crescent'
  | 'lantern'
  | 'baklawa'
  | 'sheep'
  | 'assida'
  | 'flag'
  | 'wave';

/** What floats over the page while the season runs. */
export type ParticleKind =
  'motes' | 'snow' | 'sparks' | 'stars' | 'confetti' | 'embers' | 'petals';

/** How much of it: the owner's choice on the Website page. */
export type ParticleLevel = 'off' | 'light' | 'lively';
export const PARTICLE_LEVELS: readonly ParticleLevel[] = [
  'off',
  'light',
  'lively',
];

export interface SeasonLook {
  readonly id: SeasonId;
  readonly name: Localized;
  /** Shown over the hero while the season is on; the owner can replace it. */
  readonly greeting: Localized;
  readonly decor: SeasonDecor;
  /** Three drawings, the first one the season's own. */
  readonly motifs: readonly [MotifId, MotifId, MotifId];
  readonly particles: ParticleKind;
  /** The hero sky, top to bottom. */
  readonly sky: readonly [string, string, string];
  /** Buttons and links. */
  readonly accent: string;
  /** Text on the accent. */
  readonly onAccent: string;
  /** The glow behind the sun, the lanterns, the fireworks. */
  readonly glow: string;
}

const L = (ar: string, fr: string, en: string): Localized => ({ ar, fr, en });

export const SEASONS: Readonly<Record<SeasonId, SeasonLook>> = {
  none: {
    id: 'none',
    name: L('غروب قابس', 'Coucher de soleil à Gabès', 'Gabès sunset'),
    greeting: L('', '', ''),
    decor: 'sun',
    motifs: ['palm', 'sun', 'jasmine'],
    particles: 'motes',
    sky: ['#2b1d3a', '#c2532a', '#f6b04a'],
    accent: '#b4460f',
    onAccent: '#ffffff',
    glow: '#ffd27a',
  },
  christmas: {
    id: 'christmas',
    name: L('عيد الميلاد', 'Noël', 'Christmas'),
    greeting: L('عيد ميلاد مجيد', 'Joyeux Noël', 'Merry Christmas'),
    decor: 'garland',
    motifs: ['pine', 'bauble', 'gift'],
    particles: 'snow',
    sky: ['#0b2a24', '#1d4d3f', '#8c2f2f'],
    accent: '#a8232d',
    onAccent: '#ffffff',
    glow: '#ffd98a',
  },
  'new-year': {
    id: 'new-year',
    name: L('رأس السنة', 'Nouvel An', 'New Year'),
    greeting: L('سنة سعيدة!', 'Bonne année !', 'Happy New Year!'),
    decor: 'fireworks',
    motifs: ['burst', 'sparkle', 'star'],
    particles: 'sparks',
    sky: ['#070b1f', '#1b2350', '#3b2f6b'],
    accent: '#86610f',
    onAccent: '#ffffff',
    glow: '#ffe08a',
  },
  ramadan: {
    id: 'ramadan',
    name: L('رمضان', 'Ramadan', 'Ramadan'),
    greeting: L('رمضان كريم', 'Ramadan Karim', 'Ramadan Kareem'),
    decor: 'lanterns',
    motifs: ['lantern', 'crescent', 'star'],
    particles: 'stars',
    sky: ['#0b1030', '#1f2a5c', '#4b3a78'],
    accent: '#865c00',
    onAccent: '#ffffff',
    glow: '#ffcf6b',
  },
  'eid-al-fitr': {
    id: 'eid-al-fitr',
    name: L('عيد الفطر', 'Aïd el-Fitr', 'Eid al-Fitr'),
    greeting: L('عيد مبروك', 'Aïd Mabrouk', 'Eid Mubarak'),
    decor: 'stars',
    motifs: ['baklawa', 'crescent', 'sparkle'],
    particles: 'confetti',
    sky: ['#3a2a5c', '#c0567d', '#f7c59f'],
    accent: '#a3305c',
    onAccent: '#ffffff',
    glow: '#ffe1b0',
  },
  'eid-al-adha': {
    id: 'eid-al-adha',
    name: L('عيد الأضحى', 'Aïd el-Kebir', 'Eid al-Adha'),
    greeting: L(
      'عيد أضحى مبارك',
      'Aïd el-Kebir Mabrouk',
      'Eid al-Adha Mubarak',
    ),
    decor: 'crescent',
    motifs: ['sheep', 'crescent', 'star'],
    particles: 'stars',
    sky: ['#0f3a2e', '#2f7a52', '#e3c26b'],
    accent: '#1f6b45',
    onAccent: '#ffffff',
    glow: '#f3df9a',
  },
  'hijri-new-year': {
    id: 'hijri-new-year',
    name: L('رأس السنة الهجرية', 'Nouvel An de l’Hégire', 'Islamic New Year'),
    greeting: L(
      'سنة هجرية سعيدة',
      'Bonne année de l’Hégire',
      'Happy Islamic New Year',
    ),
    decor: 'crescent',
    motifs: ['crescent', 'star', 'sparkle'],
    particles: 'stars',
    sky: ['#06263a', '#0f5e6e', '#7cc3b8'],
    accent: '#0b6a73',
    onAccent: '#ffffff',
    glow: '#d9f3ec',
  },
  mawlid: {
    id: 'mawlid',
    name: L('المولد النبوي', 'Mouled', 'Mawlid'),
    greeting: L('مولد مبارك', 'Mouled Mabrouk', 'Blessed Mawlid'),
    decor: 'pattern',
    motifs: ['assida', 'lantern', 'star'],
    particles: 'embers',
    sky: ['#123b2a', '#2b7a5b', '#f2e6c4'],
    accent: '#226c4c',
    onAccent: '#ffffff',
    glow: '#fff3cf',
  },
  independence: {
    id: 'independence',
    name: L('عيد الاستقلال', 'Fête de l’Indépendance', 'Independence Day'),
    greeting: L(
      'عيد استقلال سعيد',
      'Bonne fête de l’Indépendance',
      'Happy Independence Day',
    ),
    decor: 'flag',
    motifs: ['flag', 'star', 'jasmine'],
    particles: 'confetti',
    sky: ['#5a0b12', '#c8102e', '#f6d2d2'],
    accent: '#b30d28',
    onAccent: '#ffffff',
    glow: '#ffffff',
  },
  summer: {
    id: 'summer',
    name: L('الصيف', 'Été', 'Summer'),
    greeting: L(
      'صيف مغامرات!',
      'Un été d’aventures !',
      'A summer of adventure!',
    ),
    decor: 'waves',
    motifs: ['sun', 'wave', 'jasmine'],
    particles: 'petals',
    sky: ['#0a4f8a', '#1f9bd1', '#ffd36b'],
    accent: '#0b6aa8',
    onAccent: '#ffffff',
    glow: '#fff0a8',
  },
};

export function isSeasonId(v: unknown): v is SeasonId {
  return (SEASON_IDS as readonly unknown[]).includes(v);
}

/** A season and the days it runs, inclusive, `YYYY-MM-DD`. */
export interface SeasonWindow {
  readonly season: SeasonId;
  readonly from: string;
  readonly to: string;
}

export interface SiteTheme {
  /** `auto`: the window that holds today; `fixed`: always `fixed`. */
  readonly mode: 'auto' | 'fixed';
  readonly fixed: SeasonId;
  readonly windows: readonly SeasonWindow[];
  /** The owner's own greeting per season (empty means the built-in one). */
  readonly greetings: Partial<Record<SeasonId, Localized>>;
  /** A hero photo per season, replacing the usual one while it runs. */
  readonly heroImages: Partial<Record<SeasonId, string>>;
  /** The season's floating particles over the page. */
  readonly particles: ParticleLevel;
  /** The season's drawings by the greeting and the section titles. */
  readonly motifs: boolean;
}

export const MAX_SEASON_WINDOWS = 40;
/** A season longer than this is a typo (Ramadan and summer fit). */
export const MAX_SEASON_DAYS = 100;

/**
 * The season on `day` (`YYYY-MM-DD`, park time). In auto mode the window
 * that holds the day wins; when two do, the shorter one (an Eid inside
 * summer). No window: no season.
 */
export function activeSeason(theme: SiteTheme, day: string): SeasonId {
  if (theme.mode === 'fixed') return theme.fixed;
  let best: SeasonWindow | null = null;
  for (const w of theme.windows) {
    if (w.from <= day && day <= w.to) {
      if (!best || span(w) < span(best)) best = w;
    }
  }
  return best?.season ?? 'none';
}

function span(w: SeasonWindow): number {
  return Date.parse(w.to) - Date.parse(w.from);
}

export type SeasonWindowProblem = 'bad-date' | 'backwards' | 'too-long';

export function seasonWindowProblem(
  w: SeasonWindow,
): SeasonWindowProblem | null {
  if (!isDate(w.from) || !isDate(w.to) || !isSeasonId(w.season)) {
    return 'bad-date';
  }
  if (w.to < w.from) return 'backwards';
  if ((Date.parse(w.to) - Date.parse(w.from)) / 86_400_000 > MAX_SEASON_DAYS) {
    return 'too-long';
  }
  return null;
}

/** The greeting to show, the owner's first; empty when there is none. */
export function seasonGreeting(
  theme: SiteTheme,
  season: SeasonId,
  lang: Lang,
): string {
  const own = theme.greetings[season]?.[lang]?.trim();
  return own || SEASONS[season].greeting[lang];
}

/**
 * ESTIMATES of the coming year's dates, for the owner to start from. The
 * Hijri dates follow the moon and Tunisia's mufti announces them; the
 * owner corrects them when the announcement comes. Only 2027 is known
 * here; other years get the fixed-date seasons only.
 */
export function suggestedWindows(year: number): SeasonWindow[] {
  const fixed: SeasonWindow[] = [
    { season: 'christmas', from: `${year - 1}-12-18`, to: `${year - 1}-12-26` },
    { season: 'new-year', from: `${year - 1}-12-27`, to: `${year}-01-03` },
    { season: 'independence', from: `${year}-03-18`, to: `${year}-03-21` },
    { season: 'summer', from: `${year}-06-20`, to: `${year}-09-15` },
  ];
  const moon: Record<number, SeasonWindow[]> = {
    2027: [
      { season: 'ramadan', from: '2027-02-08', to: '2027-03-09' },
      { season: 'eid-al-fitr', from: '2027-03-10', to: '2027-03-12' },
      { season: 'eid-al-adha', from: '2027-05-16', to: '2027-05-19' },
      { season: 'hijri-new-year', from: '2027-06-05', to: '2027-06-07' },
      { season: 'mawlid', from: '2027-08-13', to: '2027-08-16' },
    ],
  };
  return [...fixed, ...(moon[year] ?? [])].sort((a, b) =>
    a.from.localeCompare(b.from),
  );
}
