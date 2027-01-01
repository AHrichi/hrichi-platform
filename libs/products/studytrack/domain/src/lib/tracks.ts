import {
  isOwnSkill,
  type PhaseId,
  PHASES,
  type Skill,
  skill,
  SKILLS,
  type SkillTrack,
  STUDY_ORDER,
} from './plan.data';
import { homeOf, phasesOf, type PlanPhase } from './phases';
import type { Place, TrackState } from './state';

/**
 * The part of the tracker that shapes the plan (ADR-0075): what the learner
 * parked, moved and added, phases too (ADR-0076). With it, the functions here say what the plan is
 * for this learner; plan.data.ts only says how it was built.
 */
export type PlanShape = Pick<TrackState, 'park' | 'pos' | 'own' | 'ph'>;

/** The name kept for hours logged on a skill removed on another device. */
const REMOVED = 'A skill you removed';

/**
 * How a skill takes part for this learner: the plan's choice, unless they
 * parked it or brought it back. A parked skill that comes back is studied
 * in the plan, and so is one they added.
 */
export function trackOf(state: PlanShape, n: number): SkillTrack {
  const own = state.park[n];
  if (isOwnSkill(n)) return own === 1 || !state.own[n] ? 'parked' : 'plan';
  const { track } = skill(n);
  if (own === 1) return 'parked';
  if (own === 0 && track === 'parked') return 'plan';
  return track;
}

/** A skill as this learner has it: added by them, or in another phase. */
export function skillOf(state: PlanShape, n: number): Skill {
  const { f: phase } = placeOf(state, n);
  if (!isOwnSkill(n)) return { ...skill(n), phase };
  const own = state.own[n];
  return {
    n,
    name: own?.name ?? REMOVED,
    phase,
    hours: own?.h ?? 0,
    track: 'plan',
    own: true,
  };
}

/** The phase a skill is in for this learner. */
export function phaseOf(state: PlanShape, n: number): PlanPhase {
  return homeOf(state, placeOf(state, n).f);
}

/** `#14 Java and Spring Boot`; a skill of their own goes by its name. */
export function skillLabel(state: PlanShape, n: number): string {
  const { name } = skillOf(state, n);
  return isOwnSkill(n) ? name : `#${n} ${name}`;
}

/** The shortest way to name a skill: `#14`, or its name without a number. */
export function skillTag(state: PlanShape, n: number): string {
  return isOwnSkill(n) ? skillOf(state, n).name : `#${n}`;
}

/** Where the plan puts each of its skills, by number. */
const BUILT: ReadonlyMap<number, Place> = new Map(
  PHASES.flatMap(({ n: f }) =>
    STUDY_ORDER.filter((s) => s.track === 'plan' && s.phase === f).map(
      (s, o): [number, Place] => [s.n, { f, o }],
    ),
  ),
);

/**
 * A skill's place: the one the learner gave it, else the plan's. Without
 * either, it comes after the others of its phase, by number. In a phase
 * that is gone, it goes where the phase went.
 */
export function placeOf(
  state: Pick<PlanShape, 'pos' | 'ph'>,
  n: number,
): Place {
  const { f, o } = state.pos[n] ??
    BUILT.get(n) ?? { f: isOwnSkill(n) ? 4 : skill(n).phase, o: 1_000 + n };
  return { f: homeOf(state, f).n, o };
}

/** Every skill there is for this learner, the plan's first. */
export function allSkills(state: PlanShape): readonly Skill[] {
  return [
    ...SKILLS.map((s) => skillOf(state, s.n)),
    ...Object.keys(state.own).map((n) => skillOf(state, Number(n))),
  ];
}

/** The skills studied in the plan (or in one phase), in study order. */
export function planSkills(
  state: PlanShape,
  phase?: PhaseId,
): readonly Skill[] {
  const turn = new Map(phasesOf(state).map((p) => [p.n, p.at]));
  const at = (s: Skill) => turn.get(s.phase) ?? 0;
  return allSkills(state)
    .filter(
      (s) =>
        trackOf(state, s.n) === 'plan' &&
        (phase === undefined || s.phase === phase),
    )
    .map((s) => ({ s, o: placeOf(state, s.n).o }))
    .sort((a, b) => at(a.s) - at(b.s) || a.o - b.o || a.s.n - b.s.n)
    .map(({ s }) => s);
}

/** The skills practised every week. */
export function weeklySkills(state: PlanShape): readonly Skill[] {
  return allSkills(state).filter((s) => trackOf(state, s.n) === 'weekly');
}

/** The skills set aside, by number. */
export function parkedSkills(state: PlanShape): readonly Skill[] {
  return allSkills(state).filter((s) => trackOf(state, s.n) === 'parked');
}

/**
 * Every skill in the order this learner studies them: the plan's, then the
 * parked ones, then the weekly ones, which have no turn.
 */
export function studyOrder(state: PlanShape): readonly Skill[] {
  return [...planSkills(state), ...parkedSkills(state), ...weeklySkills(state)];
}
