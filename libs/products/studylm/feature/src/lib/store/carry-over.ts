import type {
  CurriculumRoadmap,
  RoadmapSection,
} from '@ah/products/studylm/domain';

const byTitle = (title: string) =>
  title
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

/**
 * A rewritten roadmap numbers its sections from 1.1 again, while lessons and
 * cards belong to a section's id. A section with the same title as before is
 * the same section: it keeps its id, its approval and its status. Any other
 * gets an id no earlier section had, so it never opens with another topic's
 * lesson and cards.
 */
export function carryOver(
  next: CurriculumRoadmap,
  previous: CurriculumRoadmap | null | undefined,
  stamp = Date.now().toString(36),
): CurriculumRoadmap {
  if (!previous) return next;
  const before = new Map<string, RoadmapSection>();
  for (const section of previous.branches.flatMap((b) => b.sections)) {
    const key = byTitle(section.title);
    if (key && !before.has(key)) before.set(key, section);
  }
  return {
    ...next,
    branches: next.branches.map((branch) => ({
      ...branch,
      sections: branch.sections.map((section) => {
        const key = byTitle(section.title);
        const same = before.get(key);
        // Two new sections with one title: only the first is the old one.
        before.delete(key);
        return same
          ? {
              ...section,
              id: same.id,
              approved: same.approved,
              flashcardsStatus: same.flashcardsStatus,
              flashcardsProvider: same.flashcardsProvider,
              quizStatus: same.quizStatus,
              quizProvider: same.quizProvider,
            }
          : { ...section, id: `${section.id}-${stamp}` };
      }),
    })),
  };
}
