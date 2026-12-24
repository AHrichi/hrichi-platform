import {
  type PhaseNumber,
  type Skill,
  skill,
  SKILLS,
  type SkillTrack,
  STUDY_ORDER,
} from './plan.data';
import type { TrackState } from './state';

/** The part of the tracker that says what the learner parked. */
type Parking = Pick<TrackState, 'park'>;

/**
 * How a skill takes part for this learner: the plan's choice, unless they
 * parked it or brought it back. A parked skill that comes back is studied
 * in the plan.
 */
export function trackOf(state: Parking, n: number): SkillTrack {
  const { track } = skill(n);
  const own = state.park[n];
  if (own === 1) return 'parked';
  if (own === 0 && track === 'parked') return 'plan';
  return track;
}

/** The skills studied in the plan (or in one phase), in study order. */
export function planSkills(
  state: Parking,
  phase?: PhaseNumber,
): readonly Skill[] {
  return STUDY_ORDER.filter(
    (s) =>
      trackOf(state, s.n) === 'plan' &&
      (phase === undefined || s.phase === phase),
  );
}

/** The skills practised every week. */
export function weeklySkills(state: Parking): readonly Skill[] {
  return STUDY_ORDER.filter((s) => trackOf(state, s.n) === 'weekly');
}

/** The skills set aside, by number. */
export function parkedSkills(state: Parking): readonly Skill[] {
  return SKILLS.filter((s) => trackOf(state, s.n) === 'parked');
}
