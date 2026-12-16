import { SIGN_SYMBOLS, SIGN_TEMPLATES } from '@ah/products/gabes/domain/signs';
import { SIGN_AR } from './sign-copy.ar';
import { SIGN_EN } from './sign-copy.en';
import { SIGN_FR } from './sign-copy.fr';

type Leaf = string | ((...args: never[]) => string);

function leaves(value: unknown, path = ''): Map<string, Leaf> {
  const out = new Map<string, Leaf>();
  if (typeof value === 'object' && value !== null) {
    for (const [key, item] of Object.entries(value)) {
      for (const [k, v] of leaves(item, path ? `${path}.${key}` : key)) {
        out.set(k, v);
      }
    }
  } else {
    out.set(path, value as Leaf);
  }
  return out;
}

/** A check message's values: every key reads back as a marker. */
const values = new Proxy({}, { get: (_, key) => `‹${String(key)}›` });
const markers = (text: string) => (text.match(/‹[^›]+›/g) ?? []).sort();

const english = leaves(SIGN_EN);

describe.each([
  ['French', SIGN_FR],
  ['Arabic', SIGN_AR],
])('%s sign copy', (_name, copy) => {
  const translated = leaves(copy);

  it('has every English string and nothing else', () => {
    expect([...translated.keys()].sort()).toEqual([...english.keys()].sort());
  });

  it('takes the same arguments and shows each of them', () => {
    for (const [path, write] of english) {
      const other = translated.get(path);
      if (typeof write !== 'function') {
        expect(typeof other, path).toBe('string');
        // Empty only where English is (a check that never shows that side).
        if (write.trim() !== '') {
          expect((other as string).trim().length, path).toBeGreaterThan(0);
        }
        continue;
      }
      expect(typeof other, path).toBe('function');
      const fn = other as (...a: unknown[]) => string;
      expect(fn.length, path).toBe(write.length);
      if (path.startsWith('checks.messages.')) {
        const en = (write as (v: unknown) => string)(values);
        expect(markers(fn(values)), path).toEqual(markers(en));
        continue;
      }
      const args = Array.from({ length: write.length }, (_, i) => `‹${i}›`);
      const text = fn(...args);
      for (const marker of args) expect(text, path).toContain(marker);
    }
  });

  it('writes every template, with the same placeholders', () => {
    for (const template of SIGN_TEMPLATES) {
      const en = SIGN_EN.templates[template.id];
      const t = copy.templates[template.id];
      expect(en, template.id).toBeDefined();
      expect(t, template.id).toBeDefined();
      if (!en || !t) continue;
      expect(t.title.trim().length, template.id).toBeGreaterThan(0);
      expect(t.steps.length, template.id).toBe(en.steps.length);
      const holes = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();
      expect(holes(t.title), template.id).toEqual(holes(en.title));
    }
  });
});

describe('sign copy', () => {
  it('names every symbol (arrows by their direction)', () => {
    for (const s of SIGN_SYMBOLS) {
      const arrow = /-arrow-(.+)$/.exec(s.id);
      if (arrow) {
        expect(SIGN_EN.symbols.arrows[arrow[1] as string], s.id).toBeDefined();
        continue;
      }
      for (const copy of [SIGN_EN, SIGN_FR, SIGN_AR]) {
        expect(copy.symbols.names[s.id], s.id).toBeTruthy();
      }
    }
  });

  it('has a template for each step of a rules board', () => {
    const board = SIGN_TEMPLATES.find((t) => t.id === 'rules-board');
    expect(board?.topics?.length).toBe(
      SIGN_EN.templates['rules-board']?.steps.length,
    );
  });
});
