import { currentSkill, type TrackModel } from './model';
import { isOwnSkill, MILESTONES, type Skill } from './plan.data';
import {
  FIRST_SEARCH,
  FIRST_TITLE,
  type JobTitle,
  type Need,
  SHORT_NAMES,
  SKILL_GUIDES,
  type SkillGuide,
} from './roadmap.data';
import type { TrackState } from './state';
import {
  planSkills,
  type PlanShape,
  skillOf,
  skillTag,
  studyOrder,
  trackOf,
} from './tracks';

/** A skill the learner added has what they give it: a name and hours. */
const OWN_GUIDE: SkillGuide = {
  why: 'A skill you added to the plan.',
  learn: [],
  can: [],
  needs: [],
};

/** What a skill is for and what to learn in it. */
export function guideOf(n: number): SkillGuide {
  if (isOwnSkill(n)) return OWN_GUIDE;
  const guide = SKILL_GUIDES[n];
  if (!guide) throw new Error(`No guide for skill ${n}`);
  return guide;
}

/** One thing to show before a skill is finished, with its tick. */
export interface Proof {
  /** What its tick is kept by: `skill-index`, or the milestone's index. */
  readonly id: string;
  readonly text: string;
  readonly done: boolean;
  /** Its own date, `YYYY-MM-DD`, when it's due before the skill ends. */
  readonly by?: string;
  /** The plan no longer asks for it; shown because it was ticked. */
  readonly retired?: true;
}

export interface SkillProof {
  /** "You can …", ticked by the learner. */
  readonly can: readonly Proof[];
  /** What to build. */
  readonly milestones: readonly Proof[];
  /** Ticked, of those the plan asks for. */
  readonly ticked: number;
  readonly total: number;
  /** Everything asked for is ticked: the skill is finished. */
  readonly ready: boolean;
}

/**
 * A skill's milestones with their ticks. One the plan no longer asks for
 * comes last, and only when it was ticked.
 */
export function milestonesOf(state: TrackState, n: number): Proof[] {
  return MILESTONES.map((m, i) => ({ m, i }))
    .filter(({ m, i }) => m.skill === n && (!m.retired || !!state.ms[i]))
    .sort((a, b) => Number(!!a.m.retired) - Number(!!b.m.retired))
    .map(({ m, i }) => ({
      id: String(i),
      text: m.text,
      done: !!state.ms[i],
      ...(m.by ? { by: m.by } : {}),
      ...(m.retired ? { retired: true as const } : {}),
    }));
}

/** What confirms that a skill is finished. */
export function skillProof(state: TrackState, n: number): SkillProof {
  const can = guideOf(n).can.map((text, i) => {
    const id = `${n}-${i}`;
    return { id, text, done: !!state.can[id] };
  });
  const milestones = milestonesOf(state, n);
  const asked = [...can, ...milestones.filter((m) => !m.retired)];
  const ticked = asked.filter((p) => p.done).length;
  return {
    can,
    milestones,
    ticked,
    total: asked.length,
    ready: asked.length > 0 && ticked === asked.length,
  };
}

/** A skill on the way to another, and whether it still has to be done. */
export interface Link extends Need {
  /** Studied in the plan and not finished yet. */
  readonly open: boolean;
  readonly parked: boolean;
}

const link = (state: TrackState, need: Need): Link => {
  const track = trackOf(state, need.skill);
  return {
    ...need,
    open: track === 'plan' && !state.done[need.skill],
    parked: track === 'parked',
  };
};

/** The skills a skill builds on. */
export function needsOf(state: TrackState, n: number): Link[] {
  return guideOf(n).needs.map((need) => link(state, need));
}

/** The skills that build on it, in study order; parked ones left out. */
export function unlocks(state: TrackState, n: number): Link[] {
  return studyOrder(state)
    .flatMap((other) =>
      guideOf(other.n)
        .needs.filter((need) => need.skill === n)
        .map((need) => link(state, { skill: other.n, why: need.why })),
    )
    .filter((other) => !other.parked);
}

/** Where a skill stands for the learner. */
export type SkillStage =
  | 'done'
  /** The one to study now. */
  | 'current'
  /** Begun, and not the current one. */
  | 'started'
  | 'waiting'
  | 'weekly'
  | 'parked';

export function stageOf(
  state: TrackState,
  model: TrackModel,
  n: number,
): SkillStage {
  const track = trackOf(state, n);
  if (track === 'parked') return 'parked';
  if (state.done[n]) return 'done';
  if (track === 'weekly') return 'weekly';
  if (currentSkill(model) === n) return 'current';
  return (model.logged[n] ?? 0) > 0 ? 'started' : 'waiting';
}

/** One step of the job title, reached by finishing a skill. */
export interface TitleStep extends JobTitle {
  readonly skill: Skill;
  /** The skill is finished. */
  readonly done: boolean;
  /** So is every skill before it: the title is the learner's. */
  readonly reached: boolean;
}

/**
 * The titles the plan leads to, one for each of its skills, in order. One
 * that promises a parked skill is left out.
 */
export function titleSteps(state: TrackState): TitleStep[] {
  let all = true;
  return planSkills(state).flatMap((s) => {
    const done = !!state.done[s.n];
    all &&= done;
    const { job } = guideOf(s.n);
    if (!job || job.names?.some((n) => trackOf(state, n) === 'parked')) {
      return [];
    }
    return [{ ...job, skill: s, done, reached: all }];
  });
}

/** One title, and the skills that lead to it and make it stronger. */
export interface TitleRung {
  readonly title: string;
  readonly steps: readonly TitleStep[];
  /** The first of its skills is finished, and all before it. */
  readonly reached: boolean;
}

/** The titles as a ladder: steps that keep the same title share a rung. */
export function titleLadder(state: TrackState): TitleRung[] {
  const rungs: { title: string; steps: TitleStep[]; reached: boolean }[] = [];
  for (const step of titleSteps(state)) {
    const last = rungs.at(-1);
    if (last?.title === step.title) last.steps.push(step);
    else
      rungs.push({ title: step.title, steps: [step], reached: step.reached });
  }
  return rungs;
}

/**
 * What to type into a job board today: the titles in reach as the ads write
 * them, the strongest first.
 */
export function searchWords(state: TrackState): readonly string[] {
  const words = titleSteps(state)
    .filter((step) => step.reached)
    .map((step) => step.search)
    .reverse();
  return [...new Set([...words, FIRST_SEARCH])];
}

export interface CurrentTitle {
  readonly title: string;
  /** What the last step added; empty before the first one. */
  readonly plus: string;
  /** The next step, or null at the end. */
  readonly next: TitleStep | null;
}

/** The job title in reach today, and the next one. */
export function currentTitle(state: TrackState): CurrentTitle {
  const steps = titleSteps(state);
  const last = steps.filter((s) => s.reached).at(-1);
  return {
    title: last?.title ?? FIRST_TITLE,
    plus: last?.plus ?? '',
    next: steps.find((s) => !s.reached) ?? null,
  };
}

/** The title finishing `n` brings, once the skills before it are done. */
export function titleAfter(
  state: TrackState,
  n: number,
): { step: TitleStep; waitsFor: readonly Skill[] } | null {
  const steps = titleSteps(state);
  const step = steps.find((s) => s.skill.n === n);
  if (!step) return null;
  const before = planSkills(state);
  const at = before.findIndex((s) => s.n === n);
  return {
    step,
    waitsFor: before.slice(0, at).filter((s) => !state.done[s.n]),
  };
}

/** `Full-Stack Java Developer (+ Docker)` */
export function titleText(step: Pick<JobTitle, 'title' | 'plus'>): string {
  return step.plus ? `${step.title} (+ ${step.plus})` : step.title;
}

/**
 * What finishing a skill does for the title, once it is ticked done: the
 * title to apply with, or what it still waits for. Empty for a skill that
 * brings none.
 */
export function titleNews(state: TrackState, n: number): string {
  const after = titleAfter(state, n);
  if (!after) return '';
  const { step, waitsFor } = after;
  if (step.reached) return `you can apply as ${titleText(step)}`;
  const missing = waitsFor.map((s) => skillTag(state, s.n));
  const list =
    missing.length > 2
      ? `${missing.length} skills before it`
      : missing.join(' and ');
  return `${step.title} comes after ${list}`;
}

/** The longest name a stop on the map has room for. */
const STOP_NAME_MAX = 24;

/** A skill's name on the map: `Java + Spring Boot`. */
export function shortName(state: PlanShape, n: number): string {
  const name = SHORT_NAMES[n] ?? skillOf(state, n).name;
  return isOwnSkill(n) && name.length > STOP_NAME_MAX
    ? `${name.slice(0, STOP_NAME_MAX - 1).trimEnd()}…`
    : name;
}
