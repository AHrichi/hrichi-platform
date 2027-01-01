import {
  isOwnPhase,
  OWN_PHASE_FIRST,
  OWN_PHASE_LAST,
  type PhaseId,
  PHASES,
} from './plan.data';
import { homeOf, phaseRank, phasesOf } from './phases';
import {
  CLOSEST,
  FIRST,
  type GateMove,
  lastIn,
  moveGate,
  withGates,
  withSkill,
} from './plan-edit';
import { withDates } from './replan';
import {
  CHECK_MAX,
  newId,
  PHASE_NAME_MAX,
  type PhaseMark,
  type TrackState,
} from './state';
import { gatesDue } from './targets';
import { placeOf, planSkills } from './tracks';

/** How long a phase added at the end runs, until the learner says. */
const NEW_LAST_DAYS = 28;

const without = <T>(map: Record<string, T>, key: number | string) => {
  const rest = { ...map };
  delete rest[key];
  return rest;
};

/** The phase one comes after, or FIRST. */
export function phaseBefore(state: TrackState, n: PhaseId): PhaseId {
  const ids = phasesOf(state).map((p) => p.n);
  return ids[ids.indexOf(n) - 1] ?? FIRST;
}

/** The phases' order with one after another; a new one is null. */
function orderWith(
  state: TrackState,
  n: PhaseId | null,
  after: PhaseId,
): (PhaseId | null)[] {
  const others = phasesOf(state)
    .map((p) => p.n)
    .filter((other) => other !== n);
  const at = others.indexOf(after) + 1;
  return [...others.slice(0, at), n, ...others.slice(at)];
}

/** Where a phase would stand, and the gates around it. */
export interface PhaseTurn {
  /** Its number there, from 1. */
  readonly at: number;
  /** Every gate's day in that order, its own as it is or as suggested. */
  readonly gates: readonly number[];
}

/**
 * A phase's turn after another one (FIRST for none), with a day for its gate:
 * the one it has while it stays where it is; else halfway between the gates
 * around it, or four weeks after the last.
 */
export function phaseTurn(
  state: TrackState,
  n: PhaseId | null,
  after: PhaseId,
  today: number,
): PhaseTurn {
  const order = orderWith(state, n, after);
  const day = new Map(gatesDue(state).map((gate) => [gate.n, gate.day]));
  const i = order.indexOf(n);
  const now = n === null ? undefined : day.get(n);
  const stays = n !== null && phaseBefore(state, n) === after;
  const last = Math.max(today, day.get(order[i - 1] ?? NaN) ?? today);
  const next = day.get(order[i + 1] ?? NaN);
  const suggested =
    next === undefined
      ? last + NEW_LAST_DAYS
      : Math.max(Math.min(today + 1, next), Math.floor((last + next) / 2));
  const own =
    stays && now !== undefined ? now : Math.min(suggested, next ?? suggested);
  return {
    at: i + 1,
    gates: order.map((other) =>
      other === n ? own : (day.get(other ?? NaN) ?? own),
    ),
  };
}

/** What the learner decides about a phase. */
export interface PhaseEdit {
  readonly name: string;
  /** The phase it comes after, or FIRST. */
  readonly after: PhaseId;
  /** The day of its gate. */
  readonly day: number;
  /** The later gates move by as many days as this one. */
  readonly later: boolean;
  /** Skills to bring into it, in the order they are studied. */
  readonly skills?: readonly number[];
  /** Checks to ask at its gate. */
  readonly ask?: readonly string[];
  /** Checks no longer to ask, by id. */
  readonly drop?: readonly string[];
  /** Checks of the plan to ask again, by id. */
  readonly back?: readonly string[];
}

/** The gates an edit would leave, or why it can't. */
export function phaseGates(
  state: TrackState,
  n: PhaseId | null,
  edit: Pick<PhaseEdit, 'after' | 'day' | 'later'>,
  today: number,
): GateMove & { readonly at: number } {
  const { at, gates } = phaseTurn(state, n, edit.after, today);
  // A date left as it was may be past: only a new one has to be ahead.
  if (edit.day === gates[at - 1] && n !== null && at === turnNow(state, n))
    return { days: gates, problem: null, at };
  return { ...moveGate(gates, at, edit.day, edit.later, today), at };
}

const turnNow = (state: TrackState, n: PhaseId) =>
  phasesOf(state).find((p) => p.n === n)?.at;

/** The phases' records with one after another, its own as `mark`. */
function ranked(
  state: TrackState,
  n: PhaseId,
  after: PhaseId,
  mark: PhaseMark,
): TrackState['ph'] {
  const wanted = orderWith(state, n, after).map((other) => other ?? n);
  const put = (o: number | undefined): TrackState['ph'] => {
    const next = { ...mark };
    delete next.o;
    if (o !== undefined) next.o = o;
    return Object.keys(next).length
      ? { ...state.ph, [n]: next }
      : without(state.ph, n);
  };
  const sits = (ph: TrackState['ph']) =>
    phasesOf({ ph })
      .map((p) => p.n)
      .join() === wanted.join();
  // Back where the plan has it: no rank of its own to keep.
  if (!isOwnPhase(n) && sits(put(undefined))) return put(undefined);
  const now = state.ph[n]?.o;
  if (now !== undefined && sits(put(now))) return put(now);
  const at = wanted.indexOf(n);
  const rank = (other: PhaseId | undefined) =>
    other === undefined ? undefined : phaseRank(state, other);
  const low = rank(wanted[at - 1]);
  const high = rank(wanted[at + 1]);
  if (low !== undefined && high !== undefined && high - low < CLOSEST) {
    const ph = put(at + 1);
    wanted.forEach((other, i) => {
      ph[other] = { ...ph[other], o: i + 1 };
    });
    return ph;
  }
  return put(
    low === undefined
      ? (high ?? 1) - 1
      : high === undefined
        ? low + 1
        : (low + high) / 2,
  );
}

/** A number no phase of the learner's has. */
export function ownPhaseNumber(
  state: TrackState,
  random = Math.random,
): PhaseId {
  for (;;) {
    const n =
      OWN_PHASE_FIRST +
      Math.floor(random() * (OWN_PHASE_LAST - OWN_PHASE_FIRST + 1));
    if (!state.ph[n]) return n;
  }
}

/** The tracker with a gate check the learner wrote. */
function asking(state: TrackState, f: PhaseId, words: string): TrackState {
  const t = words.trim().slice(0, CHECK_MAX);
  if (!t) return state;
  return { ...state, ck: { ...state.ck, [newId()]: { f, t } } };
}

/**
 * The tracker without a gate check. One the learner wrote is gone, with its
 * tick; one of the plan's is only no longer asked for.
 */
function dropping(state: TrackState, id: string): TrackState {
  if (state.ck[id]) return { ...state, ck: without(state.ck, id) };
  return { ...state, off: { ...state.off, [id]: 1 } };
}

/** The tracker with a gate check ticked on a day, or not ticked. */
export function withCheck(
  state: TrackState,
  id: string,
  day: string | null,
): TrackState {
  const own = state.ck[id];
  if (!own) {
    const gc = without(state.gc, id);
    return { ...state, gc: day ? { ...gc, [id]: day } : gc };
  }
  const check = { ...own };
  delete check.d;
  if (day) check.d = day;
  // One only kept for its tick goes with it.
  else if (own.x) return { ...state, ck: without(state.ck, id) };
  return { ...state, ck: { ...state.ck, [id]: check } };
}

/**
 * The tracker with a phase as the learner wants it: the plan's, one of
 * theirs, or a new one numbered `n`. Its records are kept by its number,
 * which stays whatever its name and its turn. Null when its gate can't be
 * on that day.
 */
export function withPhase(
  state: TrackState,
  n: PhaseId,
  edit: PhaseEdit,
  today: number,
): TrackState | null {
  const known = phasesOf(state).some((p) => p.n === n);
  const move = phaseGates(state, known ? n : null, edit, today);
  if (move.problem !== null) return null;
  const built = PHASES.find((p) => p.n === n);
  const name = edit.name.trim().slice(0, PHASE_NAME_MAX);
  const mark: PhaseMark = { ...state.ph[n] };
  delete mark.x;
  delete mark.name;
  if (name && name !== built?.name) mark.name = name;
  const before = gatesDue(state).map((gate) => gate.day);
  let next = withDates(state, {
    ...state,
    ph: ranked(state, n, edit.after, mark),
  });
  const moved =
    !known ||
    move.at !== turnNow(state, n) ||
    move.days.some((day, i) => day !== before[i]);
  // The plan's own dates stay its own while only a name changes.
  if (moved) next = withGates(next, move.days);
  for (const skill of edit.skills ?? []) {
    next = withSkill(next, skill, {
      phase: n,
      after: lastIn(next, n, skill),
      hours: hoursOf(next, skill),
    });
  }
  for (const words of edit.ask ?? []) next = asking(next, n, words);
  for (const id of edit.drop ?? []) next = dropping(next, id);
  for (const id of edit.back ?? [])
    next = { ...next, off: without(next.off, id) };
  return next;
}

/** A skill's estimate as it is, so that moving it changes only its place. */
function hoursOf(state: TrackState, n: number): number {
  return state.est[n] ?? planSkills(state).find((s) => s.n === n)?.hours ?? 0;
}

/**
 * The tracker on the plan's own dates. Phases the learner added have none
 * there: each keeps its day where it still fits, or takes one that does.
 */
export function withPlanDates(state: TrackState): TrackState {
  const plain = { ...state, re: null };
  const phases = phasesOf(state);
  if (!phases.some((p) => p.own)) return plain;
  const now = gatesDue(state).map((gate) => gate.day);
  const days = gatesDue(plain).map((gate) => gate.day);
  phases.forEach((p, i) => {
    if (!p.own) return;
    const last = days[i - 1] ?? -Infinity;
    const at = phases.findIndex((q, j) => j > i && !q.own);
    const next = at < 0 ? Infinity : days[at];
    if (now[i] >= last && now[i] <= next) days[i] = now[i];
    else if (next === Infinity) days[i] = last + NEW_LAST_DAYS;
    else days[i] = last === -Infinity ? next : Math.floor((last + next) / 2);
  });
  return withGates(plain, days);
}

/** Whether a phase can be removed: a plan keeps one at least. */
export const canRemovePhase = (state: TrackState): boolean =>
  phasesOf(state).length > 1;

/**
 * The tracker without a phase. Its skills go to another one with all that is
 * kept on them, and so do its checks: before the others there when that
 * phase comes later, after them when it comes sooner, so the order they are
 * studied in stays.
 */
export function withoutPhase(
  state: TrackState,
  n: PhaseId,
  into: PhaseId,
): TrackState {
  const phases = phasesOf(state);
  const from = phases.find((p) => p.n === n);
  const to = phases.find((p) => p.n === into);
  if (!from || !to || from === to) return state;
  let next = state;
  let after = to.at > from.at ? FIRST : lastIn(state, into, null);
  for (const s of planSkills(state, n)) {
    next = withSkill(next, s.n, {
      phase: into,
      after,
      hours: hoursOf(next, s.n),
    });
    after = s.n;
  }
  const pos = { ...next.pos };
  for (const [skill, place] of Object.entries(pos)) {
    // Parked ones too: they come back where the phase went.
    if (place.f === n)
      pos[skill] = { ...placeOf(next, Number(skill)), f: into };
  }
  const ck = { ...state.ck };
  for (const [id, check] of Object.entries(ck)) {
    if (homeOf(state, check.f).n === n) ck[id] = { ...check, f: into };
  }
  const ph = isOwnPhase(n)
    ? without(state.ph, n)
    : { ...state.ph, [n]: { x: into } };
  for (const [other, mark] of Object.entries(ph)) {
    if (mark.x === n) ph[other] = { ...mark, x: into };
  }
  next = withDates(next, { ...next, pos, ck, ph });
  if (to.at !== from.at - 1) return next;
  // The phase before it now ends when this one would have.
  const gates = gatesDue(next).map((gate) => gate.day);
  gates[to.at - 1] = gatesDue(state)[from.at - 1].day;
  return withGates(next, gates);
}
