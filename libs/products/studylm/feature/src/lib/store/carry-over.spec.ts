import type {
  CurriculumRoadmap,
  RoadmapSection,
} from '@ah/products/studylm/domain';
import { describe, expect, it } from 'vitest';
import { carryOver } from './carry-over';

function roadmap(...titles: string[]): CurriculumRoadmap {
  return {
    canonicalSubject: 'JS',
    domain: 'languages-runtimes',
    officialDocPortal: '',
    overviewSummary: '',
    branches: [
      {
        id: 'branch-1',
        order: 1,
        title: 'B',
        description: '',
        sections: titles.map((title, i): RoadmapSection => ({
          id: `sec-1-${i + 1}`,
          code: `1.${i + 1}`,
          title,
          summary: '',
          difficultyTier: 'beginner',
          subtopics: [],
          officialDocs: [],
          approved: false,
          flashcardsStatus: 'idle',
          quizStatus: 'idle',
        })),
      },
    ],
  };
}

const sections = (r: CurriculumRoadmap) => r.branches[0].sections;

describe('carryOver', () => {
  it('leaves a first roadmap as it is', () => {
    const first = roadmap('Scope');
    expect(carryOver(first, null)).toBe(first);
  });

  it('follows a section to its new place by title', () => {
    const before = roadmap('Scope', 'Closures');
    Object.assign(sections(before)[1], {
      approved: true,
      flashcardsStatus: 'ready',
    });
    const [closures, scope] = sections(
      carryOver(roadmap('  closures: ', 'Scope'), before),
    );
    expect(closures).toMatchObject({
      id: 'sec-1-2',
      code: '1.1',
      approved: true,
      flashcardsStatus: 'ready',
    });
    expect(scope).toMatchObject({ id: 'sec-1-1', approved: false });
  });

  it('never gives a new topic the lesson and cards of an old one', () => {
    const before = roadmap('Scope');
    Object.assign(sections(before)[0], { approved: true });
    const [fresh] = sections(carryOver(roadmap('Event loop'), before, 'x1'));
    expect(fresh).toMatchObject({ id: 'sec-1-1-x1', approved: false });
  });

  it('gives one old section to one new section only', () => {
    const ids = sections(
      carryOver(roadmap('Scope', 'Scope'), roadmap('Scope'), 'x1'),
    ).map((s) => s.id);
    expect(ids).toEqual(['sec-1-1', 'sec-1-2-x1']);
  });
});
