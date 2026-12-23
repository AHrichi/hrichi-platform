import { foldForSearch, searchIn, searchScore } from './search';

const of = (title: string, extra = {}) => ({ title, ...extra });

describe('what a search finds', () => {
  it('reads accents, capitals and Arabic letters the same', () => {
    expect(foldForSearch('Échelle')).toBe('echelle');
    expect(searchScore('soiree', of('Soirées cinéma'))).toBeGreaterThan(80);
    expect(searchScore('السينما', of('سهرات السينما'))).toBeGreaterThan(70);
    expect(searchScore('سينما', of('سهرات السينما'))).toBe(60);
    expect(searchScore('احمد', of('أحمد بن علي'))).toBeGreaterThan(80);
  });

  it('finds a code however it is typed', () => {
    const booking = of('Leïla', { code: 'DEMQ4K7P' });
    expect(searchScore('demq4k7p', booking)).toBe(100);
    expect(searchScore('DEM Q4K-7P', booking)).toBe(100);
    expect(searchScore('demq', booking)).toBe(80);
    expect(searchScore('4k7p', booking)).toBe(50);
    // Two letters would find every booking there is.
    expect(searchScore('de', booking)).toBe(0);
    expect(searchScore('a03', of('Net bridge', { code: 'A-03' }))).toBe(100);
  });

  it('finds a phone number by its end, with or without its country', () => {
    const who = of('Sami', { phone: '+21698123456' });
    expect(searchScore('98 123 456', who)).toBe(95);
    expect(searchScore('+216 98123456', who)).toBe(95);
    expect(searchScore('3456', who)).toBe(90);
    expect(searchScore('345', who)).toBe(0);
    // A code with digits in it is not a phone number.
    expect(searchScore('a3456', who)).toBe(0);
  });

  it('needs every word, and puts names before other words', () => {
    const page = of('Requests and tickets', { words: 'Answer on WhatsApp' });
    expect(searchScore('tickets requests', page)).toBe(75);
    expect(searchScore('tickets palm', page)).toBe(0);
    expect(searchScore('whatsapp', page)).toBe(30);
    expect(searchScore('', page)).toBe(0);
    expect(searchScore('  ', page)).toBe(0);
  });

  it('gives the best first, and keeps the order of equals', () => {
    const names = ['Camping', 'Summer camp', 'Camp', 'Campfire'];
    expect(
      searchIn('camp', names, (title) => ({ title })).map((x) => x.thing),
    ).toEqual(['Camp', 'Camping', 'Campfire', 'Summer camp']);
  });
});
