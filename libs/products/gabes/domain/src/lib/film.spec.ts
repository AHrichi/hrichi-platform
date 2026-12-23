import { filmLeft } from './film';

const ready = {
  published: true,
  posterUrl: 'https://x/p.jpg',
  synopsis: { fr: 'Une oasis.', ar: '', en: '' },
};

describe('what a movie night still needs', () => {
  it('says it in the order that matters, and nothing once ready', () => {
    const licensed = { licenceRef: 'L-1', cancelled: false };
    expect(filmLeft(licensed, ready)).toEqual([]);
    expect(
      filmLeft(
        { licenceRef: ' ', cancelled: false },
        { published: false, posterUrl: null, synopsis: null },
      ),
    ).toEqual(['licence', 'on-site', 'poster', 'story']);
    // One language is a story; the site falls back to it.
    expect(
      filmLeft(licensed, {
        ...ready,
        synopsis: { fr: ' ', ar: '', en: '' },
      }),
    ).toEqual(['story']);
  });

  it('asks nothing of a cancelled night, or of what it can’t see', () => {
    expect(filmLeft({ licenceRef: null, cancelled: true }, null)).toEqual([]);
    expect(filmLeft({ licenceRef: 'L', cancelled: false }, null)).toEqual([]);
  });
});
