import {
  SE_DOMAINS,
  type SoftwareEngineeringDomain,
  type StudySubject,
} from '@ah/products/studylm/domain';

/** New Subject, filled in from a link: the learner still presses Create. */
export interface SubjectDraft {
  readonly title: string;
  readonly domain: SoftwareEngineeringDomain;
  readonly description: string;
}

/** The query parameters a hand-off uses, cleared once it is read. */
export const HANDOFF_PARAMS = ['new', 'domain', 'focus', 'from'] as const;

const TITLE_MAX = 120;
/** Study Track sends detailed notes (its `studyLmFocus`), up to 2,000 characters. */
const FOCUS_MAX = 2000;

/**
 * Reads a hand-off from Study Track (ADR-0036):
 * `/roadmap?new=<topic>&domain=<domain>&focus=<notes>&from=studytrack`.
 * Null without a topic. An unknown domain falls back to the first one;
 * everything is trimmed and capped, and only ever fills in a form.
 */
export function readHandoff(
  get: (name: string) => string | null,
): SubjectDraft | null {
  const title = (get('new') ?? '').replace(/\s+/g, ' ').trim();
  if (title.length < 2) return null;
  const domain = get('domain');
  const known = SE_DOMAINS.find((d) => d.id === domain);
  return {
    title: title.slice(0, TITLE_MAX),
    domain: known?.id ?? SE_DOMAINS[0].id,
    description: (get('focus') ?? '').trim().slice(0, FOCUS_MAX),
  };
}

/** The subject the hand-off names, if there is one: same title, any case. */
export function subjectFor(
  draft: SubjectDraft,
  subjects: readonly StudySubject[],
): StudySubject | null {
  const key = draft.title.toLocaleLowerCase();
  return (
    subjects.find((s) => s.title.trim().toLocaleLowerCase() === key) ?? null
  );
}
