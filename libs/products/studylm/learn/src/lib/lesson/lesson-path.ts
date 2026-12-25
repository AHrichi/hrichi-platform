import {
  type Block,
  CHECK_KINDS,
  type Lesson,
  type Section,
} from '@ah/products/studylm/lessons';
import type { CheckRecord } from '../checks/check-shared';

/**
 * A lesson cut into small screens, one idea each (Mayer's segmenting
 * principle). It is worked out from the saved lesson, so every lesson plays
 * this way, including those written before the guided player existed.
 */

/** Text longer than this is split, so no screen is a wall of words. */
export const MAX_TEXT_WORDS = 90;
/** Text up to this long stays with the visual it introduces. */
export const TEXT_WITH_VISUAL_WORDS = 45;

export type StopKind =
  'start' | 'learn' | 'check' | 'again' | 'recall' | 'finish';

export interface StopSection {
  id: string;
  title: string;
  intent: Section['intent'];
}

/** One screen of the lesson. */
export interface LessonStop {
  /** `@…` for the player's own screens, which no block id can start with. */
  id: string;
  kind: StopKind;
  section: StopSection | null;
  blocks: Block[];
  /** The checks on this screen. */
  checks: string[];
}

export const START = '@start';
export const RECALL = '@recall';
export const FINISH = '@finish';
const AGAIN = '@again/';

export function isCheck(block: Block): boolean {
  return (CHECK_KINDS as readonly string[]).includes(block.kind);
}

function wordsIn(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

/**
 * Long prose as several shorter pieces, split between paragraphs. A
 * paragraph that ends in a colon stays with the list or example it opens.
 */
export function splitProse(
  markdown: string,
  maxWords = MAX_TEXT_WORDS,
): string[] {
  if (wordsIn(markdown) <= maxWords) return [markdown];
  // First join each opening line to what it opens, then fill the pieces.
  const units: string[] = [];
  for (const paragraph of markdown.split(/\n\s*\n/)) {
    if (units.at(-1)?.trimEnd().endsWith(':')) {
      units.push(`${units.pop()}\n\n${paragraph}`);
    } else {
      units.push(paragraph);
    }
  }
  const pieces: string[] = [];
  for (const unit of units) {
    const last = pieces.at(-1);
    if (last !== undefined && wordsIn(last) + wordsIn(unit) <= maxWords) {
      pieces[pieces.length - 1] = `${last}\n\n${unit}`;
    } else {
      pieces.push(unit);
    }
  }
  return pieces;
}

/** Checks a visual waits for, which must be on the screen with it. */
function heldFor(block: Block): string[] {
  const steps =
    (block as { steps?: readonly { pauseFor?: string | null }[] }).steps ?? [];
  return steps.flatMap((step) => step.pauseFor ?? []);
}

function sectionStops(source: Section): LessonStop[] {
  const section: StopSection = {
    id: source.id,
    title: source.title,
    intent: source.intent,
  };
  const byId = new Map(source.blocks.map((block) => [block.id, block]));
  const stops: LessonStop[] = [];
  const placed = new Set<string>();
  let text: Block[] = [];
  let words = 0;

  const add = (blocks: Block[]) => {
    if (!blocks.length) return;
    const checks = blocks.filter(isCheck).map((block) => block.id);
    // A long text gives several screens, so its id alone isn't enough.
    const id = blocks[0].id;
    const nth = stops.filter((stop) => stop.blocks[0].id === id).length;
    stops.push({
      id: nth ? `${id}--${nth + 1}` : id,
      kind: blocks.every(isCheck) ? 'check' : 'learn',
      section,
      blocks,
      checks,
    });
  };
  const flushText = () => {
    add(text);
    text = [];
    words = 0;
  };

  for (const block of source.blocks) {
    if (placed.has(block.id)) continue;
    placed.add(block.id);
    if (isCheck(block)) {
      flushText();
      add([block]);
    } else if (block.kind === 'prose' || block.kind === 'callout') {
      const pieces: Block[] =
        block.kind === 'prose'
          ? splitProse(block.markdown).map((markdown) => ({
              ...block,
              markdown,
            }))
          : [block];
      for (const piece of pieces) {
        const count = wordsIn(
          piece.kind === 'prose'
            ? piece.markdown
            : piece.kind === 'callout'
              ? piece.text
              : '',
        );
        if (words && words + count > MAX_TEXT_WORDS) flushText();
        text.push(piece);
        words += count;
      }
    } else {
      if (words > TEXT_WITH_VISUAL_WORDS) flushText();
      const held = [...new Set(heldFor(block))].flatMap((id) => {
        const check = placed.has(id) ? undefined : byId.get(id);
        if (check) placed.add(id);
        return check ?? [];
      });
      add([...text, block, ...held]);
      text = [];
      words = 0;
    }
  }
  flushText();
  return stops;
}

/** The screens that teach and ask, without the player's own. */
export function lessonStops(lesson: Lesson): LessonStop[] {
  return lesson.sections.flatMap(sectionStops);
}

/**
 * The whole way through: the start, the lesson, the questions that come
 * back, the cards to recall, and the finish. While the lesson is still
 * being written it stops after the parts that are ready.
 */
export function buildPath(
  lesson: Lesson,
  again: readonly string[],
  writing: boolean,
): LessonStop[] {
  const own = (id: string, kind: StopKind): LessonStop => ({
    id,
    kind,
    section: null,
    blocks: [],
    checks: [],
  });
  const path = [own(START, 'start'), ...lessonStops(lesson)];
  if (writing) return path;
  for (const id of again) {
    for (const source of lesson.sections) {
      const block = source.blocks.find((b) => b.id === id);
      if (!block) continue;
      path.push({
        id: `${AGAIN}${id}`,
        kind: 'again',
        section: { id: source.id, title: source.title, intent: source.intent },
        blocks: [block],
        checks: [id],
      });
    }
  }
  if (lesson.cards.length) path.push(own(RECALL, 'recall'));
  path.push(own(FINISH, 'finish'));
  return path;
}

/**
 * Where a saved place is now, or -1. A lesson still being written can join
 * two screens into one, so a place is also found by the block it opened with.
 */
export function indexOfPlace(
  path: readonly LessonStop[],
  place: string | null | undefined,
): number {
  if (!place) return -1;
  const exact = path.findIndex((stop) => stop.id === place);
  if (exact >= 0) return exact;
  // A question put right since is no longer there: carry on after it.
  if (place.startsWith(AGAIN)) {
    return path.findIndex((stop) =>
      ['again', 'recall', 'finish'].includes(stop.kind),
    );
  }
  const block = place.replace(/--\d+$/, '');
  return path.findIndex((stop) => stop.blocks.some((b) => b.id === block));
}

/** Whether a question still needs another go: missed once, or skipped. */
export function needsAnotherGo(record: CheckRecord | undefined): boolean {
  return !record || (record.missed ?? !record.correct);
}

/** The questions that come back at the end, in lesson order. */
export function checksToRevisit(
  lesson: Lesson,
  checks: Readonly<Record<string, CheckRecord>>,
): string[] {
  return lesson.sections
    .flatMap((section) => section.blocks)
    .filter((block) => isCheck(block) && needsAnotherGo(checks[block.id]))
    .map((block) => block.id);
}

/** What the learner is carrying on from. */
export interface SavedPlace {
  place?: string | null;
  checks: Readonly<Record<string, CheckRecord>>;
  completedAt: string | null;
}

/**
 * The screen to open on. Progress saved before places were kept has only
 * answers, so it opens after the last one. A finished lesson opens at the
 * start, ready for another round.
 */
export function openingPlace(lesson: Lesson, saved: SavedPlace | null): string {
  if (!saved) return START;
  if (saved.place && saved.place !== FINISH) return saved.place;
  if (saved.completedAt) return START;
  const stops = lessonStops(lesson);
  const last = stops.reduce(
    (found, stop, i) =>
      stop.checks.some((id) => saved.checks[id]) ? i : found,
    -1,
  );
  return last < 0 ? START : (stops[last + 1] ?? stops[last]).id;
}

/** What a check asks, in a line, for lists of questions. */
export function checkLabel(block: Block): string {
  const asks = block as { question?: string; prompt?: string; text?: string };
  if (block.kind === 'predict-output') return 'What does the code print?';
  return (asks.question ?? asks.prompt ?? asks.text ?? '').replace(
    /\{\{[^}]*\}\}/g,
    '…',
  );
}

/** A screen's words, for asking the AI to put them another way. */
export function describeStop(stop: LessonStop, maxChars = 900): string {
  return stop.blocks
    .filter((block) => !isCheck(block))
    .map((block) => {
      if (block.kind === 'prose') return block.markdown;
      if (block.kind === 'callout') return block.text;
      const title = (block as { title?: string | null }).title;
      const steps =
        (block as { steps?: readonly { narration?: string }[] }).steps ?? [];
      return [title, ...steps.map((step) => step.narration)]
        .filter(Boolean)
        .join(' ');
    })
    .filter(Boolean)
    .join('\n')
    .slice(0, maxChars);
}
