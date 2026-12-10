import { IDBFactory } from 'fake-indexeddb';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { linksOf, type PdfDocument, textOf } from './pdf';
import { readPrefs, sectionAt } from './read-screen';
import { ReaderMarks } from './reader-marks';
import { ReaderSearch } from './reader-search';
import { speechChunks } from './reader-speech';

/** Lets fire-and-forget IndexedDB writes land. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 30));

/** A book of plain pages, as pdf.js hands them over. */
function book(pages: string[][]): PdfDocument {
  return {
    numPages: pages.length,
    getPage: async (n: number) => ({
      getTextContent: async () => ({
        items: pages[n - 1].map((str) => ({ str, hasEOL: true })),
      }),
    }),
  } as unknown as PdfDocument;
}

describe('textOf', () => {
  it("joins a page's text, a space after each line, and says where each piece starts", () => {
    const { text, starts } = textOf([
      { str: 'Hello', hasEOL: true },
      { str: 'world' },
      { str: '!' },
    ]);
    expect(text).toBe('Hello world!');
    expect(starts).toEqual([0, 6, 11]);
  });

  it('skips marked-content items, which have no text', () => {
    const { text } = textOf([
      { type: 'beginMarkedContent' } as never,
      { str: 'Only' },
    ]);
    expect(text).toBe('Only');
  });
});

describe('linksOf', () => {
  it('keeps web links that are safe to open and links inside the book', () => {
    const rect = [70, 595, 250, 615];
    expect(
      linksOf([
        { subtype: 'Link', rect, url: 'https://docs.python.org/3/' },
        { subtype: 'Link', rect, url: 'javascript:alert(1)' },
        { subtype: 'Link', rect, dest: 'chapter-2' },
        { subtype: 'Link', rect },
        { subtype: 'Link', rect: [1, 2, 3], dest: 'x' },
        { subtype: 'Text', rect, url: 'https://example.com' },
        null,
      ]),
    ).toEqual([
      { rect, url: 'https://docs.python.org/3/', dest: null },
      { rect, url: '', dest: 'chapter-2' },
    ]);
  });
});

describe('sectionAt', () => {
  const starts = [1, 3, 3, null, 8];

  it('is the heading that started last, on or before the page', () => {
    expect(sectionAt(starts, 1)).toBe(0);
    expect(sectionAt(starts, 5)).toBe(2);
    expect(sectionAt(starts, 20)).toBe(4);
  });

  it('skips headings whose page is unknown', () => {
    expect(sectionAt([2, null], 9)).toBe(0);
  });

  it('is -1 before the first heading or with no contents', () => {
    expect(sectionAt([4, 6], 2)).toBe(-1);
    expect(sectionAt([], 2)).toBe(-1);
  });
});

describe('readPrefs', () => {
  it('reads saved choices and drops anything odd', () => {
    expect(
      readPrefs(
        '{"zoom":2,"fit":"page","layout":"page","spread":"two","theme":"night","rate":1.5}',
      ),
    ).toEqual({
      zoom: 2,
      fit: 'page',
      layout: 'page',
      spread: 'two',
      theme: 'night',
      rate: 1.5,
    });
    expect(
      readPrefs('{"zoom":99,"fit":"x","theme":"neon","rate":7}'),
    ).toMatchObject({ zoom: 1, fit: 'width', theme: 'paper', rate: 1 });
    expect(readPrefs('not json').layout).toBe('scroll');
    expect(readPrefs(null).spread).toBe('one');
  });
});

describe('speechChunks', () => {
  it('cuts at sentences, and long sentences at spaces', () => {
    expect(speechChunks('One.  Two!\nThree?', 10)).toEqual([
      'One. Two!',
      'Three?',
    ]);
    const long = speechChunks('word '.repeat(100), 50);
    expect(long.every((c) => c.length <= 50)).toBe(true);
    expect(long.join(' ').split(' ')).toHaveLength(100);
  });
});

describe('ReaderSearch', () => {
  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [ReaderSearch] });
  });

  it('finds across the book, starts at your page, and steps round it', async () => {
    const search = TestBed.inject(ReaderSearch);
    search.use(
      book([['A cache in front'], ['No match here'], ['Cache it', 'cache']]),
    );
    search.query.set('cache');
    await search.run(2);
    expect(search.hits().map((h) => [h.page, h.index])).toEqual([
      [1, 0],
      [3, 0],
      [3, 1],
    ]);
    expect(search.pages()).toBe(2);
    expect(search.selected()?.page).toBe(3);
    expect(search.currentOn(3)).toBe(0);
    search.step(1);
    expect(search.currentOn(3)).toBe(1);
    search.step(1);
    expect(search.selected()?.page).toBe(1);
    search.step(-1);
    expect(search.selected()?.index).toBe(1);
    expect(search.selected()).toMatchObject({
      before: 'Cache it ',
      match: 'cache',
    });

    search.matchCase.set(true);
    search.query.set('Cache');
    await search.run();
    expect(search.hits()).toHaveLength(1);
  });

  it('forgets the last book', async () => {
    const search = TestBed.inject(ReaderSearch);
    search.use(book([['cache']]));
    search.query.set('cache');
    await search.run();
    search.use(null);
    expect(search.hits()).toEqual([]);
    expect(search.pattern()).toBeNull();
  });
});

describe('ReaderMarks', () => {
  beforeEach(() => {
    TestBed.resetTestingModule();
    Object.defineProperty(window, 'indexedDB', {
      value: new IDBFactory(),
      configurable: true,
    });
  });

  it('keeps highlights, notes and bookmarks for each book on the device', async () => {
    let marks = TestBed.inject(ReaderMarks);
    await marks.open('fluent');
    const h = marks.highlight(2, 'green', [[10, 700, 200, 712]], ' A line. ');
    expect(h?.text).toBe('A line.');
    expect(marks.highlight(2, 'blue', [], 'empty')).toBeNull();
    marks.updateHighlight(h?.id ?? '', { note: 'Why it matters' });
    expect(marks.toggleBookmark(5)).toBe(true);
    expect(marks.count()).toBe(2);
    expect(marks.byPage().get(2)?.[0].note).toBe('Why it matters');
    await settle();

    // Another visit reads them back; another book has its own.
    TestBed.resetTestingModule();
    marks = TestBed.inject(ReaderMarks);
    await marks.open('ddia');
    expect(marks.count()).toBe(0);
    await marks.open('fluent');
    expect(marks.highlights()[0]).toMatchObject({
      page: 2,
      color: 'green',
      note: 'Why it matters',
    });
    expect(marks.bookmarked().has(5)).toBe(true);

    marks.renameBookmark(marks.bookmarks()[0].id, 'Replication');
    expect(marks.bookmarks()[0].label).toBe('Replication');
    expect(marks.toggleBookmark(5)).toBe(false);
    marks.removeHighlight(h?.id ?? '');
    expect(marks.count()).toBe(0);
    await settle();
    await marks.clear('fluent');
    expect(marks.count()).toBe(0);
  });
});
