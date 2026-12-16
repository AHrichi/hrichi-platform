import type { Lang, Localized } from '../models';
import { contrastRatio, looksLikeSafetyColour } from './sign-colours';
import type { SignLayout } from './sign-layout';
import {
  missingLangs,
  RULE_TOPICS,
  type RuleTopic,
  type SignDesign,
  type SignType,
  themeOf,
  TYPE_FRAMES,
} from './sign-model';
import { signSymbol } from './sign-symbols';
import { CAP_HEIGHT } from './sign-text';

/**
 * The norms behind each kind of sign, and the checks the editor runs live
 * (ADR-0035, signs addendum). They are guidance drawn from the public parts
 * of the standards, not a certification: the standards themselves, the
 * maker of the course and the inspector have the last word.
 */

export type NormId =
  | 'iso-7010'
  | 'iso-3864-1'
  | 'iso-3864-2'
  | 'iso-3864-4'
  | 'ansi-z535-2'
  | 'en-15567-1'
  | 'en-15567-2'
  | 'en-1176-7'
  | 'en-1838'
  | 'hse-signs'
  | 'wcag-2';

/** The norms shown with each type, most relevant first. */
export const TYPE_NORMS: Readonly<Record<SignType, readonly NormId[]>> = {
  'how-to': ['en-15567-2', 'en-15567-1', 'ansi-z535-2', 'wcag-2'],
  rules: ['en-15567-2', 'en-15567-1', 'iso-7010', 'ansi-z535-2', 'wcag-2'],
  prohibition: ['iso-7010', 'iso-3864-1', 'iso-3864-4', 'hse-signs', 'wcag-2'],
  mandatory: ['iso-7010', 'iso-3864-1', 'iso-3864-4', 'hse-signs', 'wcag-2'],
  warning: ['iso-7010', 'iso-3864-1', 'iso-3864-4', 'hse-signs', 'wcag-2'],
  hazard: ['iso-3864-2', 'ansi-z535-2', 'iso-7010', 'hse-signs', 'wcag-2'],
  emergency: ['iso-7010', 'iso-3864-1', 'en-1838', 'wcag-2'],
  fire: ['iso-7010', 'iso-3864-1', 'en-1838', 'wcag-2'],
  wayfinding: ['iso-7010', 'en-1838', 'en-15567-2', 'wcag-2'],
  notice: ['en-1176-7', 'ansi-z535-2', 'wcag-2'],
};

export type CheckLevel = 'pass' | 'warn' | 'fail' | 'info';

export type CheckId =
  | 'fits'
  | 'langs'
  | 'needs-symbol'
  | 'symbol-frame'
  | 'symbol-size'
  | 'message-size'
  | 'text-size'
  | 'signal-word'
  | 'signal-size'
  | 'signal-symbol'
  | 'contrast'
  | 'band-contrast'
  | 'colour-meaning'
  | 'arrow'
  | 'rules-topics'
  | 'element-marking'
  | 'photo'
  | 'numbers';

export interface SignCheck {
  readonly id: CheckId;
  readonly level: CheckLevel;
  readonly norm: NormId;
  /** Values for the message: sizes in mm, ratios, names. */
  readonly values: Readonly<Record<string, string | number>>;
}

/**
 * Smallest letter height (capital) for a warning sign read from `metres`,
 * after the UK HSE's table: 5 mm to 0.9 m, 9 mm to 1.8 m, 18 mm to 3.6 m,
 * 30 mm to 6 m, then the distance over 200.
 */
export function hseLetterMm(metres: number): number {
  if (metres <= 0.9) return 5;
  if (metres <= 1.8) return 9;
  if (metres <= 3.6) return 18;
  if (metres <= 6) return 30;
  return (metres * 1000) / 200;
}

/**
 * Letter height (capital) for reading text from `metres`, after ANSI
 * Z535.2 Annex B, Table B1: about the distance over 300 in favourable
 * conditions, over 145 in poor ones; never under its 0.4 cm suggestion.
 */
export function textLetterMm(metres: number, dim: boolean): number {
  return Math.max(4, (metres * 1000) / (dim ? 145 : 300));
}

/**
 * Distance factor z (ISO 3864-1 §3.2: distance over height). Escape and
 * fire signs follow EN 1838: 100 lit from outside. For other safety signs
 * ISO 3864-1 Annex A gives the value; the text is not public, so the app
 * uses 40, a cautious figure often quoted, and says so. Poor light halves it.
 */
export function distanceFactor(type: SignType, dim: boolean): number {
  const escape =
    type === 'emergency' || type === 'fire' || type === 'wayfinding';
  const z = escape ? 100 : 40;
  return dim ? z / 2 : z;
}

/** The symbol side needed for `metres`. */
export function symbolNeedMm(
  type: SignType,
  metres: number,
  dim: boolean,
): number {
  return (metres * 1000) / distanceFactor(type, dim);
}

const SAFETY_TYPES: ReadonlySet<SignType> = new Set([
  'prohibition',
  'mandatory',
  'warning',
  'hazard',
  'emergency',
  'fire',
]);

const r1 = (n: number) => Math.round(n * 10) / 10;

export interface CheckWords {
  /** The signal word in each language, to see none is missing. */
  readonly signal?: Localized;
}

/** Every check for a design as it is laid out now. */
export function checkSign(
  d: SignDesign,
  layout: SignLayout,
  words: CheckWords = {},
): SignCheck[] {
  const out: SignCheck[] = [];
  const add = (
    id: CheckId,
    level: CheckLevel,
    norm: NormId,
    values: Record<string, string | number> = {},
  ) => out.push({ id, level, norm, values });
  const m = layout.metrics;
  const dim = d.lighting === 'dim';
  const metres = d.viewingDistanceM;
  const safety = SAFETY_TYPES.has(d.type);
  const theme = themeOf(d);

  // Everything fits on the sheet.
  add('fits', m.fits ? 'pass' : 'fail', 'ansi-z535-2');

  // Every language shown has its words.
  const missing = new Set<Lang>();
  for (const l of missingLangs(d.title, d.langs)) missing.add(l);
  for (const s of d.steps) {
    const filled = d.langs.filter((l) => s.text[l].trim() !== '');
    if (filled.length > 0)
      for (const l of missingLangs(s.text, d.langs)) missing.add(l);
  }
  const bodyFilled = d.langs.filter((l) => d.body[l].trim() !== '');
  if (bodyFilled.length > 0)
    for (const l of missingLangs(d.body, d.langs)) missing.add(l);
  add('langs', missing.size === 0 ? 'pass' : 'warn', 'iso-3864-1', {
    langs: [...missing].join(','),
  });

  // Symbols: a safety sign has one, in the frame its type uses.
  const symbols = d.symbols
    .map((id) => signSymbol(id))
    .filter((s) => s !== null);
  if (safety || d.type === 'wayfinding') {
    add('needs-symbol', symbols.length > 0 ? 'pass' : 'fail', 'iso-7010');
  }
  const allowed = TYPE_FRAMES[d.type];
  const wrong = symbols.filter((s) => !allowed.includes(s.frame));
  if (symbols.length > 0) {
    add('symbol-frame', wrong.length === 0 ? 'pass' : 'fail', 'iso-3864-1', {
      symbols: wrong.map((s) => s.id).join(','),
    });
  }

  // Size against distance.
  if (symbols.length > 0) {
    const need = symbolNeedMm(d.type, metres, dim);
    add(
      'symbol-size',
      m.symbolMm >= need ? 'pass' : safety ? 'fail' : 'warn',
      d.type === 'emergency' || d.type === 'fire' || d.type === 'wayfinding'
        ? 'en-1838'
        : 'iso-3864-1',
      {
        have: r1(m.symbolMm),
        need: r1(need),
        metres,
        z: distanceFactor(d.type, dim),
      },
    );
  }
  if (m.bodyMm > 0) {
    // The main message of a safety sign must be read from the distance;
    // board text is read close up and only warns.
    const capMain =
      (safety ? Math.max(m.titleMm, m.bodyMm) : m.bodyMm) * CAP_HEIGHT;
    if (safety) {
      const need = hseLetterMm(metres);
      // Guidance tables (HSE, ANSI), not a requirement of ISO 3864: a warning.
      // The symbol carries the message; its size (ISO 3864-1) is the failure.
      add('message-size', capMain >= need ? 'pass' : 'warn', 'hse-signs', {
        have: r1(capMain),
        need: r1(need),
        metres,
      });
    }
    const cap = m.bodyMm * CAP_HEIGHT;
    const need = textLetterMm(metres, dim);
    add('text-size', cap >= need ? 'pass' : 'warn', 'ansi-z535-2', {
      have: r1(cap),
      need: r1(need),
      metres,
    });
  }

  // The signal word panel (ISO 3864-2, ANSI Z535.2).
  if (d.type === 'hazard') {
    const lacking = d.signalWord
      ? d.langs.filter((l) => !(words.signal?.[l] ?? '').trim())
      : [];
    add(
      'signal-word',
      d.signalWord && lacking.length === 0 ? 'pass' : 'fail',
      'iso-3864-2',
      {
        langs: lacking.join(','),
      },
    );
    if (d.signalWord && d.signalWord !== 'notice') {
      const hazardSign = symbols.some(
        (s) => s.frame !== 'info' && s.frame !== 'safe',
      );
      add('signal-symbol', hazardSign ? 'pass' : 'warn', 'iso-3864-2');
    }
  }
  if (d.signalWord && m.signalMm > 0 && m.bodyMm > 0) {
    // The signal word at least half as tall again as the message's capitals.
    const need = m.bodyMm * CAP_HEIGHT * 1.5;
    const have = m.signalMm * CAP_HEIGHT;
    add('signal-size', have >= need ? 'pass' : 'warn', 'ansi-z535-2', {
      have: r1(have),
      need: r1(need),
    });
  }

  // Contrast (WCAG 2 ratio; 3:1 is the bar for text 18 pt or larger).
  const large = (mm: number) => mm >= 6.35;
  const ratio = contrastRatio(theme.ink, theme.paper);
  const needText = large(m.bodyMm) ? 3 : 4.5;
  add('contrast', ratio >= needText ? 'pass' : 'fail', 'wcag-2', {
    ratio: r1(ratio),
    need: needText,
  });
  if (
    m.titleMm > 0 &&
    (d.type === 'how-to' || d.type === 'rules' || d.type === 'notice')
  ) {
    const band = contrastRatio(theme.band, theme.bandInk);
    const needBand = large(m.titleMm) ? 3 : 4.5;
    add('band-contrast', band >= needBand ? 'pass' : 'fail', 'wcag-2', {
      ratio: r1(band),
      need: needBand,
    });
  }

  // A venue colour that borrows a safety colour's meaning.
  if (d.theme === 'custom') {
    const like = looksLikeSafetyColour(d.customColour);
    add('colour-meaning', like ? 'warn' : 'pass', 'iso-3864-1', {
      colour: like ?? '',
    });
  }

  // Directions: an arrow, on the side it points to (ISO 7010 with ISO 3864-1).
  const arrows = d.symbols
    .map((id, i) => ({ id, i }))
    .filter((x) => x.id.includes('-arrow-'));
  if (d.type === 'wayfinding' || d.type === 'emergency') {
    const others = d.symbols
      .map((id, i) => ({ id, i }))
      .filter((x) => !x.id.includes('-arrow-'));
    if (arrows.length === 0) {
      add('arrow', d.type === 'wayfinding' ? 'warn' : 'info', 'iso-7010');
    } else {
      const badSide = arrows.some(({ id, i }) => {
        const leftward = /-arrow-(left|up-left|down-left)$/.test(id);
        const rightward = /-arrow-(right|up-right|down-right)$/.test(id);
        if (others.length === 0 || d.symbolPlace !== 'top') return false;
        if (leftward) return others.some((o) => o.i < i);
        if (rightward) return others.some((o) => o.i > i);
        return false;
      });
      add('arrow', badSide ? 'warn' : 'pass', 'iso-7010');
    }
  }

  // A rules board covers what EN 15567-2 asks participants be told.
  if (d.type === 'rules') {
    const covered = new Set<RuleTopic>();
    for (const s of d.steps) {
      if (s.topic && d.langs.some((l) => s.text[l].trim() !== ''))
        covered.add(s.topic);
    }
    const lacking = RULE_TOPICS.filter((t) => !covered.has(t));
    add('rules-topics', lacking.length === 0 ? 'pass' : 'warn', 'en-15567-2', {
      topics: lacking.join(','),
    });
  }

  // An element's board: its number and difficulty (EN 15567-1 §6).
  if (d.subject?.kind === 'element' || d.templateId.startsWith('element-')) {
    add('element-marking', 'info', 'en-15567-1');
  }

  // A photo on a safety sign competes with its symbol.
  if (d.photo && safety) add('photo', 'warn', 'iso-3864-1');

  // Phone numbers to check locally.
  if (
    d.templateId === 'emergency-phone' ||
    d.templateId === 'playground-board'
  ) {
    add(
      'numbers',
      'info',
      d.templateId === 'playground-board' ? 'en-1176-7' : 'iso-7010',
    );
  }

  return out;
}

/** The worst level among the checks: what the editor's badge shows. */
export function worstCheck(checks: readonly SignCheck[]): CheckLevel {
  if (checks.some((c) => c.level === 'fail')) return 'fail';
  if (checks.some((c) => c.level === 'warn')) return 'warn';
  return 'pass';
}
