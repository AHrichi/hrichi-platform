import type { ModeId } from '../match/log';
import type { ProgressEntry } from '../progress/progression';

/**
 * Themes (ADR-0033) are data: when they run, the app's look (a design
 * system look), the gear's LED colours and sound pack for the venue hub,
 * the modes they feature and the limited badge a game during them earns.
 * Dates are the venue's local days, `MM-DD` every year or a full date for
 * holidays that follow the moon; the venue confirms those each year.
 */
export type ThemeLook =
  | 'halloween'
  | 'festive'
  | 'summer'
  | 'ramadan'
  | 'circus'
  | 'neon'
  | 'space'
  | 'jungle';
export type LedColour =
  'red' | 'blue' | 'green' | 'orange' | 'gold' | 'white' | 'violet' | 'teal';

export interface ThemeWindow {
  /** `MM-DD` (every year) or `YYYY-MM-DD` (that year only). */
  readonly from: string;
  /** Inclusive, same form as `from`. */
  readonly to: string;
}

export interface Theme {
  readonly id: string;
  readonly look: ThemeLook;
  readonly leds: readonly LedColour[];
  readonly sounds: string;
  readonly modes: readonly ModeId[];
  readonly windows: readonly ThemeWindow[];
  /** Late sessions: the venue may stay open later (Ramadan nights). */
  readonly lateUntil: number | null;
}

/** Earlier entries win when two themes overlap. */
export const THEMES: readonly Theme[] = [
  {
    id: 'ramadan',
    look: 'ramadan',
    leds: ['violet', 'gold'],
    sounds: 'calm',
    modes: ['team-deathmatch'],
    // Estimated; the venue confirms after the moon sighting.
    windows: [{ from: '2027-02-08', to: '2027-03-09' }],
    lateUntil: 1,
  },
  {
    id: 'eid',
    look: 'festive',
    leds: ['gold', 'white'],
    sounds: 'festive',
    modes: ['free-for-all', 'team-deathmatch'],
    windows: [
      { from: '2027-03-10', to: '2027-03-12' },
      { from: '2027-05-16', to: '2027-05-19' },
    ],
    lateUntil: null,
  },
  {
    id: 'halloween',
    look: 'halloween',
    leds: ['green', 'orange'],
    sounds: 'spooky',
    modes: ['infection'],
    windows: [{ from: '10-24', to: '11-02' }],
    lateUntil: null,
  },
  {
    id: 'new-year',
    look: 'festive',
    leds: ['gold', 'white'],
    sounds: 'countdown',
    modes: ['free-for-all'],
    windows: [{ from: '12-26', to: '01-03' }],
    lateUntil: null,
  },
  {
    id: 'summer',
    look: 'summer',
    leds: ['teal', 'orange'],
    sounds: 'summer',
    modes: ['team-deathmatch', 'free-for-all'],
    windows: [{ from: '07-01', to: '08-31' }],
    lateUntil: null,
  },
  {
    id: 'back-to-school',
    look: 'summer',
    leds: ['blue', 'white'],
    sounds: 'standard',
    modes: ['team-deathmatch'],
    windows: [{ from: '09-10', to: '09-30' }],
    lateUntil: null,
  },
];

/**
 * What the removable arena can be dressed as (ADR-0070). They have no dates:
 * a manager picks one for an event, or for as long as the arena wears it,
 * and it then goes before the calendar's theme. Nobody wins a limited badge
 * for them, since they come back whenever someone likes.
 */
export const ARENA_THEME_IDS = ['circus', 'neon', 'space', 'jungle'] as const;
export type ArenaThemeId = (typeof ARENA_THEME_IDS)[number];

const undated = { windows: [], lateUntil: null } as const;
export const ARENA_THEMES: Readonly<
  Record<ArenaThemeId, Theme & { readonly id: ArenaThemeId }>
> = {
  circus: {
    ...undated,
    id: 'circus',
    look: 'circus',
    leds: ['red', 'gold'],
    sounds: 'circus',
    modes: ['team-deathmatch'],
  },
  neon: {
    ...undated,
    id: 'neon',
    look: 'neon',
    leds: ['violet', 'teal'],
    sounds: 'neon',
    modes: ['free-for-all', 'team-deathmatch'],
  },
  space: {
    ...undated,
    id: 'space',
    look: 'space',
    leds: ['blue', 'white'],
    sounds: 'space',
    modes: ['team-deathmatch'],
  },
  jungle: {
    ...undated,
    id: 'jungle',
    look: 'jungle',
    leds: ['green', 'orange'],
    sounds: 'jungle',
    modes: ['infection'],
  },
};

export const isArenaTheme = (id: string | null): id is ArenaThemeId =>
  (ARENA_THEME_IDS as readonly (string | null)[]).includes(id);

function inWindow(day: string, w: ThemeWindow): boolean {
  if (w.from.length === 10) return day >= w.from && day <= w.to;
  const md = day.slice(5);
  // A window across New Year runs from `from` to the end of December, then
  // from January to `to`.
  return w.from <= w.to
    ? md >= w.from && md <= w.to
    : md >= w.from || md <= w.to;
}

/** The theme on a local day, if any. */
export function themeOn(
  day: string,
  themes: readonly Theme[] = THEMES,
): Theme | null {
  return themes.find((t) => t.windows.some((w) => inWindow(day, w))) ?? null;
}

/** The next theme to start after a local day, within a year. */
export function nextTheme(
  day: string,
  themes: readonly Theme[] = THEMES,
): { readonly theme: Theme; readonly day: string } | null {
  const start = Date.parse(`${day}T12:00:00Z`);
  const current = themeOn(day, themes);
  for (let i = 1; i <= 366; i++) {
    const next = new Date(start + i * 86_400_000).toISOString().slice(0, 10);
    const theme = themeOn(next, themes);
    if (theme && theme !== current) return { theme, day: next };
  }
  return null;
}

export interface LimitedBadge {
  /** `theme:<id>:<year>`: one per theme and year. */
  readonly id: string;
  readonly themeId: string;
  readonly year: number;
  readonly earnedAt: string;
  readonly matchId: string;
}

/**
 * Limited badges: a game during a theme earns its badge for that year.
 * They can't be bought or earned later, which is what makes them worth
 * showing; they add no XP, so missing one costs nothing but the badge.
 */
export function limitedBadges(
  entries: readonly ProgressEntry[],
  localDayOf: (at: string) => string,
  themes: readonly Theme[] = THEMES,
): LimitedBadge[] {
  const earned = new Map<string, LimitedBadge>();
  for (const e of [...entries].sort((a, b) => a.at.localeCompare(b.at))) {
    const day = localDayOf(e.at);
    const theme = themeOn(day, themes);
    if (!theme) continue;
    const year = Number(day.slice(0, 4));
    const id = `theme:${theme.id}:${year}`;
    if (!earned.has(id)) {
      earned.set(id, {
        id,
        themeId: theme.id,
        year,
        earnedAt: e.at,
        matchId: e.matchId,
      });
    }
  }
  return [...earned.values()];
}
