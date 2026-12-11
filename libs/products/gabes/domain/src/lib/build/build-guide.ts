import type { BuildState } from './events';
import type { CourseElement, Palm } from './models';
import { palmUsable, type PalmState } from './palms';
import { elementPath, LINE_KINDS, spotPlaces } from './site-plan';

/**
 * The guide (ADR-0037, second addendum): the build in eight steps, from a
 * phone ready for the field to a course handed over. Each step's state
 * comes from what is recorded, so the guide never needs ticking by hand
 * and two phones see the same progress.
 */
export type GuideStepId =
  'phone' | 'walk' | 'plan' | 'cables' | 'palms' | 'stock' | 'safety' | 'build';

export const GUIDE_STEPS: readonly GuideStepId[] = [
  'phone',
  'walk',
  'plan',
  'cables',
  'palms',
  'stock',
  'safety',
  'build',
];

export interface GuideStep {
  readonly id: GuideStepId;
  /** How many of its things are done, of how many. */
  readonly done: number;
  readonly total: number;
  readonly complete: boolean;
}

/** What only this phone knows. */
export interface GuidePhone {
  /** The eye height for camera distances is set. */
  readonly eyeSet: boolean;
  /** The app is installed and works with no signal. */
  readonly offline: boolean;
  /** The GPS gave a position on this phone. */
  readonly located: boolean;
}

export interface GuideInputs {
  readonly state: BuildState;
  readonly palmStates: ReadonlyMap<string, PalmState>;
  /** Items short for the planned elements. */
  readonly shortItems: number;
  /** Safety guides still drafts in the reader's language. */
  readonly draftGuides: number;
  readonly phone: GuidePhone;
}

/** Games that run from one point to another (a cable each). */
export const GUIDE_LINE_KINDS: ReadonlySet<string> = LINE_KINDS;

/** What a palm still needs from the walk: a place, and its girth. */
export function palmWalkGaps(palm: Palm): readonly ('place' | 'girth')[] {
  const gaps: ('place' | 'girth')[] = [];
  if (!palm.at && palm.lat === null) gaps.push('place');
  if (palm.circumferenceBaseCm === null) gaps.push('girth');
  return gaps;
}

/** The palms that carry something: a cable's pull, or an element. */
export function carryingPalms(state: BuildState): Palm[] {
  const used = new Set<string>();
  for (const l of state.loads.values()) used.add(l.palmId);
  for (const e of state.elements.values()) {
    for (const id of e.palmIds) used.add(id);
  }
  return [...state.palms.values()].filter((p) => used.has(p.id));
}

/** A palm's three checks: the trunk estimate, a pull test, the sign-off. */
export function palmChecks(
  state: BuildState,
  palmId: string,
  palmState: PalmState | undefined,
): { estimate: boolean; pullTest: boolean; signed: boolean } {
  const estimate = [...state.calcs.values()].some(
    (c) => c.calculator === 'palm' && c.inputs['palmId'] === palmId,
  );
  const pullTest = [...state.pullTests.values()].some(
    (t) => t.palmId === palmId && t.steps.length >= 2,
  );
  return {
    estimate,
    pullTest,
    signed: !!palmState && palmUsable(palmState),
  };
}

function lines(elements: Iterable<CourseElement>): CourseElement[] {
  return [...elements].filter((e) => GUIDE_LINE_KINDS.has(e.kind));
}

function step(id: GuideStepId, done: number, total: number): GuideStep {
  return { id, done, total, complete: total > 0 && done >= total };
}

export function buildGuide(i: GuideInputs): readonly GuideStep[] {
  const s = i.state;
  const palms = [...s.palms.values()];
  const elements = [...s.elements.values()];
  const ph = i.phone;

  const phone = step(
    'phone',
    [ph.eyeSet, ph.offline, ph.located].filter(Boolean).length,
    3,
  );

  const walked = palms.filter((p) => palmWalkGaps(p).length === 0).length;
  const walk = step('walk', walked, palms.length);

  // A game is on the plan when it's drawn; a line when it reaches its end.
  const spots = spotPlaces(elements, s.palms);
  const placed = elements.filter((e) => {
    const path = elementPath(e, s.palms, spots);
    return GUIDE_LINE_KINDS.has(e.kind)
      ? path.complete && path.points.length >= 2
      : path.points.length > 0;
  }).length;
  const plan = step('plan', placed, elements.length);

  const withPull = new Set([...s.loads.values()].map((l) => l.elementId));
  const lineList = lines(elements);
  const cables = step(
    'cables',
    lineList.filter((e) => withPull.has(e.id)).length,
    lineList.length,
  );

  const carrying = carryingPalms(s);
  const palmsStep = step(
    'palms',
    carrying.filter((p) => palmChecks(s, p.id, i.palmStates.get(p.id)).signed)
      .length,
    carrying.length,
  );

  // Stock and safety are done when nothing is missing, once there's a plan.
  const stock = step(
    'stock',
    elements.length > 0 && i.shortItems === 0 ? 1 : 0,
    1,
  );
  const safety = step(
    'safety',
    (i.draftGuides === 0 ? 1 : 0) + (s.talks.size > 0 ? 1 : 0),
    2,
  );
  const build = step(
    'build',
    elements.filter((e) => e.stage === 'handed-over').length,
    elements.length,
  );
  return [phone, walk, plan, cables, palmsStep, stock, safety, build];
}

/** The first step not complete; null once everything is. */
export function nextGuideStep(steps: readonly GuideStep[]): GuideStepId | null {
  return steps.find((x) => !x.complete)?.id ?? null;
}
