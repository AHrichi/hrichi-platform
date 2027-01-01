import { type GateCheck, isOwnPhase, type PhaseId, PHASES } from './plan.data';
import type { TrackState } from './state';

/** What the learner made of the phases (ADR-0076). */
export type PhaseShape = Pick<TrackState, 'ph'>;

/** The colours there are for a phase's line. */
export type PhaseTone = 1 | 2 | 3 | 4;

/** A phase as this learner has it. */
export interface PlanPhase {
  /** What its records are kept by. Never shown: `at` is its number. */
  readonly n: PhaseId;
  /** Its number for the learner: 1 for the first, whatever it was built as. */
  readonly at: number;
  readonly name: string;
  readonly tone: PhaseTone;
  /** The checks it was built with; none for one they added. */
  readonly checks: readonly GateCheck[];
  readonly own?: true;
}

const BUILT: readonly PlanPhase[] = PHASES.map(({ n, name, checks }) => ({
  n,
  at: n,
  name,
  tone: n,
  checks,
}));

/** A phase's rank: lowest first. The plan's own are at their number. */
export function phaseRank(state: PhaseShape, n: PhaseId): number {
  return state.ph[n]?.o ?? n;
}

/** The first colour neither neighbour has. */
function toneBetween(
  before: PhaseTone | undefined,
  after: PhaseTone | undefined,
): PhaseTone {
  const tones: readonly PhaseTone[] = [4, 2, 1, 3];
  return tones.find((t) => t !== before && t !== after) ?? 1;
}

/** The phases of this learner's plan, in the order they are studied. */
export function phasesOf(state: PhaseShape): readonly PlanPhase[] {
  const keys = Object.keys(state.ph);
  if (!keys.length) return BUILT;
  const own = keys.map(Number).filter(isOwnPhase);
  let built: readonly PlanPhase[] = BUILT.filter(
    (p) => state.ph[p.n]?.x === undefined,
  );
  // Two devices can each remove what the other kept: a plan has a phase.
  if (!built.length && !own.length) built = BUILT;
  const ids = [...built.map((p) => p.n), ...own].sort(
    (a, b) => phaseRank(state, a) - phaseRank(state, b) || a - b,
  );
  const phases: PlanPhase[] = [];
  ids.forEach((n, i) => {
    const at = i + 1;
    const name = state.ph[n]?.name;
    const plan = BUILT.find((p) => p.n === n);
    if (plan) {
      phases.push({ ...plan, at, name: name ?? plan.name });
      return;
    }
    const next = BUILT.find((p) => p.n === ids[i + 1]);
    phases.push({
      n,
      at,
      name: name ?? '',
      tone: toneBetween(phases[i - 1]?.tone, next?.tone),
      checks: [],
      own: true,
    });
  });
  return phases;
}

/**
 * The phase something kept by `n` belongs to now: that one, or the one it
 * was merged into. With neither here, the last, where it delays no gate.
 */
export function homeOf(state: PhaseShape, n: PhaseId): PlanPhase {
  const phases = phasesOf(state);
  let at: PhaseId | undefined = n;
  // As many steps as there are phases: a ring of two merges ends too.
  for (let i = 0; at !== undefined && i <= PHASES.length; i++) {
    const found = phases.find((p) => p.n === at);
    if (found) return found;
    at = state.ph[at]?.x;
  }
  return phases[phases.length - 1];
}
