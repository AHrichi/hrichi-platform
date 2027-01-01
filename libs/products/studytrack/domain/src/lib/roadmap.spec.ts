import { PLAN_START } from './dates';
import { currentSkill, trackModel } from './model';
import { MILESTONES, SKILLS, STUDY_ORDER } from './plan.data';
import {
  currentTitle,
  guideOf,
  milestonesOf,
  needsOf,
  searchWords,
  shortName,
  skillProof,
  stageOf,
  titleAfter,
  titleLadder,
  titleNews,
  titleSteps,
  unlocks,
} from './roadmap';
import { FIRST_SEARCH, FIRST_TITLE, SKILL_GUIDES } from './roadmap.data';
import { blankState, type TrackState } from './state';
import { planSkills, skillLabel } from './tracks';

const DAY = '2027-01-10';
const studyRank = (n: number) => STUDY_ORDER.findIndex((s) => s.n === n);

function finished(...skills: number[]): TrackState {
  const state = blankState();
  for (const n of skills) state.done[n] = DAY;
  return state;
}

describe('the guides', () => {
  it('say for every skill why, what to learn and what you can do then', () => {
    for (const s of SKILLS) {
      const guide = guideOf(s.n);
      const few = s.track === 'parked';
      expect(guide.why, s.name).toMatch(/\.$/);
      expect(guide.learn.length, s.name).toBeGreaterThan(few ? 0 : 3);
      expect(guide.can.length, s.name).toBeGreaterThan(few ? 0 : 2);
      expect(guide.can.length, s.name).toBeLessThan(6);
      expect(new Set(guide.can).size).toBe(guide.can.length);
      // A title for each skill of the plan, and for no other.
      expect(!!guide.job, s.name).toBe(s.track === 'plan');
    }
    expect(Object.keys(SKILL_GUIDES)).toHaveLength(SKILLS.length);
    expect(() => guideOf(99)).toThrow('No guide');
  });

  it('build on skills that come earlier, never in a circle', () => {
    for (const s of SKILLS) {
      for (const need of guideOf(s.n).needs) {
        expect(SKILLS[need.skill - 1], s.name).toBeDefined();
        expect(need.why, s.name).toBeTruthy();
        if (s.track === 'plan') {
          expect(SKILLS[need.skill - 1].track, s.name).toBe('plan');
          expect(studyRank(need.skill), s.name).toBeLessThan(studyRank(s.n));
        }
      }
    }
    const open = new Set<number>();
    const visit = (n: number): void => {
      if (open.has(n)) throw new Error(`#${n} needs itself`);
      open.add(n);
      guideOf(n).needs.forEach((need) => visit(need.skill));
      open.delete(n);
    };
    for (const s of SKILLS) expect(() => visit(s.n), s.name).not.toThrow();
  });
});

describe('what confirms a skill', () => {
  it('is every "you can" and every milestone, ticked one by one', () => {
    const state = blankState();
    const before = skillProof(state, 36);
    expect(before).toMatchObject({ ticked: 0, ready: false });
    expect(before.total).toBe(before.can.length + before.milestones.length);
    state.can['36-0'] = DAY;
    expect(skillProof(state, 36)).toMatchObject({ ticked: 1, ready: false });
    before.can.forEach((c) => (state.can[c.id] = DAY));
    before.milestones.forEach((m) => (state.ms[m.id] = DAY));
    expect(skillProof(state, 36)).toMatchObject({
      ticked: before.total,
      ready: true,
    });
  });

  it('shows a milestone the plan dropped when it was ticked, uncounted', () => {
    const dropped = MILESTONES.findIndex((m) => m.skill === 14 && m.retired);
    const state = blankState();
    const total = skillProof(state, 14).total;
    expect(milestonesOf(state, 14).some((m) => m.retired)).toBe(false);
    state.ms[dropped] = DAY;
    // After what the plan asks for now.
    expect(milestonesOf(state, 14).at(-1)).toMatchObject({
      id: String(dropped),
      done: true,
      retired: true,
    });
    expect(skillProof(state, 14)).toMatchObject({ ticked: 0, total });
  });
});

describe('how skills connect', () => {
  it('names what a skill needs and what it leads to', () => {
    const state = finished(36);
    expect(needsOf(state, 14)).toEqual([
      expect.objectContaining({ skill: 36, open: false, parked: false }),
    ]);
    expect(needsOf(state, 3)[0]).toMatchObject({ skill: 14, open: true });
    expect(unlocks(state, 14).map((l) => l.skill)).toEqual([3, 4, 37, 1, 7]);
    // Parked skills aren't something to look forward to.
    expect(unlocks(state, 23)).toEqual([]);
    expect(unlocks({ ...state, park: { 24: 0 } }, 23)[0].skill).toBe(24);
    expect(skillLabel(blankState(), 14)).toBe('#14 Java and Spring Boot');
  });

  it('says where each skill stands', () => {
    const state = finished(36);
    state.logs = [{ id: 'a', d: '2026-12-29', s: 3, h: 1, n: '', at: 1 }];
    const model = trackModel(state, PLAN_START + 1);
    expect(currentSkill(model)).toBe(14);
    expect([36, 14, 3, 4, 41, 23].map((n) => stageOf(state, model, n))).toEqual(
      ['done', 'current', 'started', 'waiting', 'weekly', 'parked'],
    );
  });
});

describe('the job title', () => {
  it('grows with each skill finished in order', () => {
    expect(currentTitle(blankState())).toMatchObject({
      title: FIRST_TITLE,
      plus: '',
      next: { skill: { n: 36 } },
    });
    expect(currentTitle(finished(36, 14))).toMatchObject({
      title: 'Angular / Spring Boot Developer',
      next: { skill: { n: 3 }, title: 'Full-Stack Java Developer' },
    });
    const every = planSkills(blankState()).map((s) => s.n);
    expect(titleSteps(blankState()).map((s) => s.skill.n)).toEqual(every);
    expect(currentTitle(finished(...every))).toMatchObject({
      title: 'AI Product Engineer',
      next: null,
    });
  });

  it('waits for the skills before one finished early', () => {
    const state = finished(36, 3);
    expect(currentTitle(state).title).toBe(FIRST_TITLE);
    const after = titleAfter(state, 3);
    expect(after?.step).toMatchObject({ done: true, reached: false });
    expect(after?.waitsFor.map((s) => s.n)).toEqual([14]);
    expect(titleAfter(state, 41)).toBeNull();
  });

  it('never promises a skill that was parked', () => {
    const state = { ...finished(36, 3), park: { 14: 1 } as const };
    const titles = titleSteps(state).map((s) => s.title);
    expect(titles.join()).not.toMatch(/Java|Spring/);
    expect(titleAfter(state, 3)).toBeNull();
    expect(currentTitle(state).title).toBe(FIRST_TITLE);
  });
});

describe('the ladder of titles', () => {
  it('puts steps with the same title on one rung, none left out', () => {
    const ladder = titleLadder(finished(36, 14, 3));
    expect(ladder.map((r) => r.title).slice(0, 4)).toEqual([
      FIRST_TITLE,
      'Angular / Spring Boot Developer',
      'Full-Stack Java Developer',
      'Full-Stack Developer',
    ]);
    expect(ladder[2].steps.map((s) => s.skill.n)).toEqual([3, 4, 37, 38]);
    expect(ladder.map((r) => r.reached)).toEqual([
      true,
      true,
      true,
      ...ladder.slice(3).map(() => false),
    ]);
    expect(ladder.flatMap((r) => r.steps)).toHaveLength(
      planSkills(blankState()).length,
    );
  });

  it('gives the words to look for a job with, the strongest first', () => {
    expect(searchWords(blankState())).toEqual([FIRST_SEARCH]);
    expect(searchWords(finished(36, 14))).toEqual([
      'Ingénieur Angular Spring Boot',
      FIRST_SEARCH,
    ]);
  });
});

describe('the short names', () => {
  it('fit on the map, for every skill on it', () => {
    for (const s of planSkills(blankState())) {
      expect(shortName(blankState(), s.n).length, s.name).toBeLessThanOrEqual(
        18,
      );
    }
    expect(shortName(blankState(), 14)).toBe('Java + Spring Boot');
    expect(shortName(blankState(), 10)).toBe('RAG');
  });
});

describe('what finishing a skill says', () => {
  it('gives the title to apply with, or what it waits for', () => {
    const state = blankState();
    state.done[36] = '2027-01-10';
    expect(titleNews(state, 36)).toBe(
      'you can apply as Angular Developer (+ ready for live coding)',
    );
    state.done[3] = '2027-01-11';
    expect(titleNews(state, 3)).toBe(
      'Full-Stack Java Developer comes after #14',
    );
    state.done[17] = '2027-01-12';
    expect(titleNews(state, 17)).toMatch(
      /^AI Product Engineer comes after \d+ skills before it$/,
    );
    expect(titleNews(state, 41)).toBe('');
  });
});
