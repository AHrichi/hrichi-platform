import type { Issue } from './issues';

/** Texts that still make sense without their last sentences. */
const PROSE = new Set([
  'explanation',
  'narration',
  'markdown',
  'text',
  'back',
  'brief',
]);

/** The whole sentences that fit; null when not even one does. */
function wholeSentences(text: string, limit: number): string | null {
  const ends = [...text.matchAll(/[.!?]["')`\]]*(?=\s|$)/g)]
    .map((match) => match.index + match[0].length)
    .filter((end) => end <= limit);
  const last = ends.at(-1);
  return last ? text.slice(0, last) : null;
}

/** A brief is a note for the AI, which can do with half a sentence. */
const wholeWords = (text: string, limit: number) =>
  text
    .slice(0, limit + 1)
    .replace(/\s+\S*$/, '')
    .slice(0, limit);

/**
 * The value with its over-long prose cut after the last sentence that fits.
 * A last resort, once a repair has failed too: a question whose explanation
 * is a line too long is worth more than no question.
 */
export function shortenToFit(
  value: unknown,
  issues: readonly Issue[],
): unknown {
  const copy = structuredClone(value);
  for (const { code, path, limit } of issues) {
    const keys = path
      .split('/')
      .slice(1)
      .map((key) => key.replace(/~1/g, '/').replace(/~0/g, '~'));
    const field = keys.pop();
    if (code !== 'too-long' || !limit || !field || !PROSE.has(field)) continue;
    let parent = copy as Record<string, unknown> | undefined;
    for (const key of keys) {
      parent = parent?.[key] as Record<string, unknown> | undefined;
    }
    const text = parent?.[field];
    if (!parent || typeof text !== 'string') continue;
    parent[field] =
      wholeSentences(text, limit) ??
      (field === 'brief' ? wholeWords(text, limit) : text);
  }
  return copy;
}
