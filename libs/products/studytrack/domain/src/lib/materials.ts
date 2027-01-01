import {
  FLUENT_CORE,
  MAIN_MATERIALS,
  type Material,
  MATERIAL_BY_ID,
  MATERIALS,
  OPTIONAL_MATERIALS,
} from './materials.data';
import type { PhaseNumber } from './plan.data';
import type { MyMaterial, TrackState } from './state';
import { planSkills, type PlanShape, trackOf } from './tracks';

const ownMaterial = (m: MyMaterial): Material => ({
  id: m.id,
  skills: [m.s],
  type: m.k,
  title: m.t,
  by: 'Added by you',
  cost: '',
  hours: 0,
  url: m.u,
  note: '',
  mine: true,
});

const NONE: ReadonlySet<string> = new Set();

/**
 * The materials to list: the plan's, then the learner's own. The plan asks
 * for free ones only (ADR-0059): one that costs money is listed when the
 * learner already uses it, because it has a status or a page, or its id is
 * in `held` (its PDF is on this device).
 */
export function allMaterials(
  state: TrackState,
  held: ReadonlySet<string> = NONE,
): Material[] {
  return [
    ...MATERIALS.filter(
      ({ id, paid }) =>
        !paid || !!state.res[id] || !!state.pl[id] || held.has(id),
    ),
    ...state.myres.map(ownMaterial),
  ];
}

/** A material by its id, listed or not; null when there is none. */
export function findMaterial(state: TrackState, id: string): Material | null {
  const own = state.myres.find((m) => m.id === id);
  return MATERIAL_BY_ID.get(id) ?? (own ? ownMaterial(own) : null);
}

/**
 * The skill that time on a material counts for: the one studied now when
 * the material lists it, or else the first that isn't parked.
 */
export function materialSkill(
  state: TrackState,
  material: Pick<Material, 'skills'>,
  current: number | null,
): number {
  const { skills } = material;
  if (current !== null && skills.includes(current)) return current;
  return skills.find((n) => trackOf(state, n) !== 'parked') ?? skills[0] ?? 1;
}

/**
 * A phase's main materials. Each is in the phase of the first skill that is
 * studied with it, so it moves with that skill, and goes when it's parked.
 */
export function mainMaterials(
  state: PlanShape,
  phase: PhaseNumber,
): readonly Material[] {
  const plan = planSkills(state);
  return [...MAIN_MATERIALS].flatMap((id) => {
    const material = MATERIAL_BY_ID.get(id);
    const first = plan.find((s) => material?.skills.includes(s.n));
    return material && first?.phase === phase ? [material] : [];
  });
}

/** Whether Fluent Python has chapters for a skill. */
export function hasChapters(skill: number): boolean {
  return FLUENT_CORE.some((c) => c.skill === skill);
}

/**
 * A skill's materials in the order to use them: its own before shared
 * ones, optional ones last; Fluent Python early when it has chapters for
 * the skill.
 */
export function materialsFor(
  skill: number,
  all: readonly Material[],
): Material[] {
  const rank = (m: Material) =>
    m.id === 'fluent' && hasChapters(skill) && m.skills[0] !== skill
      ? 0.5
      : (OPTIONAL_MATERIALS.has(m.id) ? 2 : 0) +
        (m.skills[0] === skill ? 0 : 1);
  return all
    .map((m, i) => [m, i] as const)
    .filter(([m]) => m.skills.includes(skill))
    .sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1])
    .map(([m]) => m);
}

export interface SkillMaterials {
  readonly skill: number;
  /** What to show, in order. */
  readonly list: readonly Material[];
  /** Fluent Python was listed above: show this skill's chapters anyway. */
  readonly chaptersAgain: boolean;
  /** Nothing to show: every material is done, or none is listed. */
  readonly empty: 'all-done' | 'none' | null;
  /** Titles of the materials listed higher up that this skill uses too. */
  readonly alsoAbove: readonly string[];
  readonly doneCount: number;
  /** Open materials not shown (see Learn). */
  readonly hidden: number;
}

/**
 * One skill's block of materials. `seen` holds the materials already shown
 * higher up the same card, and gets this block's. `limit` shows at most
 * that many not yet done (plus Fluent Python when it has chapters here).
 */
export function skillMaterials(
  state: TrackState,
  skill: number,
  all: readonly Material[],
  seen: Set<string>,
  limit?: number,
): SkillMaterials {
  const every = materialsFor(skill, all);
  const fresh = every.filter((m) => !seen.has(m.id));
  const again = every.filter((m) => seen.has(m.id));
  let list = fresh;
  let hidden = 0;
  let doneCount = 0;
  if (limit) {
    const open = fresh.filter((m) => state.res[m.id] !== 'done');
    doneCount = fresh.length - open.length;
    list = open.slice(0, limit);
    const book = open.find((m) => m.id === 'fluent');
    if (book && hasChapters(skill) && !list.includes(book)) list.push(book);
    hidden = open.length - list.length;
  }
  for (const m of list) seen.add(m.id);
  const chaptersAgain =
    again.some((m) => m.id === 'fluent') &&
    hasChapters(skill) &&
    !(limit && state.res['fluent'] === 'done');
  const empty =
    limit && !list.length && !again.length
      ? every.length
        ? 'all-done'
        : 'none'
      : null;
  return {
    skill,
    list,
    chaptersAgain,
    empty,
    alsoAbove: again
      .filter((m) => !(m.id === 'fluent' && hasChapters(skill)))
      .map((m) => m.title),
    doneCount,
    hidden,
  };
}

/** Fluent Python chapters in the plan that are read. */
export function chaptersRead(state: TrackState): number {
  return FLUENT_CORE.filter((c) => state.fp[c.n]).length;
}
