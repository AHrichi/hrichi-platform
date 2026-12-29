import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { FIRST_PIECES, GUIDE_NAMES, TEAM } from '../../team-i18n';
import { APP } from '../app.en';
import { ARENA_TOOLS } from '../arena-tools.en';
import { FIND } from '../find.en';
import { GUIDE_STEPS } from '../guides.en';
import { PROJECT } from '../project.en';
import { TOUR } from '../tour.en';
import { WORDS } from '../words.en';
import { fill, linesOf, type Piece } from './filled';
import { FILLED } from './languages';

const PIECES: readonly Piece<unknown>[] = [
  TEAM,
  GUIDE_NAMES,
  GUIDE_STEPS,
  ARENA_TOOLS,
  APP,
  PROJECT,
  FIND,
  TOUR,
  WORDS,
];

describe('words laid over the English ones', () => {
  const EN = {
    title: 'Kits',
    day: '2026-12-29',
    links: [{ page: 'venue', name: 'Prices' }],
    kits: (n: string) => (n === '1' ? 'One kit' : `${n} kits`),
    shut: (n: string) => (n === '0' ? 'Nobody is shut in.' : 'Open a way in.'),
    size: (a: string, b: string) => `${a} by ${b}`,
    metres: (n: string) => `${n} m`,
  };

  it('list every sentence, with each of its forms, and no code', () => {
    expect(linesOf(EN)).toEqual({
      title: 'Kits',
      'links.0.name': 'Prices',
      kits: '{0} kits',
      'kits=1': 'One kit',
      shut: 'Open a way in.',
      'shut=0': 'Nobody is shut in.',
      size: '{0} by {1}',
    });
  });

  it('say the translation, and what it is about in its place', () => {
    const t = fill(EN, {
      title: '[Kits]',
      'links.0.name': '[Prices]',
      kits: '[{0} kits]',
      'kits=1': '[One kit]',
      size: '[{1}, {0}]',
    });
    expect(t.title).toBe('[Kits]');
    expect(t.day).toBe('2026-12-29');
    expect(t.links).toEqual([{ page: 'venue', name: '[Prices]' }]);
    expect(t.kits('1')).toBe('[One kit]');
    expect(t.kits('12')).toBe('[12 kits]');
    expect(t.size('10', '20')).toBe('[20, 10]');
    // Without a line, English.
    expect(t.metres('5')).toBe('5 m');
    expect(t.shut('0')).toBe('Nobody is shut in.');
  });

  it('change every line of the real words, and nothing else', () => {
    for (const piece of PIECES) {
      const lines = linesOf(piece.en);
      const marked = Object.fromEntries(
        Object.entries(lines).map(([id, text]) => [id, `«${text}»`]),
      );
      expect(linesOf(fill(piece.en, marked)), piece.id).toEqual(marked);
      expect(linesOf(fill(piece.en, lines)), piece.id).toEqual(lines);
    }
  });
});

describe('the languages someone has filled in', () => {
  const table = join(import.meta.dirname, 'table.json');
  const kept = existsSync(table) ? JSON.parse(readFileSync(table, 'utf8')) : {};

  it('have known pieces, whole, made from the English of today', async () => {
    for (const [lang, load] of Object.entries(FILLED)) {
      for (const [id, lines] of Object.entries(await load())) {
        const english = PIECES.find((p) => p.id === id)?.en;
        expect(
          Object.fromEntries(
            Object.keys(lines).map((l) => [l, kept[lang]?.[id]?.[l]?.en]),
          ),
          `${lang} ${id}: run node tools/scripts/lasertag-words.mjs`,
        ).toEqual(linesOf(english));
      }
    }
  });

  it('need only pieces that exist', () => {
    const ids = PIECES.map((p) => p.id);
    expect(ids).toEqual(expect.arrayContaining([...FIRST_PIECES]));
  });
});
