import { fill, STUDY_FLOW_COPY } from './study-flow-copy';

/** Every text with its path, and the {places} it fills in. */
function texts(node: object, path = ''): [string, string][] {
  return Object.entries(node).flatMap(([key, value]) =>
    typeof value === 'string'
      ? [[`${path}${key}`, value] as [string, string]]
      : texts(value as object, `${path}${key}.`),
  );
}
const places = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();

describe('Study flow copy', () => {
  const english = new Map(texts(STUDY_FLOW_COPY.en));

  it.each(['fr', 'ar', 'it', 'de'] as const)(
    '%s has every text, with the same places to fill',
    (language) => {
      const translated = texts(STUDY_FLOW_COPY[language]);
      expect(translated.map(([key]) => key)).toEqual([...english.keys()]);
      for (const [key, text] of translated) {
        expect(text.trim(), key).not.toBe('');
        expect(places(text), key).toEqual(places(english.get(key) ?? ''));
      }
    },
  );

  it('fills in what it is given and leaves the rest', () => {
    expect(fill('{done} of {total}', { done: 0 })).toBe('0 of {total}');
  });
});
