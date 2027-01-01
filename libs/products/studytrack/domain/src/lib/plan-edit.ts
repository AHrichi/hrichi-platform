import { isoDay, PLAN_START } from './dates';
import { phasesOf } from './phases';
import {
  isOwnSkill,
  OWN_FIRST,
  OWN_LAST,
  isOwnPhase,
  type PhaseId,
  PHASES,
  PLAN_VERSION,
  type Skill,
  skill,
} from './plan.data';
import { replanOn, withDates } from './replan';
import {
  OWN_NAME_MAX,
  type Place,
  type Replan,
  SKILL_HOURS_MAX,
  type TrackState,
} from './state';
import { gatesDue, keptDates } from './targets';
import { allSkills, parkedSkills, placeOf, planSkills } from './tracks';

/** Ranks closer than this leave no room for another between them. */
export const CLOSEST = 1e-6;

/** A skill goes first in its phase; otherwise after the one named. */
export const FIRST = 0;

const numbers = (state: TrackState, phase: PhaseId) =>
  planSkills(state, phase).map((s) => s.n);

const without = <T>(map: Record<string, T>, key: number) => {
  const rest = { ...map };
  delete rest[key];
  return rest;
};

/** A skill's place as it is; for a parked one, the place it would take. */
export function turnOf(
  state: TrackState,
  n: number,
): Pick<SkillEdit, 'phase' | 'after'> {
  const phase = placeOf(state, n).f;
  const park = isOwnSkill(n)
    ? without(state.park, n)
    : { ...state.park, [n]: 0 as const };
  const order = numbers({ ...state, park }, phase);
  return { phase, after: order[order.indexOf(n) - 1] ?? FIRST };
}

/** The last skill of a phase, leaving out `n`; FIRST when there is none. */
export function lastIn(
  state: TrackState,
  phase: PhaseId,
  n: number | null,
): number {
  return (
    numbers(state, phase)
      .filter((other) => other !== n)
      .at(-1) ?? FIRST
  );
}

/**
 * The places with a skill put in a phase, after another one of it. Only its
 * own place changes, so a skill moved on another device stays moved; when
 * the ranks around it leave no room, the whole phase is ranked again.
 */
function placed(
  state: TrackState,
  n: number,
  phase: PhaseId,
  after: number,
): Record<string, Place> {
  const others = numbers(state, phase).filter((other) => other !== n);
  const at = others.indexOf(after) + 1;
  const wanted = [...others.slice(0, at), n, ...others.slice(at)];
  const sits = (pos: TrackState['pos']) =>
    placeOf({ pos, ph: state.ph }, n).f === phase &&
    numbers(
      { ...state, pos, park: { ...state.park, [n]: 0 } },
      phase,
    ).join() === wanted.join();
  // Back where the plan has it: no place of its own to keep.
  const own = without(state.pos, n);
  if (sits(own)) return own;
  if (sits(state.pos)) return state.pos;
  const rank = (other: number | undefined) =>
    other === undefined ? undefined : placeOf(state, other).o;
  const low = rank(others[at - 1]);
  const high = rank(others[at]);
  if (low !== undefined && high !== undefined && high - low < CLOSEST) {
    return {
      ...state.pos,
      ...Object.fromEntries(wanted.map((other, o) => [other, { f: phase, o }])),
    };
  }
  const o =
    low === undefined
      ? (high ?? 1) - 1
      : high === undefined
        ? low + 1
        : (low + high) / 2;
  return { ...state.pos, [n]: { f: phase, o } };
}

/** What the learner decides about a skill of the plan. */
export interface SkillEdit {
  readonly phase: PhaseId;
  /** The skill it's studied after, or FIRST. */
  readonly after: number;
  readonly hours: number;
  /** Only a skill of their own can change its name. */
  readonly name?: string;
}

export const isHours = (hours: number): boolean =>
  hours >= 0 && hours <= SKILL_HOURS_MAX;

/** A skill's estimate; a skill of their own keeps it as its hours. */
function estimated(
  state: TrackState,
  n: number,
  hours: number,
): Pick<TrackState, 'est' | 'own'> {
  const { est, own } = state;
  if (isOwnSkill(n)) {
    if (!own[n]) return { est, own };
    return {
      est: without(est, n),
      own: { ...own, [n]: { ...own[n], h: hours } },
    };
  }
  return {
    est: hours === skill(n).hours ? without(est, n) : { ...est, [n]: hours },
    own,
  };
}

/** The tracker with another estimate for a skill. */
export function withEstimate(
  state: TrackState,
  n: number,
  hours: number,
): TrackState {
  return withDates(state, { ...state, ...estimated(state, n, hours) });
}

/**
 * The tracker with a skill where the learner wants it: moved, studied
 * earlier or later in its phase, or taken back from the parked ones, with
 * the hours they give it.
 */
export function withSkill(
  state: TrackState,
  n: number,
  edit: SkillEdit,
): TrackState {
  const pos = placed(state, n, edit.phase, edit.after);
  const { est, own } = estimated(state, n, edit.hours);
  const name = edit.name?.trim().slice(0, OWN_NAME_MAX);
  const park = { ...state.park };
  if (isOwnSkill(n) || skill(n).track === 'plan') delete park[n];
  else park[n] = 0;
  return withDates(state, {
    ...state,
    est,
    own: name && own[n] ? { ...own, [n]: { ...own[n], name } } : own,
    park,
    pos,
  });
}

/** A number no skill of the learner's has. */
export function ownNumber(state: TrackState, random = Math.random): number {
  for (;;) {
    const n = OWN_FIRST + Math.floor(random() * (OWN_LAST - OWN_FIRST + 1));
    // A skill removed on another device may have left hours on its number.
    if (!state.own[n] && !hasRecords(state, n)) return n;
  }
}

/** The tracker with a skill the learner adds, numbered `n`. */
export function withOwnSkill(
  state: TrackState,
  n: number,
  edit: SkillEdit & { readonly name: string },
): TrackState {
  // Parked first, so that it joins its phase like any skill brought back.
  const own = { ...state.own, [n]: { name: edit.name, h: edit.hours } };
  return withSkill({ ...state, own, park: { ...state.park, [n]: 1 } }, n, edit);
}

/** Whether anything the learner did is kept by a skill's number. */
export function hasRecords(state: TrackState, n: number): boolean {
  return (
    !!state.done[n] ||
    state.logs.some((log) => log.s === n) ||
    state.cards.some((card) => card.s === n) ||
    state.myres.some((material) => material.s === n)
  );
}

/**
 * The tracker without a skill the learner added. One with anything kept on
 * it is parked instead: an hour studied is never lost to a change of plan.
 */
export function withoutOwnSkill(state: TrackState, n: number): TrackState {
  if (!isOwnSkill(n)) return state;
  if (hasRecords(state, n)) {
    return withDates(state, { ...state, park: { ...state.park, [n]: 1 } });
  }
  return withDates(state, {
    ...state,
    own: without(state.own, n),
    park: without(state.park, n),
    pos: without(state.pos, n),
    est: without(state.est, n),
  });
}

/** Why a gate can't be on a day. */
export type GateProblem = 'past' | 'before-last' | 'after-next';

export type GateMove =
  | { readonly days: readonly number[]; readonly problem: null }
  | { readonly days: null; readonly problem: GateProblem };

/**
 * The gates with the `phase`th of them on another day; with `later`, those
 * after it move by as many days. They stay in order, and none is set in the
 * past.
 */
export function moveGate(
  gates: readonly number[],
  phase: number,
  day: number,
  later: boolean,
  today: number,
): GateMove {
  const at = phase - 1;
  const by = day - gates[at];
  const days = gates.map((gate, i) =>
    i === at || (later && i > at) ? gate + by : gate,
  );
  const fails = (problem: GateProblem): GateMove => ({ days: null, problem });
  if (day <= today) return fails('past');
  if (at > 0 && day < days[at - 1]) return fails('before-last');
  if (at < days.length - 1 && day > days[at + 1]) return fails('after-next');
  return { days, problem: null };
}

/**
 * The tracker with its gates on these days. Dates recalculated before stay
 * counted from the day they were; the plan's own become the learner's, with
 * the same hours due by each.
 */
export function withGates(
  state: TrackState,
  days: readonly number[],
): TrackState {
  const gates = gatesDue(state).map((gate, i) => ({ ...gate, day: days[i] }));
  const { re } = state;
  const base: Replan =
    re?.v === PLAN_VERSION
      ? re
      : {
          d: isoDay(PLAN_START),
          h: 0,
          ...keptDates(gates),
          v: PLAN_VERSION,
          hand: true,
        };
  return { ...state, re: replanOn(base, base.h, gates) };
}

/** What the learner made of the plan: phases by name, skills by number. */
export interface PlanChanges {
  readonly phases: {
    readonly added: readonly string[];
    /** Another name, or another turn. */
    readonly changed: readonly string[];
    readonly removed: readonly string[];
  };
  /** Gate checks they wrote or took out. */
  readonly checks: number;
  readonly added: readonly number[];
  /** In another phase, or at another turn in the same one. */
  readonly moved: readonly number[];
  readonly parked: readonly number[];
  readonly back: readonly number[];
  readonly estimates: readonly number[];
  readonly dates: boolean;
  /** How many changes that is. */
  readonly count: number;
}

/**
 * How this learner's plan differs from the one built. The weekly skills are
 * left out: they are parked with the job search, not with the plan.
 */
export function planChanges(state: TrackState): PlanChanges {
  const live = planSkills(state);
  const pick = (skills: readonly Skill[], is: (s: Skill) => boolean) =>
    skills.filter(is).map((s) => s.n);
  const added = pick(live, (s) => !!s.own);
  const back = pick(live, (s) => s.track === 'parked');
  const moved = pick(
    live,
    (s) => s.track === 'plan' && !s.own && !!state.pos[s.n],
  );
  const parked = pick(parkedSkills(state), (s) => s.track === 'plan' && !s.own);
  const estimates = pick(live, (s) => state.est[s.n] !== undefined);
  const dates = state.re?.v === PLAN_VERSION;
  const phases = {
    added: phasesOf(state)
      .filter((p) => p.own)
      .map((p) => p.name),
    changed: phasesOf(state)
      .filter((p) => !p.own && state.ph[p.n])
      .map((p) => p.name),
    removed: PHASES.filter(
      (p) => state.ph[p.n] && !phasesOf(state).some(({ n }) => n === p.n),
    ).map((p) => p.name),
  };
  const checks =
    Object.values(state.ck).filter((check) => !check.x).length +
    Object.keys(state.off).length;
  const lists = [
    ...Object.values(phases),
    added,
    back,
    moved,
    parked,
    estimates,
  ];
  return {
    phases,
    checks,
    added,
    back,
    moved,
    parked,
    estimates,
    dates,
    count: lists.reduce((sum, l) => sum + l.length, 0) + checks + Number(dates),
  };
}

/**
 * The tracker on the plan as it was built: its phases, skills, order,
 * estimates, checks and dates. Everything studied or ticked stays, and the
 * learner's own skills are parked with it.
 */
export function withBuiltPlan(state: TrackState): TrackState {
  const park: TrackState['park'] = {};
  for (const n of Object.keys(state.own)) park[n] = 1;
  for (const s of allSkills(state)) {
    if (s.track === 'weekly' && state.park[s.n] === 1) park[s.n] = 1;
  }
  const ck: TrackState['ck'] = {};
  const last = PHASES[PHASES.length - 1].n;
  for (const [id, check] of Object.entries(state.ck)) {
    const f = isOwnPhase(check.f) ? last : check.f;
    if (check.d) ck[id] = { ...check, f, x: true };
  }
  return { ...state, est: {}, pos: {}, park, ph: {}, ck, off: {}, re: null };
}
