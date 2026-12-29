import { type Sign, SIGNS } from '../signs/signs';
import { CHAPTERS } from './course';
import type { Chapter, Rule } from './course.model';
import { SCENARIOS } from './scenarios';

export interface CourseHit {
  readonly chapter: Chapter;
  /** The rule, crossroads or sign, to scroll to on the chapter's page. */
  readonly anchor: string;
  readonly title: string;
  readonly text: string;
  readonly sign?: Sign;
}

/**
 * Arabic written with or without vowel marks, hamzas or the final dots is
 * the same word to somebody searching.
 */
export function plain(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f\u064b-\u0655\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Without its article, so that "اليمين" also finds "لليمين". */
const stem = (word: string): string => word.replace(/^(?:ال|لل)(?=.{2})/, '');

interface Entry extends CourseHit {
  readonly words: string;
}

const ruleText = (rule: Rule): string =>
  [
    rule.text,
    ...(rule.list ?? []),
    rule.example,
    ...(rule.speeds ?? []).map((s) => `${s.place} ${s.dry} ${s.rain}`),
    ...(rule.distances ?? []).map(
      (d) => `${d.place} ${d.inTown} ${d.outOfTown}`,
    ),
  ]
    .filter(Boolean)
    .join(' ');

let index: readonly Entry[] | null = null;

function entries(): readonly Entry[] {
  index ??= CHAPTERS.flatMap((chapter) =>
    chapter.sections.flatMap((section): CourseHit[] => {
      if (section.kind === 'rules') {
        return section.rules.map((rule) => ({
          chapter,
          anchor: rule.id,
          title: rule.title,
          text: ruleText(rule),
        }));
      }
      if (section.kind === 'crossroads') {
        return SCENARIOS.map(({ id, title, why }) => ({
          chapter,
          anchor: id,
          title,
          text: why,
        }));
      }
      return SIGNS.filter((sign) => sign.family === section.family).map(
        (sign) => ({
          chapter,
          anchor: sign.code,
          title: sign.name,
          text: sign.text,
          sign,
        }),
      );
    }),
  ).map((hit) => ({
    ...hit,
    words: plain(`${hit.title} ${hit.text} ${hit.sign?.code ?? ''}`),
  }));
  return index;
}

/** Every word must be there; a match in the title comes first. */
export function searchCourse(query: string, limit = 30): readonly CourseHit[] {
  const words = plain(query).split(' ').filter(Boolean).map(stem);
  if (!words.length) return [];
  const found = entries().filter((entry) =>
    words.every((word) => entry.words.includes(word)),
  );
  const inTitle = (entry: Entry): number =>
    words.every((word) => plain(entry.title).includes(word)) ? 0 : 1;
  return found
    .map((entry) => ({ entry, rank: inTitle(entry) }))
    .sort((a, b) => a.rank - b.rank)
    .slice(0, limit)
    .map(({ entry }) => entry);
}
