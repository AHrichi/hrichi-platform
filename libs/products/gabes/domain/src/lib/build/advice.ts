import * as v from 'valibot';
import type { AssistantProfile } from '@ah/shared/assistant';

/**
 * "Suggest fixes" (ADR-0037): when a cable or a palm raises a problem, the
 * assistant Worker picks from a FIXED list of options and says, in a
 * sentence each, why they fit. It never gives a number: the app works out
 * every option's effect itself, and the owner decides. No tools, and the
 * state sent is the problem's facts only.
 */

export const CABLE_OPTIONS = [
  'more-sag',
  'stronger-cable',
  'split-span',
  'raise-high-anchor',
  'lower-low-anchor',
  'lighter-rider-limit',
  'check-inputs',
] as const;
export type CableOption = (typeof CABLE_OPTIONS)[number];

export const PALM_OPTIONS = [
  'lower-attachment',
  'add-backstay',
  'share-between-palms',
  'steel-post',
  'pull-test',
  'arborist-assessment',
  'fix-defect-first',
  'move-element',
] as const;
export type PalmOption = (typeof PALM_OPTIONS)[number];

export type AdviceOption = CableOption | PalmOption;

const num = (max: number) =>
  v.pipe(v.number(), v.minValue(-max), v.maxValue(max));

/** The facts sent with a request: numbers and fixed codes, never free text. */
export const AdviceContextSchema = v.variant('subject', [
  v.object({
    subject: v.literal('cable'),
    spanM: num(1000),
    sagM: num(100),
    sagRatio: num(1),
    largestKn: num(10_000),
    factorAchieved: v.nullable(num(1000)),
    requiredFactor: num(100),
    minClearanceM: num(1000),
    problems: v.array(
      v.picklist([
        'below-required-factor',
        'no-clearance',
        'deep-sag',
        'no-breaking-load',
      ]),
    ),
  }),
  v.object({
    subject: v.literal('palm'),
    heightM: v.nullable(num(100)),
    attachHeightM: v.nullable(num(100)),
    leanDeg: v.nullable(num(90)),
    horizontalKn: num(10_000),
    baseMomentKnm: num(100_000),
    elements: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(50)),
    state: v.picklist([
      'not-verified',
      'signed',
      'over-accepted',
      'assessment-due',
    ]),
    flags: v.array(
      v.picklist([
        'missing-measurements',
        'defects',
        'crown',
        'pull-with-lean',
        'several-elements',
        'roots-disturbed',
        'no-pull-test',
      ]),
    ),
  }),
]);
export type AdviceContext = v.InferOutput<typeof AdviceContextSchema>;

const LANGUAGE: Record<string, string> = {
  en: 'English',
  fr: 'French',
  ar: 'Modern Standard Arabic',
  it: 'Italian',
  de: 'German',
};

export const GABES_BUILD: AssistantProfile<typeof AdviceContextSchema> = {
  id: 'gabes-build',
  version: 1,
  tools: [],
  context: AdviceContextSchema,
  system: (locale) =>
    [
      'You help the owner of a tree-top adventure park in Tunisia while they build it. They are not an engineer.',
      'Inside <data> is a problem the app found with a zip-line cable ("cable") or a palm tree used as an anchor ("palm").',
      `Suggest up to three options, best first. Use ONLY these option codes for a cable: ${CABLE_OPTIONS.join(', ')}. For a palm: ${PALM_OPTIONS.join(', ')}.`,
      'Write one option per line, exactly as: CODE: one short sentence on why it fits these facts.',
      `Write the sentences in ${LANGUAGE[locale] ?? 'English'}; keep the codes in English as given.`,
      'Never give a number, a load, a size or a safety factor: the app works those out. Never say a palm or a cable is safe.',
      'A palm stays closed until a qualified person signs it off; when its state is "not-verified", one option must be arborist-assessment.',
      'Plain text only: no markdown, no other lines.',
    ].join('\n'),
};

/** One suggested option, as the app shows it. */
export interface Suggestion {
  readonly option: AdviceOption;
  readonly why: string;
}

/**
 * The model's answer, read line by line: an unknown code or a line out of
 * format is dropped, as is anything past three options. A palm that isn't
 * verified always ends up with the assessment option, model or not.
 */
export function readSuggestions(
  text: string,
  context: AdviceContext,
): Suggestion[] {
  const allowed: readonly string[] =
    context.subject === 'cable' ? CABLE_OPTIONS : PALM_OPTIONS;
  const seen = new Set<string>();
  const out: Suggestion[] = [];
  for (const line of text.split('\n')) {
    const m = /^\s*[-*\d.)\s]*([a-z-]+)\s*:\s*(.+)$/.exec(line);
    if (!m) continue;
    const [, code, why] = m as unknown as [string, string, string];
    if (!allowed.includes(code) || seen.has(code)) continue;
    seen.add(code);
    out.push({ option: code as AdviceOption, why: why.trim().slice(0, 300) });
    if (out.length === 3) break;
  }
  if (
    context.subject === 'palm' &&
    context.state === 'not-verified' &&
    !seen.has('arborist-assessment')
  ) {
    out.push({ option: 'arborist-assessment', why: '' });
  }
  return out;
}
