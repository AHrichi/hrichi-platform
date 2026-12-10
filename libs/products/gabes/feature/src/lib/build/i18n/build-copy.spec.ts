import { BUILD_AR } from './build-copy.ar';
import { BUILD_EN } from './build-copy.en';
import { BUILD_FR } from './build-copy.fr';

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

const english = leaves(BUILD_EN);

describe.each([
  ['French', BUILD_FR],
  ['Arabic', BUILD_AR],
])('%s construction copy', (_name, copy) => {
  const translated = leaves(copy);

  it('has every English string and nothing else', () => {
    expect([...translated.keys()].sort()).toEqual([...english.keys()].sort());
  });

  it('takes the same arguments and shows each of them', () => {
    for (const [path, write] of english) {
      const other = translated.get(path);
      if (typeof write !== 'function') {
        expect(typeof other, path).toBe('string');
        expect((other as string).trim().length, path).toBeGreaterThan(0);
        continue;
      }
      expect(typeof other, path).toBe('function');
      const fn = other as (...a: unknown[]) => string;
      expect(fn.length, path).toBe(write.length);
      const markers = Array.from({ length: write.length }, (_, i) => `‹${i}›`);
      const text = fn(...markers);
      for (const marker of markers) expect(text, path).toContain(marker);
    }
  });
});

describe('Arabic construction copy', () => {
  it('is written in Arabic', () => {
    const arabic = new RegExp(
      `[${String.fromCharCode(0x0600)}-${String.fromCharCode(0x06ff)}]`,
    );
    for (const [path, value] of leaves(BUILD_AR)) {
      const text =
        typeof value === 'function'
          ? (value as (...a: string[]) => string)('1', '2', '3')
          : value;
      expect(arabic.test(text), path).toBe(true);
    }
  });
});
