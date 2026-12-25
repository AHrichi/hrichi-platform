import type { BlockOf } from '@ah/products/studylm/lessons';
import { isTrusted, proofreadingOf } from './block-review';

const walkthrough = (code: string) =>
  ({
    id: 'w',
    kind: 'code-walkthrough',
    code,
  }) as unknown as BlockOf<'code-walkthrough'>;

describe('proofreadingOf', () => {
  it('numbers the lines of a walkthrough as they are, blank ones counted', () => {
    const looks = proofreadingOf(walkthrough('a();\n\n// why\nb();'));
    expect(looks?.at(-1)?.message).toBe(
      'The lines, numbered:\n1: a();\n3: // why\n4: b();',
    );
  });

  it('spreads long code over issues the request takes', () => {
    const code = Array.from({ length: 60 }, (_, i) => `call(${i});`);
    const looks = proofreadingOf(walkthrough(code.join('\n'))) ?? [];
    const lines = looks
      .map(({ message }) => message)
      .filter((m) => /^(The lines|More lines)/.test(m));
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.every((m) => m.length <= 300)).toBe(true);
    expect(lines.join('\n').match(/^\d+: /gm)).toHaveLength(60);
  });

  it('checks an output the AI worked out, not one the app prints itself', () => {
    const output = (mode: 'given' | 'execute') =>
      ({ id: 'o', kind: 'predict-output', mode }) as BlockOf<'predict-output'>;
    expect(proofreadingOf(output('given'))?.[0].path).toBe('/expected');
    expect(proofreadingOf(output('execute'))).toBeNull();
  });

  it('leaves code too long to list, and blocks with nothing to check', () => {
    const long = Array.from({ length: 80 }, () => 'x'.repeat(190)).join('\n');
    expect(proofreadingOf(walkthrough(long))).toBeNull();
    expect(
      proofreadingOf({ id: 'p', kind: 'prose', markdown: 'Read this.' }),
    ).toBeNull();
  });
});

describe('isTrusted', () => {
  const quiz = (explanation: string) =>
    ({ id: 'q', kind: 'quiz', explanation }) as unknown as BlockOf<'quiz'>;

  it('refuses an explanation that numbers the options', () => {
    expect(isTrusted(quiz('So option 3 is true.'))).toBe(false);
    expect(isTrusted(quiz('Options 1 and 3 are false.'))).toBe(false);
    expect(isTrusted(quiz('The option with .get() has no such method.'))).toBe(
      true,
    );
  });
});
