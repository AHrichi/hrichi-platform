import type { Lang, Localized } from '../models';
import { GUIDES, type Guide } from './guides';
import { KNOTS, TIED_GROUPS, type Knot } from './knots';

/**
 * Every guide the team can follow, in one shape (ADR-0040): a safety guide
 * or a knot or gear card becomes a procedure with what to wear, what to
 * check before, the steps, the checks after and what never to do. The
 * guides hub searches them and the step runner walks any of them, so
 * anyone can do a task they haven't done before.
 *
 * The words are the cards' own: nothing here adds a value or a rule.
 */
export type ProcedureKind = 'safety' | 'knot' | 'gear';

export interface Procedure {
  /** The guide's or the card's own id. */
  readonly id: string;
  readonly kind: ProcedureKind;
  readonly title: Localized;
  readonly use: Localized;
  readonly wear: readonly Localized[];
  readonly before: readonly Localized[];
  readonly steps: readonly Localized[];
  /** What to look at once it is done, before trusting it. */
  readonly check: readonly Localized[];
  readonly never: readonly Localized[];
  /** Every guide and card stays a draft in a language until the owner approves it there. */
  readonly needsApproval: boolean;
  /** The page with the whole card: pictures, videos, look-alikes. */
  readonly page: string;
}

function fromGuide(g: Guide): Procedure {
  return {
    id: g.id,
    kind: 'safety',
    title: g.title,
    use: g.use,
    wear: g.wear,
    before: g.before,
    steps: g.steps,
    check: [],
    never: g.never,
    needsApproval: true,
    page: `/guides/safety/${g.id}`,
  };
}

function fromKnot(k: Knot): Procedure {
  return {
    id: k.id,
    kind: TIED_GROUPS.has(k.group) ? 'knot' : 'gear',
    title: k.name,
    use: k.use,
    wear: [],
    // "When to reach for it" is context, not a check: the runner shows it
    // with the title. The card's limits are things to know before starting.
    before: k.limits ?? [],
    steps: k.steps,
    check: k.check,
    never: k.never,
    needsApproval: true,
    page: `/guides/knots/${k.id}`,
  };
}

/** Every guide with steps: the safety guides, then the knot and gear cards. */
export const PROCEDURES: readonly Procedure[] = [
  ...GUIDES.map(fromGuide),
  ...KNOTS.filter((k) => k.steps.length > 0).map(fromKnot),
];

export function procedureById(id: string): Procedure | undefined {
  return PROCEDURES.find((p) => p.id === id);
}

/**
 * Text folded for search: case, Latin accents, Arabic short vowels and
 * tatweel, the forms of alef, final yeh and teh marbuta, Arabic-Indic
 * digits. So "echelle" finds "Échelle" and "سلم" finds "سُلّم".
 */
export function foldForSearch(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u064b-\u065f\u0670\u0640]/g, '')
    .replace(/[\u0622\u0623\u0625\u0671]/g, '\u0627')
    .replace(/\u0649/g, '\u064a')
    .replace(/\u0629/g, '\u0647')
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[’'`]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const ALL: readonly Lang[] = ['ar', 'fr', 'en'];

function textsOf(p: Procedure, field: keyof Procedure): string {
  const value = p[field];
  const list = (Array.isArray(value) ? value : [value]) as Localized[];
  return foldForSearch(
    list.flatMap((l) => ALL.map((lang) => l[lang])).join(' '),
  );
}

/** Folded text of each procedure, built on the first search. */
let index: readonly { p: Procedure; title: string; rest: string }[] | null =
  null;

function searchIndex() {
  index ??= PROCEDURES.map((p) => ({
    p,
    title: textsOf(p, 'title'),
    rest: [
      textsOf(p, 'use'),
      textsOf(p, 'steps'),
      textsOf(p, 'before'),
      textsOf(p, 'wear'),
      textsOf(p, 'check'),
    ].join(' '),
  }));
  return index;
}

/**
 * The procedures matching every word of `query`, in any of the three
 * languages (a crew member may know a word only in French). Title matches
 * come first; ties keep the hub's order.
 */
export function searchProcedures(query: string): readonly Procedure[] {
  const words = foldForSearch(query).split(' ').filter(Boolean);
  if (words.length === 0) return [];
  return searchIndex()
    .map((e, order) => {
      const all = `${e.title} ${e.rest}`;
      if (!words.every((w) => all.includes(w))) return null;
      const inTitle = words.filter((w) => e.title.includes(w)).length;
      return { p: e.p, inTitle, order };
    })
    .filter((x) => x !== null)
    .sort((a, b) => b.inTitle - a.inTitle || a.order - b.order)
    .map((x) => x.p);
}

/** Where the runner is: getting ready, a step (0-based), the checks, done. */
export type RunStage =
  | { readonly at: 'ready' }
  | { readonly at: 'step'; readonly index: number }
  | { readonly at: 'check' }
  | { readonly at: 'done' };

/** The things to tick before the first step: what to wear, then the checks. */
export function readyList(p: Procedure): readonly Localized[] {
  return [...p.wear, ...p.before];
}

/** The next stage. A guide with nothing to tick skips that stage. */
export function nextStage(p: Procedure, s: RunStage): RunStage {
  switch (s.at) {
    case 'ready':
      return p.steps.length > 0 ? { at: 'step', index: 0 } : afterSteps(p);
    case 'step':
      return s.index + 1 < p.steps.length
        ? { at: 'step', index: s.index + 1 }
        : afterSteps(p);
    case 'check':
    case 'done':
      return { at: 'done' };
  }
}

/** The stage before, for Back. */
export function previousStage(p: Procedure, s: RunStage): RunStage {
  switch (s.at) {
    case 'ready':
      return s;
    case 'step':
      return s.index > 0 ? { at: 'step', index: s.index - 1 } : { at: 'ready' };
    case 'check':
      return p.steps.length > 0
        ? { at: 'step', index: p.steps.length - 1 }
        : { at: 'ready' };
    case 'done':
      return p.check.length > 0
        ? { at: 'check' }
        : previousStage(p, { at: 'check' });
  }
}

function afterSteps(p: Procedure): RunStage {
  return p.check.length > 0 ? { at: 'check' } : { at: 'done' };
}

/** How far along, 0 to 1: ready is 0, each step and the checks count one. */
export function runProgress(p: Procedure, s: RunStage): number {
  const total = p.steps.length + (p.check.length > 0 ? 1 : 0);
  if (total === 0 || s.at === 'done') return 1;
  if (s.at === 'ready') return 0;
  if (s.at === 'step') return s.index / total;
  return p.steps.length / total;
}
