import type { Lang, Localized } from '../models';
import {
  INK,
  inkOn,
  isHex,
  normalHex,
  PAPER,
  SAFETY_COLOURS,
  type SafetyColour,
} from './sign-colours';
import { clampSide, presetOf, type SignSizeId } from './sign-sizes';
import { signSymbol, type SymbolFrame } from './sign-symbols';

/**
 * A sign the owner designs for the park (ADR-0035, signs addendum): a how-to
 * board for a game, a safety sign, the rules at the entrance, a direction.
 * Kept on the phone (IndexedDB `gabes-signs`); nothing goes to the server.
 */

export type SignType =
  /** How to use a game or ride: numbered steps. */
  | 'how-to'
  /** The rules board at the entrance or a course (EN 15567-2). */
  | 'rules'
  /** ISO 7010 prohibition sign with its supplementary text. */
  | 'prohibition'
  /** ISO 7010 mandatory action sign. */
  | 'mandatory'
  /** ISO 7010 warning sign. */
  | 'warning'
  /** A signal word panel (danger, warning, caution) with sign and text. */
  | 'hazard'
  /** Safe condition: first aid, exits, the assembly point. */
  | 'emergency'
  /** Fire equipment. */
  | 'fire'
  /** Directions round the park. */
  | 'wayfinding'
  /** General information: hours, prices, a notice. */
  | 'notice';

export const SIGN_TYPES: readonly SignType[] = [
  'how-to',
  'rules',
  'hazard',
  'prohibition',
  'mandatory',
  'warning',
  'emergency',
  'fire',
  'wayfinding',
  'notice',
];

/**
 * ISO 3864-2's signal words, most severe first; `notice` is ANSI Z535's
 * word for practices not related to injury.
 */
export type SignalWord = 'danger' | 'warning' | 'caution' | 'notice';

export const SIGNAL_WORDS: readonly SignalWord[] = [
  'danger',
  'warning',
  'caution',
  'notice',
];

/** The panel's colour and text colour for each word (ISO 3864-2 / ANSI). */
export const SIGNAL_COLOURS: Readonly<
  Record<SignalWord, { fill: SafetyColour; ink: SafetyColour }>
> = {
  danger: { fill: 'red', ink: 'white' },
  warning: { fill: 'orange', ink: 'black' },
  caution: { fill: 'yellow', ink: 'black' },
  notice: { fill: 'blue', ink: 'white' },
};

/** Languages side by side in columns, or one under the other. */
export type SignArrangement = 'stacked' | 'columns';
/** Where the symbols sit. */
export type SymbolPlace = 'top' | 'left' | 'right';
export type TextAlign = 'start' | 'center';
export type LogoCorner =
  'top-start' | 'top-end' | 'bottom-start' | 'bottom-end';
/**
 * How the sign is seen: `normal` (daylight, good light, a clear view) or
 * `dim` (poor light, glare, people moving past). The size rules ask more
 * of a sign seen in `dim` conditions.
 */
export type SignLighting = 'normal' | 'dim';

/**
 * What EN 15567-2:2015 asks participants be told (§5, the briefing in
 * §6.2.3 and §6.2.4, the trial course in §6.3.2); a rules board covers
 * them in writing. See `sign-norms.ts`.
 */
export type RuleTopic =
  | 'activity'
  | 'safety-instructions'
  | 'limits'
  | 'instructors'
  | 'equipment'
  | 'stay-clipped'
  | 'supervision'
  | 'trial'
  | 'markings'
  | 'emergency';

export const RULE_TOPICS: readonly RuleTopic[] = [
  'activity',
  'limits',
  'safety-instructions',
  'equipment',
  'trial',
  'stay-clipped',
  'supervision',
  'markings',
  'instructors',
  'emergency',
];

export interface SignStep {
  readonly text: Localized;
  /** What the line covers, on a rules board; it lets the norm check see it. */
  readonly topic?: RuleTopic;
}

/** The colour scheme: chosen among those the sign's type allows. */
export type SignThemeId =
  'plain' | 'safety' | 'blue' | 'neutral' | 'green' | 'red' | 'custom';

export interface SignTheme {
  /** The title band. */
  readonly band: string;
  readonly bandInk: string;
  readonly paper: string;
  readonly ink: string;
  /** Number discs on the steps. */
  readonly accent: string;
  readonly accentInk: string;
}

export interface SignImageRef {
  /** Key of the image in the phone's sign database. */
  readonly imageId: string;
  /** Width over height, so the layout can keep its shape. */
  readonly aspect: number;
}

export interface SignDesign {
  readonly v: 1;
  readonly id: string;
  readonly name: string;
  readonly type: SignType;
  readonly templateId: string;
  /** The game or ride it is for, if any. */
  readonly subject: {
    readonly kind: 'activity' | 'element' | 'game-kind';
    readonly id: string;
  } | null;
  readonly widthMm: number;
  readonly heightMm: number;
  /** Languages shown, in this order (1 to 3). */
  readonly langs: readonly Lang[];
  readonly arrangement: SignArrangement;
  readonly align: TextAlign;
  readonly symbolPlace: SymbolPlace;
  /** 0.6 to 1.4: how big the symbols are against the space they're given. */
  readonly symbolScale: number;
  readonly signalWord: SignalWord | null;
  readonly symbols: readonly string[];
  readonly title: Localized;
  readonly body: Localized;
  readonly steps: readonly SignStep[];
  readonly numbered: boolean;
  readonly footer: Localized;
  readonly theme: SignThemeId;
  /** For the `custom` theme: the band colour (the venue's own). */
  readonly customColour: string;
  readonly logo: (SignImageRef & { readonly corner: LogoCorner }) | null;
  readonly photo: SignImageRef | null;
  /** How far away people read it, in metres. */
  readonly viewingDistanceM: number;
  readonly lighting: SignLighting;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export const MAX_SYMBOLS = 6;
export const MAX_STEPS = 14;
export const EMPTY_TEXT: Localized = { ar: '', fr: '', en: '' };

/** What each type expects of its symbols' frames. */
export const TYPE_FRAMES: Readonly<Record<SignType, readonly SymbolFrame[]>> = {
  'how-to': ['info', 'mandatory', 'prohibition', 'warning', 'safe'],
  rules: ['mandatory', 'prohibition', 'warning', 'info'],
  prohibition: ['prohibition'],
  mandatory: ['mandatory'],
  warning: ['warning'],
  hazard: ['warning', 'prohibition', 'mandatory'],
  emergency: ['safe'],
  fire: ['fire'],
  wayfinding: ['info', 'safe'],
  notice: ['info', 'safe'],
};

/** The themes each type may use: "colours within the norm". */
export const TYPE_THEMES: Readonly<Record<SignType, readonly SignThemeId[]>> = {
  'how-to': ['blue', 'neutral', 'custom'],
  rules: ['blue', 'neutral', 'custom'],
  prohibition: ['plain', 'safety'],
  mandatory: ['plain', 'safety'],
  warning: ['plain', 'safety'],
  hazard: ['plain'],
  emergency: ['green'],
  fire: ['red'],
  wayfinding: ['neutral', 'blue', 'green', 'custom'],
  notice: ['neutral', 'blue', 'custom'],
};

/** The safety colour a safety sign's `safety` theme fills its text panel with. */
const TYPE_SAFETY: Partial<Record<SignType, SafetyColour>> = {
  prohibition: 'red',
  mandatory: 'blue',
  warning: 'yellow',
  emergency: 'green',
  fire: 'red',
};

const hex = (c: SafetyColour) => SAFETY_COLOURS[c].hex;

/** The colours a design is drawn in. */
export function themeOf(
  design: Pick<SignDesign, 'type' | 'theme' | 'customColour'>,
): SignTheme {
  const plain: SignTheme = {
    band: INK,
    bandInk: PAPER,
    paper: PAPER,
    ink: INK,
    accent: INK,
    accentInk: PAPER,
  };
  switch (design.theme) {
    case 'safety': {
      const c = TYPE_SAFETY[design.type] ?? 'black';
      const ink = c === 'yellow' ? INK : PAPER;
      return {
        band: hex(c),
        bandInk: ink,
        paper: hex(c),
        ink,
        accent: ink,
        accentInk: hex(c),
      };
    }
    case 'blue':
      return { ...plain, band: hex('blue'), accent: hex('blue') };
    case 'green':
      return { ...plain, band: hex('green'), accent: hex('green') };
    case 'red':
      return { ...plain, band: hex('red'), accent: hex('red') };
    case 'custom': {
      const c = isHex(design.customColour)
        ? normalHex(design.customColour)
        : INK;
      // The band's text is black or white, whichever the venue's colour
      // reads better against; the checks flag a colour too pale for either.
      const bandInk = inkOn(c);
      return { ...plain, band: c, bandInk, accent: c, accentInk: bandInk };
    }
    case 'neutral':
    case 'plain':
    default:
      return plain;
  }
}

/** Whether a type carries a signal word panel. */
export function hasSignalPanel(
  design: Pick<SignDesign, 'type' | 'signalWord'>,
): boolean {
  return design.signalWord !== null;
}

/**
 * A design made safe to draw: sizes in range, languages known and unique,
 * symbols known and not too many, a theme the type allows. Used on every
 * design read back from storage or a file.
 */
export function normalizeDesign(d: SignDesign): SignDesign {
  const langs = [...new Set(d.langs)].filter(
    (l): l is Lang => l === 'ar' || l === 'fr' || l === 'en',
  );
  const themes = TYPE_THEMES[d.type] ?? ['neutral'];
  return {
    ...d,
    widthMm: clampSide(d.widthMm),
    heightMm: clampSide(d.heightMm),
    langs: langs.length > 0 ? langs : ['ar'],
    symbols: d.symbols
      .filter((id) => signSymbol(id) !== null)
      .slice(0, MAX_SYMBOLS),
    steps: d.steps.slice(0, MAX_STEPS),
    symbolScale: Math.min(1.4, Math.max(0.6, d.symbolScale || 1)),
    viewingDistanceM: Math.min(100, Math.max(0.5, d.viewingDistanceM || 3)),
    theme: themes.includes(d.theme) ? d.theme : (themes[0] as SignThemeId),
  };
}

/** The preset the design's size matches, or null for a custom size. */
export function sizeIdOf(
  d: Pick<SignDesign, 'widthMm' | 'heightMm'>,
): SignSizeId | null {
  return presetOf(d.widthMm, d.heightMm);
}

/** Moves one item of a list from one place to another. */
export function moveItem<T>(list: readonly T[], from: number, to: number): T[] {
  const out = [...list];
  if (from < 0 || from >= out.length) return out;
  const [item] = out.splice(from, 1);
  out.splice(Math.max(0, Math.min(out.length, to)), 0, item as T);
  return out;
}

/** A text with the languages it lacks among those shown. */
export function missingLangs(text: Localized, langs: readonly Lang[]): Lang[] {
  return langs.filter((l) => text[l].trim() === '');
}
