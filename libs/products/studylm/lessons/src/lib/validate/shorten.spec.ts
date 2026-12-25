import { GOLDEN_LESSONS } from '../../golden';
import type { Block } from '../spec/blocks';
import type { Lesson } from '../spec/lesson';
import { LIMITS } from '../spec/primitives';
import { shortenToFit } from './shorten';
import { validateBlock } from './validate';

const quiz = (Object.values(GOLDEN_LESSONS) as Lesson[])
  .flatMap((lesson) => lesson.sections.flatMap((s) => s.blocks))
  .find((block) => block.kind === 'quiz') as Block;

/** The block after its issues were dealt with by shortening alone. */
function shortened(block: unknown) {
  const checked = validateBlock(block, 'quiz');
  if (checked.ok) throw new Error('The block was meant to fail.');
  return shortenToFit(block, checked.issues);
}

describe('shortenToFit', () => {
  it('keeps the whole sentences of an explanation that is too long', () => {
    const sentence = 'Calling count.set(3) replaces the value. ';
    const long = { ...quiz, explanation: sentence.repeat(12).trim() };
    const fixed = shortened(long) as { explanation: string };
    expect(validateBlock(fixed, 'quiz')).toMatchObject({ ok: true });
    expect(fixed.explanation.endsWith('replaces the value.')).toBe(true);
    expect(fixed.explanation.length).toBeGreaterThan(LIMITS.textChars - 50);
    // The original is left alone.
    expect(long.explanation.length).toBeGreaterThan(LIMITS.textChars);
  });

  it('leaves what it can’t shorten without breaking it', () => {
    const endless = { ...quiz, explanation: 'x'.repeat(500) };
    expect(shortened(endless)).toEqual(endless);
    const title = { ...quiz, question: 'Why? '.repeat(100) };
    expect(shortened(title)).toEqual(title);
  });
});
