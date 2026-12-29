import * as v from 'valibot';
import { noteBlocks, NOTES_MAX, NotesBodySchema } from './keeping';
import { BODY_LIMIT_BYTES } from './wire';

describe('the managers’ notes', () => {
  it('read titles, lists and text, and keep line breaks', () => {
    expect(
      noteBlocks(
        '# The money\r\nFirst line\nSecond line\n\n- one\n• two\nAfter the list\n\n\n## Next\n- three',
      ),
    ).toEqual([
      { kind: 'title', text: 'The money' },
      { kind: 'text', text: 'First line\nSecond line' },
      { kind: 'list', items: ['one', 'two'] },
      { kind: 'text', text: 'After the list' },
      { kind: 'title', text: 'Next' },
      { kind: 'list', items: ['three'] },
    ]);
    expect(noteBlocks('  \n ')).toEqual([]);
  });

  it('take a dash or a number inside a line for what it is', () => {
    expect(noteBlocks('-5 at night, 3 - 4 by day\n#12 is broken')).toEqual([
      { kind: 'text', text: '-5 at night, 3 - 4 by day\n#12 is broken' },
    ]);
  });

  it('fit in one request, even all in Arabic', () => {
    const text = 'ب'.repeat(NOTES_MAX);
    expect(v.safeParse(NotesBodySchema, { rev: 0, text }).success).toBe(true);
    expect(
      new TextEncoder().encode(JSON.stringify({ rev: 1_000_000, text })).length,
    ).toBeLessThan(BODY_LIMIT_BYTES);
    expect(
      v.safeParse(NotesBodySchema, { rev: 0, text: `${text}!` }).success,
    ).toBe(false);
  });
});
