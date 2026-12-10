import { describe, expect, it } from 'vitest';
import {
  findMatches,
  findPattern,
  type Highlight,
  marksMarkdown,
  mergeRects,
  normalizeMarks,
  pageFromInput,
  pageName,
  snippet,
  sortMarks,
} from './reader';

const mark = (over: Partial<Highlight> = {}): Highlight => ({
  id: 'h1',
  page: 3,
  color: 'yellow',
  rects: [[72, 600, 300, 614]],
  text: 'a sentence you can select',
  note: '',
  at: 1,
  ...over,
});

describe('the reader’s search', () => {
  it('finds words across lost spaces, in any case', () => {
    const text = 'The Python Data Model. ThePython data model again.';
    expect(findMatches(text, findPattern('python data'))).toEqual([
      [4, 15],
      [26, 37],
    ]);
    expect(
      findMatches(text, findPattern('Python', { matchCase: true })),
    ).toHaveLength(2);
    expect(
      findMatches(text, findPattern('python', { matchCase: true })),
    ).toEqual([]);
  });

  it('keeps to whole words when asked, and treats symbols as text', () => {
    const text = 'model models remodel model.';
    expect(
      findMatches(text, findPattern('model', { wholeWord: true })),
    ).toEqual([
      [0, 5],
      [21, 26],
    ]);
    expect(findMatches('a (b) c.*', findPattern('(b)'))).toEqual([[2, 5]]);
    expect(findMatches('a.*b', findPattern('.*'))).toEqual([[1, 3]]);
  });

  it('needs two characters, and stops at its limit', () => {
    expect(findPattern(' a ')).toBeNull();
    expect(findPattern('')).toBeNull();
    expect(findMatches('aaaa', findPattern('aa'), 1)).toEqual([[0, 2]]);
  });

  it('shows the words around a match', () => {
    const text = 'x'.repeat(60) + 'needle' + 'y'.repeat(60);
    const s = snippet(text, [60, 66], 10);
    expect(s).toEqual({
      before: '…' + 'x'.repeat(10),
      match: 'needle',
      after: 'y'.repeat(10) + '…',
    });
  });
});

describe('the reader’s marks', () => {
  it('joins the rectangles of one line, and keeps lines apart', () => {
    expect(
      mergeRects([
        [72, 600, 120, 614],
        [121, 600, 180, 614],
        [72, 580, 150, 594],
        [10, 10, 10.2, 10.2],
      ]),
    ).toEqual([
      [72, 600, 180, 614],
      [72, 580, 150, 594],
    ]);
  });

  it('orders marks by page, then down the page', () => {
    const low = mark({ id: 'low', rects: [[0, 100, 10, 110]] });
    const high = mark({ id: 'high', rects: [[0, 700, 10, 710]] });
    const first = mark({ id: 'first', page: 1 });
    expect(sortMarks([low, high, first]).map((m) => m.id)).toEqual([
      'first',
      'high',
      'low',
    ]);
  });

  it('drops what storage holds that is not a mark', () => {
    const marks = normalizeMarks({
      highlights: [
        mark(),
        mark({ id: 'bad colour', color: 'red' as Highlight['color'] }),
        { ...mark({ id: 'no rects' }), rects: [] },
        { ...mark({ id: 'bad rect' }), rects: [[1, 2, 3]] },
        null,
      ],
      bookmarks: [
        { id: 'b1', page: 2, label: 'Exercises', at: 1 },
        { id: 'b2', page: 2, label: 'twice', at: 2 },
        { id: 'b3', page: 0, label: 'no page', at: 3 },
      ],
    });
    expect(marks.highlights.map((h) => h.id)).toEqual(['h1']);
    expect(marks.bookmarks.map((b) => b.id)).toEqual(['b1']);
    expect(normalizeMarks('nope')).toEqual({ highlights: [], bookmarks: [] });
  });

  it('writes the marks as Markdown, with the book’s page labels', () => {
    const md = marksMarkdown(
      'Fluent Python',
      {
        highlights: [mark({ note: 'Remember this.\nAnd this.' })],
        bookmarks: [{ id: 'b', page: 1, label: 'Preface', at: 0 }],
      },
      ['i', 'ii', '1'],
    );
    expect(md).toBe(
      [
        '# Fluent Python',
        '',
        '## Bookmarks',
        '',
        '- p. i (1): Preface',
        '',
        '## Highlights',
        '',
        '> a sentence you can select',
        '',
        '— p. 1 (3), yellow',
        '',
        'Remember this.',
        'And this.',
        '',
      ].join('\n'),
    );
  });
});

describe('page numbers and labels', () => {
  it('goes to a label or a number', () => {
    const labels = ['i', 'ii', '1', '2'];
    expect(pageFromInput('ii', 4, labels)).toBe(2);
    expect(pageFromInput('1', 4, labels)).toBe(3);
    expect(pageFromInput('4', 4, labels)).toBe(4);
    expect(pageFromInput('9', 4, labels)).toBeNull();
    expect(pageFromInput('3', 4, null)).toBe(3);
    expect(pageFromInput(' ', 4, null)).toBeNull();
  });

  it('names a page by its label when the book has one', () => {
    expect(pageName(1, ['i'])).toBe('i (1)');
    expect(pageName(2, ['i', '2'])).toBe('2');
    expect(pageName(3, null)).toBe('3');
  });
});
