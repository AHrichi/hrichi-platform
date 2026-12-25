import type { RoadmapSection } from '../models/roadmap.model';
import { pagesFor } from './section-pages';

const section = (
  id: string,
  title: string,
  urls: string[],
  subtopics: string[] = [],
) =>
  ({
    id,
    title,
    subtopics,
    officialDocs: urls.map((url) => ({ title, url })),
  }) as unknown as RoadmapSection;

const urls = (one: RoadmapSection, all: RoadmapSection[] = [one]) =>
  pagesFor(one, all).map(({ url }) => url);

const DOCS = 'https://docs.example.com';

describe('pagesFor', () => {
  it('adds the page above, which exists when the guessed one does not', () => {
    const rxjs = section('a', 'RxJS', [`${DOCS}/guide/signals/rxjs`]);
    expect(urls(rxjs)).toEqual([
      `${DOCS}/guide/signals/rxjs`,
      `${DOCS}/guide/signals`,
    ]);
  });

  it('never goes up to a menu or the home page', () => {
    expect(urls(section('a', 'Signals', [`${DOCS}/guide/signals`]))).toEqual([
      `${DOCS}/guide/signals`,
    ]);
    expect(urls(section('a', 'Home', [DOCS]))).toEqual([DOCS]);
    const file = `${DOCS}/docs/current/indexes.html`;
    expect(urls(section('a', 'Indexes', [file]))).toEqual([file]);
  });

  it('adds pages of other sections on the same words, on the same site', () => {
    const one = section('a', 'Computed values', [`${DOCS}/guide/derived`]);
    const all = [
      one,
      section('b', 'Routing', [`${DOCS}/guide/routing`]),
      section('c', 'Computed', [`${DOCS}/api/computed`]),
      section('d', 'Computed elsewhere', [
        'https://other.example.org/computed',
      ]),
    ];
    expect(urls(one, all)).toEqual([
      `${DOCS}/guide/derived`,
      `${DOCS}/api/computed`,
    ]);
  });

  it('names each page once and at most three', () => {
    const one = section('a', 'Signals', [
      `${DOCS}/guide/signals/one`,
      `${DOCS}/guide/signals/two`,
      `${DOCS}/guide/signals`,
      `${DOCS}/guide/more`,
    ]);
    expect(urls(one)).toEqual([
      `${DOCS}/guide/signals/one`,
      `${DOCS}/guide/signals/two`,
      `${DOCS}/guide/signals`,
    ]);
  });

  it('copes with a section with no pages, or an address that is none', () => {
    expect(urls(section('a', 'Signals', []))).toEqual([]);
    expect(urls(section('a', 'Signals', ['not an address']))).toEqual([
      'not an address',
    ]);
  });
});
