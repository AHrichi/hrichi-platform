/** What the driving side trains, each with its own accuracy. */
export const SKILLS = [
  'gas',
  'gears',
  'braking',
  'gaps',
  'priority',
  'distance',
  'speed',
  'oldCars',
] as const;
export type Skill = (typeof SKILLS)[number];

/** Every way a decision on the road can turn out. */
export const OUTCOMES = {
  'pulled-away': ['gas', true],
  'stalled-away': ['gas', false],
  'stalled-stopping': ['gas', false],
  'rolled-back': ['gas', false],
  'green-asleep': ['gas', false],
  'handbrake-on': ['gas', false],

  'shift-up': ['gears', true],
  'shift-early': ['gears', false],
  'shift-late': ['gears', false],
  'shift-down': ['gears', true],
  'shift-down-fast': ['gears', false],
  labouring: ['gears', false],
  'over-revving': ['gears', false],
  'ground-gears': ['gears', false],
  'engine-braking': ['gears', true],

  'light-stopped': ['braking', true],
  'amber-passed': ['braking', true],
  'amber-ran': ['braking', false],
  'amber-harsh': ['braking', false],
  'light-ran': ['braking', false],
  'hazard-seen': ['braking', true],
  'hazard-late': ['braking', false],
  'hazard-ignored': ['braking', false],
  'hazard-hit': ['braking', false],
  'wheels-locked': ['braking', false],
  'brakes-hot': ['braking', false],

  'gap-judged': ['gaps', true],
  'gap-fast': ['gaps', false],
  'gap-wrong': ['gaps', false],
  scraped: ['gaps', false],
  hit: ['gaps', false],
  kerb: ['gaps', false],
  parked: ['gaps', true],
  'parked-crooked': ['gaps', false],

  'stop-done': ['priority', true],
  'stop-rolled': ['priority', false],
  'gave-way': ['priority', true],
  'cut-in': ['priority', false],

  'distance-kept': ['distance', true],
  'too-close': ['distance', false],

  'limit-kept': ['speed', true],
  'limit-broken': ['speed', false],

  started: ['oldCars', true],
  'start-short': ['oldCars', false],
  'battery-flat': ['oldCars', false],
  lurched: ['oldCars', false],
  'idle-saved': ['oldCars', true],
  'idle-died': ['oldCars', false],
  'gear-popped': ['oldCars', false],
  'clutch-slipped': ['oldCars', false],
  cooled: ['oldCars', true],
  overheated: ['oldCars', false],
} as const satisfies Record<string, readonly [skill: Skill, right: boolean]>;

export type Outcome = keyof typeof OUTCOMES;

export type Unit = 'kmh' | 'm' | 's' | 'rpm' | 'degrees' | 'celsius';

/** A figure of the moment, to be written in the reader's language. */
export interface Fact {
  readonly value: number;
  readonly unit: Unit;
}
export const fact = (value: number, unit: Unit): Fact => ({ value, unit });

export interface Decision {
  readonly outcome: Outcome;
  readonly skill: Skill;
  readonly right: boolean;
  /** Seconds into the drive. */
  readonly at: number;
  readonly facts: readonly Fact[];
}

export const decide = (
  outcome: Outcome,
  at: number,
  facts: readonly Fact[] = [],
): Decision => {
  const [skill, right] = OUTCOMES[outcome];
  return { outcome, skill, right, at, facts };
};

// --- Accuracy, over many drives and quick decisions.

/** One marked answer, as it is kept: small, because there are many. */
export interface Mark {
  readonly skill: Skill;
  readonly right: boolean;
  /** Milliseconds to answer, for the ones against the clock. */
  readonly ms?: number;
}

/** Accuracy is over the last ones: it shows progress, not history. */
export const MARKS_KEPT = 40;

export interface SkillScore {
  readonly skill: Skill;
  readonly count: number;
  /** From 0 to 1, or null before the first answer. */
  readonly accuracy: number | null;
  /** The middle answering time, or null. */
  readonly ms: number | null;
}

export function skillScore(skill: Skill, marks: readonly Mark[]): SkillScore {
  const own = marks.filter((mark) => mark.skill === skill).slice(-MARKS_KEPT);
  const times = own
    .flatMap((mark) => (mark.ms === undefined ? [] : [mark.ms]))
    .sort((a, b) => a - b);
  return {
    skill,
    count: own.length,
    accuracy: own.length
      ? own.filter((mark) => mark.right).length / own.length
      : null,
    ms: times.length ? times[Math.floor(times.length / 2)] : null,
  };
}

/** Keeps the last answers of each skill, oldest first. */
export function keepMarks(
  marks: readonly Mark[],
  added: readonly Mark[],
): readonly Mark[] {
  const all = [...marks, ...added];
  const left = new Map<Skill, number>(SKILLS.map((s) => [s, MARKS_KEPT]));
  const kept: Mark[] = [];
  for (let i = all.length - 1; i >= 0; i--) {
    const room = left.get(all[i].skill) ?? 0;
    if (room > 0) {
      kept.push(all[i]);
      left.set(all[i].skill, room - 1);
    }
  }
  return kept.reverse();
}

/** The skill to train next: one never tried, else the least accurate. */
export function weakestSkill(marks: readonly Mark[]): Skill {
  const scores = SKILLS.map((skill) => skillScore(skill, marks));
  return scores.reduce((worst, score) => {
    const value = (s: SkillScore): number =>
      s.accuracy === null ? 0.5 : s.accuracy;
    return value(score) < value(worst) ? score : worst;
  }).skill;
}
